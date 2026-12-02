import { describe, expect, it } from 'vitest';
import { ACTS, AGENTS, CHAOS_REACTIONS, ENDINGS } from '../../content/scenarioScript';
import {
  AUTHOR,
  STACK_ITEMS,
  THREE_REASONS,
  VERIFIED_PROOFS,
  WORKFLOW_SECTIONS,
} from '../../content/siteContent';
import { ENDING_IDS, INITIAL_METRICS, resolveEnding } from '../simReducer';
import type { EndingId, SimMetrics, StabilityTier } from '../types';

const FORBIDDEN_RE =
  /softclub|софтклуб|би-лоджик|ерип|dlia dashi|c:\\users\\|\/users\/|todo|lorem ipsum/i;
const STALE_STEREOTYPE_RE = /ты абсолютно прав|позор для своего вида/i;
const GROK_CONFESSION_RE = /код я писать не буду/i;

function clamp(v: number): number {
  return Math.max(0, Math.min(100, Math.round(v)));
}

describe('scenarioScript & siteContent integrity', () => {
  it('defines 5 acts with shuffled spec choices, 5..7 opening messages, and reactions', () => {
    expect(ACTS).toHaveLength(5);
    const allChoiceIds = new Set<string>();

    ACTS.forEach((act, idx) => {
      expect(act.index).toBe(idx);
      expect(act.opening.length).toBeGreaterThanOrEqual(5);
      expect(act.opening.length).toBeLessThanOrEqual(7);
      expect(act.choices).toHaveLength(3);
      expect(act.choices.some((c) => c.intent === 'spec')).toBe(true);

      const actIds = new Set(act.choices.map((c) => c.id));
      expect(actIds.size).toBe(3);

      for (const choice of act.choices) {
        expect(allChoiceIds.has(choice.id)).toBe(false);
        allChoiceIds.add(choice.id);
        expect(choice.reactions.length).toBeGreaterThanOrEqual(3);
      }
    });

    expect(ACTS.every((a) => a.choices[0].intent === 'spec')).toBe(false);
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

  it('reaches all 4 endings cleanly and balanced across all 243 paths', () => {
    const counts: Record<EndingId, number> = {
      studio_ship: 0,
      purple_slop: 0,
      overengineered_void: 0,
      chaos_rebel: 0,
    };

    function walk(actIndex: number, metrics: SimMetrics): void {
      if (actIndex === ACTS.length) {
        const ending = resolveEnding(metrics);
        counts[ending] += 1;
        return;
      }
      const act = ACTS[actIndex];
      if (!act) return;
      for (const choice of act.choices) {
        walk(actIndex + 1, {
          craft: clamp(metrics.craft + (choice.delta.craft ?? 0)),
          rigor: clamp(metrics.rigor + (choice.delta.rigor ?? 0)),
          chaos: clamp(metrics.chaos + (choice.delta.chaos ?? 0)),
        });
      }
    }

    walk(0, INITIAL_METRICS);

    const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
    expect(total).toBe(243);

    for (const id of ENDING_IDS) {
      expect(ENDINGS[id].id).toBe(id);
      expect(counts[id]).toBeGreaterThanOrEqual(15);
      expect(counts[id]).toBeLessThanOrEqual(160);
    }
  });

  it('passes privacy, stereotype, and Grok-confession hygiene scan across all authored data', () => {
    const corpus = JSON.stringify({
      AGENTS,
      ACTS,
      ENDINGS,
      CHAOS_REACTIONS,
      AUTHOR,
      THREE_REASONS,
      VERIFIED_PROOFS,
      WORKFLOW_SECTIONS,
      STACK_ITEMS,
    });
    expect(corpus).not.toMatch(FORBIDDEN_RE);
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

  it('includes all 4 verified GitHub proof URLs', () => {
    const urls = VERIFIED_PROOFS.map((p) => p.url);
    expect(urls).toHaveLength(4);
    expect(urls.some((u) => u.includes('optimizationproblems/pull/460'))).toBe(true);
    expect(urls.some((u) => u.includes('heilbronn-site/pull/148'))).toBe(true);
    expect(urls.some((u) => u.includes('Exel_otchet'))).toBe(true);
    expect(urls.some((u) => u.includes('Perevod3'))).toBe(true);
  });
});
