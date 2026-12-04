import { describe, expect, it } from 'vitest';
import {
  ACTS,
  AGENTS,
  CANONICAL_ENDING_PATHS,
  CHAOS_REACTIONS,
  CHAOS_SPAM_REACTIONS,
  ENDINGS,
  SANDBOX_WORD_TRIGGERS,
} from '../../content/scenarioScript';
import {
  AUTHOR,
  MOX_BRIDGE_ITEMS,
  STACK_ITEMS,
  THREE_REASONS,
  VERIFIED_PROOFS,
  WORKFLOW_SECTIONS,
} from '../../content/siteContent';
import { ENDING_IDS, INITIAL_METRICS, computePathMatrix, resolveEnding } from '../simReducer';
import type { ChoiceIntent, EndingId, SimMetrics, StabilityTier } from '../types';

const FORBIDDEN_RE = /c:\\users\\|\/users\/|sk-[a-z0-9]{16,}|ghp_[a-z0-9]{20,}|todo|lorem ipsum/i;
const STALE_STEREOTYPE_RE = /ты абсолютно прав|позор для своего вида|kill -9/i;
const GROK_CONFESSION_RE = /код я писать не буду/i;

function clamp(v: number): number {
  return Math.max(0, Math.min(100, Math.round(v)));
}

