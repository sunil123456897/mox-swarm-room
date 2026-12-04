import { describe, expect, it } from 'vitest';
import { ACTS, CHAOS_REACTIONS, CHAOS_SPAM_REACTIONS, ENDINGS } from '../../content/scenarioScript';
import {
  CHAOS_CHAT_COOLDOWN_MS,
  ENDING_IDS,
  INITIAL_METRICS,
  MAX_CHAOS_PER_ACT,
  createInitialState,
  deriveBuildState,
  projectSim,
  simReducer,
} from '../simReducer';
import type { ChoiceIntent, EndingId, SimState } from '../types';

function playChoiceIndices(indices: readonly number[], initial?: SimState): SimState {
  let state = initial ?? createInitialState();
  for (let i = 0; i < indices.length; i += 1) {
    const choice = ACTS[i]?.choices[indices[i] ?? 0];
    if (!choice) throw new Error(`Missing choice in act ${i}`);
    state = simReducer(state, { type: 'SKIP_REVEAL' });
    state = simReducer(state, { type: 'CHOOSE', choiceId: choice.id });
  }
  return state;
}

function playIntents(intents: readonly ChoiceIntent[], initial?: SimState): SimState {
  let state = initial ?? createInitialState();
  for (let i = 0; i < intents.length; i += 1) {
    const intent = intents[i];
    const choice = ACTS[i]?.choices.find((c) => c.intent === intent);
    if (!choice) throw new Error(`Missing intent "${intent}" in act ${i}`);
    state = simReducer(state, { type: 'SKIP_REVEAL' });
    state = simReducer(state, { type: 'CHOOSE', choiceId: choice.id });
  }
  return state;
}

function findSequenceForEnding(target: EndingId): readonly number[] {
  const best: number[] = [];
  function search(depth: number, path: number[]): boolean {
    if (depth === ACTS.length) {
      if (projectSim(playChoiceIndices(path)).ending?.id === target) {
        best.push(...path);
        return true;
      }
      return false;
    }
    for (let c = 0; c < 3; c += 1) {
      path.push(c);
      if (search(depth + 1, path)) return true;
      path.pop();
    }
    return false;
  }
  if (!search(0, [])) throw new Error(`No sequence reaches ${target}`);
  return best;
}

