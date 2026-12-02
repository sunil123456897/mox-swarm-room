import { describe, expect, it } from 'vitest';
import { ACTS, CHAOS_REACTIONS } from '../../content/scenarioScript';
import {
  CHAOS_CHAT_COOLDOWN_MS, ENDING_IDS, INITIAL_METRICS, MAX_CHAOS_PER_ACT,
  createInitialState, deriveBuildState, projectSim, simReducer,
} from '../simReducer';
import type { EndingId, SimState } from '../types';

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
      state = playChoiceIndices(findSequenceForEnding(endingId), simReducer(state, { type: 'RESTART' }));
      expect(projectSim(state).ending?.id).toBe(endingId);
      expect(state.unlockedEndings).toContain(endingId);
    }
    expect(state.unlockedEndings).toHaveLength(4);

    const repeated = playChoiceIndices(findSequenceForEnding('studio_ship'), simReducer(state, { type: 'RESTART' }));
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

    const blocked = simReducer(state, { type: 'TRIGGER_CHAOS', nowMs: 1000 + CHAOS_CHAT_COOLDOWN_MS - 1, energy: 1.0 });
    expect(blocked).toBe(state);

    state = simReducer(state, { type: 'TRIGGER_CHAOS', nowMs: 1000 + CHAOS_CHAT_COOLDOWN_MS, energy: 1.0 });
    expect(state.chaosEvents).toHaveLength(MAX_CHAOS_PER_ACT);
    const tier = projectSim(state).build.stabilityTier;
    expect(state.chaosEvents[0]?.messages[0]?.text).toBe(CHAOS_REACTIONS[tier][0]?.[0]?.text);
    expect(state.chaosEvents[1]?.messages[0]?.text).toBe(CHAOS_REACTIONS[tier][1]?.[0]?.text);

    const capped = simReducer(state, { type: 'TRIGGER_CHAOS', nowMs: 1000 + CHAOS_CHAT_COOLDOWN_MS * 3, energy: 1.0 });
    expect(capped).toBe(state);

    const skipped = simReducer(state, { type: 'SKIP_REVEAL' });
    const totalChaosMsgs = state.chaosEvents.reduce((sum, e) => sum + e.messages.length, 0);
    expect(projectSim(skipped).timeline.length).toBe(baseLen + totalChaosMsgs);
  });

  it('satisfies deriveBuildState start and finish invariants with finite OrbitParams', () => {
    const start = deriveBuildState(INITIAL_METRICS, 0, null);
    expect(start.theme).toBe('slop');
    expect(start.kpiMode).toBe('fake_slop');
    expect(start.proofsRevealed).toBe(false);
    expect(start.sandboxUnlocked).toBe(false);

    const finish = deriveBuildState({ craft: 88, rigor: 86, chaos: 12 }, 5, 'studio_ship');
    expect(finish.theme).toBe('studio');
    expect(finish.kpiMode).toBe('verified_studio');
    expect(finish.proofsRevealed).toBe(true);
    expect(finish.sandboxUnlocked).toBe(true);

    for (const { orbit } of [start, finish]) {
      for (const n of [orbit.gravity, orbit.swirl, orbit.damping, orbit.jitter, orbit.containment, orbit.speedScale]) {
        expect(Number.isFinite(n)).toBe(true);
      }
    }
  });
});