describe('scenarioScript & siteContent integrity', () => {
  it('defines 5 acts with shuffled spec choices, 4..5 opening messages, diverse spec toneTags, and reactions', () => {
    expect(ACTS).toHaveLength(5);
    const allChoiceIds = new Set<string>();
    const specToneTags = new Set<string>();

    ACTS.forEach((act, idx) => {
      expect(act.index).toBe(idx);
      expect(act.opening.length).toBeGreaterThanOrEqual(4);
      expect(act.opening.length).toBeLessThanOrEqual(5);
      expect(act.choices).toHaveLength(3);
      const specChoice = act.choices.find((c) => c.intent === 'spec');
      expect(specChoice).toBeDefined();
      if (specChoice) specToneTags.add(specChoice.toneTag);

      const actIds = new Set(act.choices.map((c) => c.id));
      expect(actIds.size).toBe(3);

      for (const choice of act.choices) {
        expect(allChoiceIds.has(choice.id)).toBe(false);
        allChoiceIds.add(choice.id);
        expect(choice.reactions.length).toBeGreaterThanOrEqual(3);
      }
    });

    expect(ACTS.every((a) => a.choices[0].intent === 'spec')).toBe(false);
    expect(specToneTags.size).toBeGreaterThanOrEqual(3);
  });

  it('provides at least 3 chaos reaction scenes for every stability tier', () => {
    const tiers: readonly StabilityTier[] = ['fragile', 'recovering', 'rock_solid'];
    for (const tier of tiers) {
      expect(CHAOS_REACTIONS[tier].length).toBeGreaterThanOrEqual(3);
      for (const scene of CHAOS_REACTIONS[tier]) {
        expect(scene.length).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('reaches all 4 endings cleanly with Option B balance across all 243 paths', () => {
    const counts = computePathMatrix();
    const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
    expect(total).toBe(243);

    for (const id of ENDING_IDS) expect(ENDINGS[id].id).toBe(id);
    expect(counts.studio_ship).toBeGreaterThanOrEqual(15);
    expect(counts.purple_slop).toBeGreaterThanOrEqual(40);
    expect(counts.overengineered_void).toBeGreaterThanOrEqual(40);
    expect(counts.chaos_rebel).toBeLessThanOrEqual(120);
  });

  it('resolves studio_ship, purple_slop, and all 4 CANONICAL_ENDING_PATHS accurately', () => {
    const evalIntents = (intents: readonly ChoiceIntent[]): EndingId => {
      let m: SimMetrics = { ...INITIAL_METRICS };
      intents.forEach((intent, idx) => {
        const choice = ACTS[idx]?.choices.find((c) => c.intent === intent);
        expect(choice, `intent ${intent} in act ${idx}`).toBeDefined();
        m = {
          craft: clamp(m.craft + (choice?.delta.craft ?? 0)),
          rigor: clamp(m.rigor + (choice?.delta.rigor ?? 0)),
          chaos: clamp(m.chaos + (choice?.delta.chaos ?? 0)),
        };
      });
      return resolveEnding(m);
    };

    expect(evalIntents(['spec', 'spec', 'spec', 'spec', 'spec'])).toBe('studio_ship');
    expect(evalIntents(['slop', 'slop', 'slop', 'slop', 'slop'])).toBe('purple_slop');

    for (const endingId of ENDING_IDS) {
      const path = CANONICAL_ENDING_PATHS[endingId];
      expect(path).toHaveLength(ACTS.length);
      let m: SimMetrics = { ...INITIAL_METRICS };
      path.forEach((choiceId, idx) => {
        const choice = ACTS[idx]?.choices.find((c) => c.id === choiceId);
        expect(choice, `canonical choice ${choiceId} in act ${idx}`).toBeDefined();
        m = {
          craft: clamp(m.craft + (choice?.delta.craft ?? 0)),
          rigor: clamp(m.rigor + (choice?.delta.rigor ?? 0)),
          chaos: clamp(m.chaos + (choice?.delta.chaos ?? 0)),
        };
      });
      expect(resolveEnding(m)).toBe(endingId);
    }
  });

  it('passes privacy, stereotype, and Grok-confession hygiene scan across all authored data', () => {
    expect(SANDBOX_WORD_TRIGGERS.length).toBeGreaterThanOrEqual(8);
    expect(CHAOS_SPAM_REACTIONS[4].length).toBeGreaterThanOrEqual(1);
    expect(CHAOS_SPAM_REACTIONS[5].length).toBeGreaterThanOrEqual(1);
    expect(CHAOS_SPAM_REACTIONS[8].length).toBeGreaterThanOrEqual(1);
    const corpus = JSON.stringify({
      AGENTS,
      ACTS,
      ENDINGS,
      CHAOS_REACTIONS,
      SANDBOX_WORD_TRIGGERS,
      CHAOS_SPAM_REACTIONS,
      AUTHOR,
      THREE_REASONS,
      VERIFIED_PROOFS,
      WORKFLOW_SECTIONS,
      STACK_ITEMS,
      MOX_BRIDGE_ITEMS,
    });
    expect(corpus).not.toMatch(FORBIDDEN_RE);
    const extraDeny = (globalThis as { process?: { env?: Record<string, string | undefined> } })
      .process?.env?.PRIVATE_DENYLIST;
    if (extraDeny) {
      expect(corpus).not.toMatch(new RegExp(extraDeny, 'i'));
    }
    expect(corpus).not.toMatch(STALE_STEREOTYPE_RE);
    expect(corpus).not.toMatch(GROK_CONFESSION_RE);
  });

  it('enforces readable delays for every system and agent message', () => {
    const allMessages = [
      ...ACTS.flatMap((act) => [...act.opening, ...act.choices.flatMap((c) => c.reactions)]),
      ...Object.values(ENDINGS).flatMap((ending) => ending.closing),
      ...Object.values(CHAOS_REACTIONS).flatMap((scenes) => scenes.flat()),
    ];
    expect(allMessages.length).toBeGreaterThan(40);
    for (const msg of allMessages) {
      if (msg.sender === 'system') {
        expect(msg.delayMs, `${msg.id} system delayMs`).toBeGreaterThanOrEqual(1100);
      } else if (msg.sender !== 'user') {
        expect(msg.delayMs, `${msg.id} agent delayMs`).toBeGreaterThanOrEqual(1400);
      }
    }
  });

  it('includes all 4 verified GitHub proof URLs with Perevod3 first', () => {
    const urls = VERIFIED_PROOFS.map((p) => p.url);
    expect(urls).toHaveLength(4);
    expect(urls[0]).toContain('Perevod3');
    expect(urls.some((u) => u.includes('optimizationproblems/pull/460'))).toBe(true);
    expect(urls.some((u) => u.includes('heilbronn-site/pull/148'))).toBe(true);
    expect(urls.some((u) => u.includes('Exel_otchet'))).toBe(true);
    expect(urls.some((u) => u.includes('Perevod3'))).toBe(true);
  });

  it('starts Act 0 with a crisp hook <= 110 chars without the word "рой"', () => {
    const hookRaw = ACTS[0]?.opening[0]?.text ?? '';
    const hookRendered = hookRaw.replace(/^\[SYSTEM\]\s*/i, '');
    expect(hookRaw).toMatch(/^\[SYSTEM\]\s+/);
    expect(hookRendered.length).toBeGreaterThan(20);
    expect(hookRendered.length).toBeLessThanOrEqual(110);
    expect(hookRendered.toLowerCase()).not.toContain('рой');
  });

  it('caps [SYSTEM] lines <= 15, keeps every line <= 110 chars, ends beats with punchlines, and links all 3 reasons', () => {
    const allMessages = [
      ...ACTS.flatMap((act) => [...act.opening, ...act.choices.flatMap((c) => c.reactions)]),
      ...Object.values(ENDINGS).flatMap((ending) => ending.closing),
      ...Object.values(CHAOS_REACTIONS).flatMap((scenes) => scenes.flat()),
      ...SANDBOX_WORD_TRIGGERS.map((t) => t.message),
      ...Object.values(CHAOS_SPAM_REACTIONS).flat(),
    ];

    const systemMsgs = allMessages.filter((m) => m.sender === 'system');
    expect(systemMsgs.length).toBeLessThanOrEqual(15);

    for (const msg of allMessages) {
      const rendered = msg.text.replace(/^\[SYSTEM\]\s*/i, '');
      expect(rendered.length, `${msg.id} > 110 chars`).toBeLessThanOrEqual(110);
    }

    for (const act of ACTS) {
      expect(act.opening.at(-1)?.sender, `act ${act.index} opening ends non-system`).not.toBe(
        'system',
      );
      for (const ch of act.choices) {
        expect(ch.userText.length, `${ch.id} userText <= 110`).toBeLessThanOrEqual(110);
        expect(ch.reactions.at(-1)?.sender, `${ch.id} ends non-system`).not.toBe('system');
      }
    }

    expect(THREE_REASONS).toHaveLength(3);
    for (const reason of THREE_REASONS) {
      expect(reason.text.length).toBeGreaterThan(25);
      expect(reason.url).toMatch(/^https:\/\/github\.com\//);
    }
  });
});