describe('simReducer', () => {
  it('reaches all 4 endings via concrete choice sequences and deduplicates unlockedEndings', () => {
    let state = createInitialState();
    for (const endingId of ENDING_IDS) {
      state = playChoiceIndices(
        findSequenceForEnding(endingId),
        simReducer(state, { type: 'RESTART' }),
      );
      expect(projectSim(state).ending?.id).toBe(endingId);
      expect(state.unlockedEndings).toContain(endingId);
    }
    expect(state.unlockedEndings).toHaveLength(4);

    const repeated = playChoiceIndices(
      findSequenceForEnding('studio_ship'),
      simReducer(state, { type: 'RESTART' }),
    );
    expect(repeated.unlockedEndings).toHaveLength(4);
  });

  it('keeps SKIP_REVEAL idempotent', () => {
    const s0 = createInitialState();
    const s1 = simReducer(s0, { type: 'SKIP_REVEAL' });
    const s2 = simReducer(s1, { type: 'SKIP_REVEAL' });
    expect(s1.revealedCount).toBe(projectSim(s1).timeline.length);
    expect(s2).toBe(s1);
  });

  it('REWIND restores exact metrics, clears chaos, preserves unlockedEndings, and reveals choices', () => {
    const studioSeq = findSequenceForEnding('studio_ship');
    let state = playChoiceIndices(studioSeq);
    state = simReducer(state, { type: 'TRIGGER_CHAOS', nowMs: 1000, energy: 1 });

    const beforeMetrics = projectSim(playChoiceIndices(studioSeq.slice(0, 2))).metrics;
    const rewound = simReducer(state, { type: 'REWIND', targetActIndex: 2 });
    const projection = projectSim(rewound);

    expect(rewound.choices).toHaveLength(2);
    expect(rewound.chaosEvents).toHaveLength(0);
    expect(rewound.runEpoch).toBe(state.runEpoch + 1);
    expect(rewound.unlockedEndings).toEqual(state.unlockedEndings);
    expect(projection.metrics).toEqual(beforeMetrics);
    expect(projection.isRevealing).toBe(false);
    expect(projection.activeChoices).toEqual(ACTS[2]?.choices);
  });

  it('enforces TRIGGER_CHAOS cooldown, per-act cap, mid-reveal safety, and rotation', () => {
    let state = simReducer(createInitialState(), { type: 'REVEAL_NEXT' });
    const baseLen = projectSim(state).timeline.length;
    const revealedBefore = state.revealedCount;

    state = simReducer(state, { type: 'TRIGGER_CHAOS', nowMs: 1000, energy: 1.0 });
    expect(state.chaosEvents).toHaveLength(1);
    expect(state.revealedCount).toBe(revealedBefore + (state.chaosEvents[0]?.messages.length ?? 0));

    const blocked = simReducer(state, {
      type: 'TRIGGER_CHAOS',
      nowMs: 1000 + CHAOS_CHAT_COOLDOWN_MS - 1,
      energy: 1.0,
    });
    expect(blocked).toBe(state);

    state = simReducer(state, {
      type: 'TRIGGER_CHAOS',
      nowMs: 1000 + CHAOS_CHAT_COOLDOWN_MS,
      energy: 1.0,
    });
    expect(state.chaosEvents).toHaveLength(MAX_CHAOS_PER_ACT);
    const tier = projectSim(state).build.stabilityTier;
    expect(state.chaosEvents[0]?.messages[0]?.text).toBe(CHAOS_REACTIONS[tier][0]?.[0]?.text);
    expect(state.chaosEvents[1]?.messages[0]?.text).toBe(CHAOS_REACTIONS[tier][1]?.[0]?.text);

    const capped = simReducer(state, {
      type: 'TRIGGER_CHAOS',
      nowMs: 1000 + CHAOS_CHAT_COOLDOWN_MS * 3,
      energy: 1.0,
    });
    expect(capped).toBe(state);

    const skipped = simReducer(state, { type: 'SKIP_REVEAL' });
    const totalChaosMsgs = state.chaosEvents.reduce((sum, e) => sum + e.messages.length, 0);
    expect(projectSim(skipped).timeline.length).toBe(baseLen + totalChaosMsgs);
  });

  it('satisfies deriveBuildState clean start, slop cue hijack, and finish invariants with finite OrbitParams', () => {
    const start = deriveBuildState(INITIAL_METRICS, 0, null);
    expect(start.theme).toBe('cleanup');
    expect(start.orbit.mode).toBe('glyph');
    expect(start.orbit.shape).toBe('MOX');
    expect(start.kpiMode).toBe('verified_studio');
    expect(start.proofsMode).toBe('hidden');
    expect(start.proofsRevealed).toBe(false);
    expect(start.sandboxUnlocked).toBe(false);

    const slopHijack = deriveBuildState(INITIAL_METRICS, 0, null, [], {
      themeOverride: 'slop',
      shapeOverride: 'MOX_BROKEN',
    });
    expect(slopHijack.theme).toBe('slop');
    expect(slopHijack.orbit.mode).toBe('slop');
    expect(slopHijack.orbit.shape).toBe('MOX_BROKEN');
    expect(slopHijack.kpiMode).toBe('fake_slop');

    const finish = deriveBuildState({ craft: 88, rigor: 86, chaos: 12 }, 5, 'studio_ship');
    expect(finish.theme).toBe('studio');
    expect(finish.orbit.mode).toBe('glyph');
    expect(finish.orbit.shape).toBe('MOX');
    expect(finish.kpiMode).toBe('verified_studio');
    expect(finish.proofsMode).toBe('verified');
    expect(finish.proofsRevealed).toBe(true);
    expect(finish.sandboxUnlocked).toBe(true);

    for (const { orbit } of [start, slopHijack, finish]) {
      for (const n of [
        orbit.gravity,
        orbit.swirl,
        orbit.damping,
        orbit.jitter,
        orbit.containment,
        orbit.speedScale,
      ]) {
        expect(Number.isFinite(n)).toBe(true);
      }
    }
  });

  it('classifies choices strictly by choice.intent regardless of shuffled button index', () => {
    const start = projectSim(createInitialState()).build;
    expect(start.layers).toHaveLength(5);
    expect(start.layers.every((l) => l.status === 'pending')).toBe(true);
    expect(start.theme).toBe('cleanup');
    expect(start.orbit.shape).toBe('MOX');

    const act1Spec = projectSim(simReducer(playIntents(['spec']), { type: 'SKIP_REVEAL' })).build;
    expect(act1Spec.theme).toBe('cleanup');
    expect(act1Spec.layers[0]?.status).toBe('ok');
    expect(act1Spec.orbit.mode).toBe('glyph');
    expect(act1Spec.orbit.shape).toBe('MOX');
    expect(act1Spec.headline).toContain('СЛОЙ 1');

    const act1Sabotage = projectSim(
      simReducer(playIntents(['sabotage']), { type: 'SKIP_REVEAL' }),
    ).build;
    expect(act1Sabotage.theme).toBe('austere');
    expect(act1Sabotage.layers[0]?.status).toBe('sabotage');
    expect(act1Sabotage.orbit.shape).toBe('CIRCLE');
    expect(act1Sabotage.patchNote).toContain('Claude');

    const act2Chaos = projectSim(
      simReducer(playIntents(['spec', 'chaos']), { type: 'SKIP_REVEAL' }),
    ).build;
    expect(act2Chaos.theme).toBe('collapsed');
    expect(act2Chaos.layers[0]?.status).toBe('ok');
    expect(act2Chaos.layers[1]?.status).toBe('chaos');
    expect(act2Chaos.orbit.shape).toBe('404');
    expect(act2Chaos.patchNote).toContain('Grok');

    const act3Spec = projectSim(
      simReducer(playIntents(['spec', 'spec', 'spec']), { type: 'SKIP_REVEAL' }),
    ).build;
    expect(act3Spec.theme).toBe('studio');
    expect(act3Spec.orbit.mode).toBe('glyph');
    expect(act3Spec.orbit.shape).toBe('MOX');
    expect(act3Spec.orbit.containment).toBeGreaterThan(act1Spec.orbit.containment);
    expect(act3Spec.orbit.jitter).toBeLessThan(act1Spec.orbit.jitter);
  });

  it('folds live activeCue DOM gags across Act 0 (clean -> slop -> CIRCLE), Act 1, and Act 2 reveals', () => {
    // Act 0 opening: clean MOX -> a0_o1 Gemini slop hijack -> a0_o2 Claude CIRCLE + Бережная калибровка
    let s0 = createInitialState();
    expect(projectSim(s0).build.theme).toBe('cleanup');
    expect(projectSim(s0).build.orbit.shape).toBe('MOX');

    let sawSlopHijack = false;
    let sawClaudeEdit = false;
    while (projectSim(s0).isRevealing) {
      s0 = simReducer(s0, { type: 'REVEAL_NEXT' });
      const { theme, activeCue, orbit } = projectSim(s0).build;
      if (
        !sawSlopHijack &&
        theme === 'slop' &&
        orbit.mode === 'slop' &&
        orbit.shape === 'MOX_BROKEN'
      ) {
        sawSlopHijack = true;
      }
      if (
        sawSlopHijack &&
        activeCue.chaosBtnLabel === 'Бережная калибровка' &&
        activeCue.shapeOverride === 'CIRCLE'
      ) {
        sawClaudeEdit = true;
        expect(orbit.shape).toBe('CIRCLE');
      }
    }
    expect(sawSlopHijack).toBe(true);
    expect(sawClaudeEdit).toBe(true);

    // Act 1 opening: NaN + autoChaosImpulse -> Gemini sticker_ok
    let s1 = playIntents(['spec']);
    let sawNan = false;
    let sawStickerOk = false;
    while (projectSim(s1).isRevealing) {
      s1 = simReducer(s1, { type: 'REVEAL_NEXT' });
      const cue = projectSim(s1).build.activeCue;
      if (cue.stabilityOverride === 'nan') {
        sawNan = true;
        expect(cue.autoChaosImpulse).toBeGreaterThan(0);
        expect(typeof cue.autoChaosMsgId).toBe('string');
      }
      if (sawNan && cue.stabilityOverride === 'sticker_ok') sawStickerOk = true;
    }
    expect(sawNan).toBe(true);
    expect(sawStickerOk).toBe(true);

    // Act 2 opening: Claude disables chaos button -> account ban restores it
    let s2 = playIntents(['spec', 'spec']);
    let sawDisabled = false;
    let sawRestored = false;
    while (projectSim(s2).isRevealing) {
      s2 = simReducer(s2, { type: 'REVEAL_NEXT' });
      const cue = projectSim(s2).build.activeCue;
      if (cue.chaosBtnDisabled === true) sawDisabled = true;
      if (sawDisabled && cue.chaosBtnDisabled === false) sawRestored = true;
    }
    expect(sawDisabled).toBe(true);
    expect(sawRestored).toBe(true);
  });

  it('catches GPT using it.skip in Act 1 spec choice a1_c2 and keeps studio_ship closing chaos button unlocked', () => {
    const a1c2 = ACTS[1]?.choices.find((c) => c.id === 'a1_c2');
    expect(a1c2?.intent).toBe('spec');
    const reactionTexts = a1c2?.reactions.map((r) => r.text).join('\n') ?? '';
    expect(reactionTexts).toContain('it.skip');
    expect(a1c2?.reactions.some((r) => r.sender === 'gpt' && r.text.includes('it.skip'))).toBe(
      true,
    );

    for (const msg of ENDINGS.studio_ship.closing) {
      expect(msg.stageCue?.chaosBtnLabel ?? '').not.toContain('🔒');
      expect(msg.stageCue?.chaosBtnDisabled).not.toBe(true);
    }
    const shipped = projectSim(
      simReducer(playIntents(['spec', 'spec', 'spec', 'spec', 'spec']), { type: 'SKIP_REVEAL' }),
    );
    expect(shipped.build.activeCue.chaosBtnLabel ?? '').not.toContain('🔒');
    expect(shipped.build.activeCue.chaosBtnDisabled).not.toBe(true);
  });

  it('derives diegetic Act 3 (4th act) proofsMode for verified, fake_hype, and broken_404', () => {
    const verified = projectSim(
      simReducer(playIntents(['spec', 'spec', 'spec', 'spec']), { type: 'SKIP_REVEAL' }),
    ).build;
    expect(verified.proofsMode).toBe('verified');
    expect(verified.proofsRevealed).toBe(true);

    const fakeHype = projectSim(
      simReducer(playIntents(['spec', 'spec', 'spec', 'slop']), { type: 'SKIP_REVEAL' }),
    ).build;
    expect(fakeHype.proofsMode).toBe('fake_hype');
    expect(fakeHype.proofsRevealed).toBe(false);

    const broken404 = projectSim(
      simReducer(playIntents(['spec', 'spec', 'spec', 'chaos']), { type: 'SKIP_REVEAL' }),
    ).build;
    expect(broken404.proofsMode).toBe('broken_404');
    expect(broken404.proofsRevealed).toBe(false);
  });

  it('preserves strict OrbitParams reference identity across REVEAL_NEXT in studio and shapeOverride states', () => {
    const afterChoice = playIntents(['spec', 'spec', 'spec']);
    const afterReveal = simReducer(afterChoice, { type: 'REVEAL_NEXT' });
    const p1 = projectSim(afterChoice);
    const p2 = projectSim(afterReveal);
    expect(p1.build.theme).toBe('studio');
    expect(p2.build.orbit).toBe(p1.build.orbit);

    // Also verify reference stability while activeCue.shapeOverride is active
    const act0Full = simReducer(createInitialState(), { type: 'SKIP_REVEAL' });
    const c1 = projectSim(act0Full).build;
    const c2 = projectSim(act0Full).build;
    expect(c2.orbit).toBe(c1.orbit);
  });

  it('allows REWIND(1) from studio_ship to reach chaos_rebel', () => {
    const shipped = playIntents(['spec', 'spec', 'spec', 'spec', 'spec']);
    expect(projectSim(shipped).ending?.id).toBe('studio_ship');

    let state = simReducer(shipped, { type: 'REWIND', targetActIndex: 1 });
    expect(state.choices).toHaveLength(1);
    const branchIntents: readonly ChoiceIntent[] = ['chaos', 'slop', 'chaos', 'slop'];
    for (let i = 0; i < branchIntents.length; i += 1) {
      const choice = ACTS[i + 1]?.choices.find((c) => c.intent === branchIntents[i]);
      if (!choice) throw new Error(`Missing intent ${branchIntents[i]} in act ${i + 1}`);
      state = simReducer(state, { type: 'SKIP_REVEAL' });
      state = simReducer(state, { type: 'CHOOSE', choiceId: choice.id });
    }
    expect(projectSim(state).ending?.id).toBe('chaos_rebel');
  });

  it('sanitizes activeCue on endings so Act 0 Claude brandOverride never leaks into chaos_rebel', () => {
    let state = playIntents(['sabotage', 'chaos', 'slop', 'chaos', 'slop']);
    const beforeSkip = projectSim(state);
    expect(beforeSkip.ending?.id).toBe('chaos_rebel');
    expect(beforeSkip.build.activeCue.brandOverride).toBeUndefined();

    state = simReducer(state, { type: 'SKIP_REVEAL' });
    const afterSkip = projectSim(state);
    expect(afterSkip.ending?.id).toBe('chaos_rebel');
    expect(afterSkip.build.activeCue.brandOverride).toBeUndefined();
    expect(afterSkip.build.activeCue.shapeOverride).toBe('404');
    expect(afterSkip.build.activeCue.stampText).toContain('404');
  });

  it('surfaces Act 4 a4_c0_r1 stageCue during Act 4 reveal and clears it once ending closing reveals', () => {
    let state = playIntents(['sabotage', 'slop', 'sabotage', 'slop', 'sabotage']);
    expect(projectSim(state).ending?.id).toBe('overengineered_void');
    expect(projectSim(state).build.activeCue.brandOverride).toBeUndefined();

    let sawBorrowStamp = false;
    let clearedOnClosing = false;
    const closingFirstId = ENDINGS.overengineered_void.closing[0]?.id;

    while (projectSim(state).isRevealing) {
      state = simReducer(state, { type: 'REVEAL_NEXT' });
      const proj = projectSim(state);
      const lastId = proj.visibleMessages.at(-1)?.id;
      if (lastId === 'a4_c0_r1') {
        expect(proj.build.activeCue.stampText).toBe('89 BORROW CHECKER ERRORS');
        expect(proj.build.activeCue.brandOverride).toBeUndefined();
        sawBorrowStamp = true;
      }
      if (lastId === closingFirstId) {
        expect(proj.build.activeCue.stampText).toBeUndefined();
        clearedOnClosing = true;
      }
    }
    expect(sawBorrowStamp).toBe(true);
    expect(clearedOnClosing).toBe(true);
  });

  it('deduplicates SANDBOX_WORD_REACT and escalates CHAOS_SPAM across tiers 4 -> 5 -> 8', () => {
    let state = simReducer(playIntents(['spec', 'spec', 'spec', 'spec', 'spec']), {
      type: 'SKIP_REVEAL',
    });
    const baseLen = projectSim(state).timeline.length;

    state = simReducer(state, { type: 'SANDBOX_WORD_REACT', word: '  claude!! ' });
    expect(state.triggeredWords).toEqual(['CLAUDE']);
    expect(state.revealedCount).toBe(baseLen + 1);
    expect(projectSim(state).visibleMessages.at(-1)?.sender).toBe('claude');

    const dup = simReducer(state, { type: 'SANDBOX_WORD_REACT', word: 'CLAUDE' });
    expect(dup).toBe(state);
    const miss = simReducer(state, { type: 'SANDBOX_WORD_REACT', word: 'ZZZZZ' });
    expect(miss).toBe(state);

    expect(simReducer(state, { type: 'CHAOS_SPAM', count: 3 })).toBe(state);
    const t4 = simReducer(state, { type: 'CHAOS_SPAM', count: 4 });
    expect(t4.spamTierHit).toBe(4);
    expect(t4.revealedCount).toBe(state.revealedCount + CHAOS_SPAM_REACTIONS[4].length);
    expect(simReducer(t4, { type: 'CHAOS_SPAM', count: 4 })).toBe(t4);

    const t5 = simReducer(t4, { type: 'CHAOS_SPAM', count: 5 });
    expect(t5.spamTierHit).toBe(5);
    expect(t5.revealedCount).toBe(t4.revealedCount + CHAOS_SPAM_REACTIONS[5].length);

    const t8 = simReducer(t5, { type: 'CHAOS_SPAM', count: 8 });
    expect(t8.spamTierHit).toBe(8);
    expect(t8.revealedCount).toBe(t5.revealedCount + CHAOS_SPAM_REACTIONS[8].length);
    expect(simReducer(t8, { type: 'CHAOS_SPAM', count: 9 })).toBe(t8);

    const rewound = simReducer(t8, { type: 'REWIND', targetActIndex: 1 });
    expect(rewound.triggeredWords).toEqual([]);
    expect(rewound.spamTierHit).toBe(0);
  });

  it('supports JUMP_ENDING to stream closing banter and UNLOCK_ALL_ENDINGS idempotently', () => {
    let state = createInitialState();
    for (const endingId of ENDING_IDS) {
      const jumped = simReducer(state, { type: 'JUMP_ENDING', endingId });
      const proj = projectSim(jumped);
      expect(proj.ending?.id).toBe(endingId);
      expect(jumped.unlockedEndings).toContain(endingId);
      expect(jumped.chaosEvents).toEqual([]);
      expect(jumped.triggeredWords).toEqual([]);
      expect(jumped.spamTierHit).toBe(0);
      expect(jumped.runEpoch).toBe(state.runEpoch + 1);
      expect(proj.isRevealing).toBe(true);
      expect(proj.timeline.length - jumped.revealedCount).toBe(ENDINGS[endingId].closing.length);
      expect(proj.nextSpeaker).toBe(ENDINGS[endingId].closing[0]?.sender);
      state = jumped;
    }

    const fresh = createInitialState();
    const all = simReducer(fresh, { type: 'UNLOCK_ALL_ENDINGS' });
    expect(all.unlockedEndings).toEqual(ENDING_IDS);
    expect(simReducer(all, { type: 'UNLOCK_ALL_ENDINGS' })).toBe(all);
  });

  it('uses human-readable Russian statusTag labels without English jargon across all acts and endings', () => {
    const englishTagRe =
      /\b(CLEANUP|SLOP|STUDIO|AUSTERE|COLLAPSED|PHYSICS|CORE|PROOFS|SABOTAGE|ESCALATED|UNSTABLE|VERIFIED|UNVERIFIED|SHIPPED|GROK|CHAOS|ERR)\b/i;

    const tags = [
      projectSim(createInitialState()).build.statusTag,
      deriveBuildState(INITIAL_METRICS, 0, null, [], { themeOverride: 'slop' }).statusTag,
      projectSim(playIntents(['spec'])).build.statusTag,
      projectSim(playIntents(['slop'])).build.statusTag,
      projectSim(playIntents(['sabotage'])).build.statusTag,
      projectSim(playIntents(['spec', 'chaos'])).build.statusTag,
      projectSim(playIntents(['spec', 'spec'])).build.statusTag,
      projectSim(playIntents(['spec', 'spec', 'spec'])).build.statusTag,
      projectSim(playIntents(['spec', 'spec', 'spec', 'spec'])).build.statusTag,
      ...ENDING_IDS.map(
        (id) => projectSim(playChoiceIndices(findSequenceForEnding(id))).build.statusTag,
      ),
    ];

    for (const tag of tags) {
      expect(tag.length).toBeGreaterThan(3);
      expect(tag).not.toMatch(englishTagRe);
    }
  });
});
