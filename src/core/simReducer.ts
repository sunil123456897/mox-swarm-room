import { ACTS, CHAOS_REACTIONS, ENDINGS } from '../content/scenarioScript';
import type {
  BuildVisualState, ChatMessage, ChoiceOption, ChaosInjection, EndingId,
  OrbitParams, SimAction, SimMetrics, SimProjection, SimState, StabilityTier, VisualTheme,
} from './types';

export const CHAOS_CHAT_COOLDOWN_MS = 2500;
export const MAX_CHAOS_PER_ACT = 2;
export const INITIAL_METRICS: SimMetrics = { craft: 30, rigor: 30, chaos: 50 };
export const ENDING_IDS: readonly EndingId[] = ['studio_ship', 'purple_slop', 'overengineered_void', 'chaos_rebel'];

const ENDING_THEME: Record<EndingId, VisualTheme> = {
  studio_ship: 'studio', purple_slop: 'slop', overengineered_void: 'austere', chaos_rebel: 'collapsed',
};

const ORBIT_PRESETS: Record<VisualTheme, OrbitParams> = {
  slop: { mode: 'slop', gravity: 0.35, swirl: 0.55, damping: 0.992, jitter: 0.95, containment: 0.22, palette: ['#c026d3', '#38bdf8', '#facc15'], speedScale: 1.15 },
  cleanup: { mode: 'orbit', gravity: 1.05, swirl: 0.72, damping: 0.965, jitter: 0.24, containment: 0.78, palette: ['#38bdf8', '#94a3b8', '#e2e8f0'], speedScale: 1.0 },
  austere: { mode: 'orbit', gravity: 1.25, swirl: 0.62, damping: 0.955, jitter: 0.08, containment: 0.92, palette: ['#94a3b8', '#cbd5e1', '#64748b'], speedScale: 0.88 },
  studio: { mode: 'resonance', gravity: 1.45, swirl: 0.92, damping: 0.945, jitter: 0.03, containment: 0.96, palette: ['#5eead4', '#38bdf8', '#f5d0a9'], speedScale: 1.0 },
  collapsed: { mode: 'slop', gravity: 0.25, swirl: 0.95, damping: 0.994, jitter: 1.25, containment: 0.18, palette: ['#fb7185', '#f97316', '#facc15'], speedScale: 1.35 },
};

const THEME_COPY: Record<VisualTheme, { headline: string; subtitle: string; statusTag: string }> = {
  slop: { headline: 'AI SYNERGY 10X · ПОРТФОЛИО БУДУЩЕГО', subtitle: 'Квантовый лендинг на 4 фреймворках (+300% синергии без тестов)', statusTag: 'SLOP · UNSTABLE' },
  cleanup: { headline: 'SWARM ROOM · СБОРКА В ПРОЦЕССЕ', subtitle: 'Срезаем лишние слои, фиксируем инварианты и границы контура', statusTag: 'CLEANUP · RECOVERING' },
  austere: { headline: 'АСКЕТИЧНЫЙ МОНОЛИТ · ПЕРЕИНЖИНИРИНГ', subtitle: 'Архитектура чистая, но без внешней верификации и живого релиза', statusTag: 'AUSTERE · UNVERIFIED' },
  studio: { headline: 'ИВАН СТАРОСЕЛЕЦ · AI-FIRST BUILDER', subtitle: 'Управляемый рой моделей, проверяемые пруфы и чистый релиз', statusTag: 'STUDIO · VERIFIED' },
  collapsed: { headline: 'РАЗНОС КОНТУРА · UNHINGED MODE', subtitle: 'Агенты сорвались с орбиты — зато разбор получился честным', statusTag: 'COLLAPSED · CHAOS' },
};

const clampMetric = (v: number): number => Math.max(0, Math.min(100, Math.round(v)));
const findChoice = (actIndex: number, id: string): ChoiceOption | undefined =>
  ACTS[actIndex]?.choices.find((c) => c.id === id);

function computeMetrics(choices: readonly string[]): SimMetrics {
  let { craft, rigor, chaos } = INITIAL_METRICS;
  for (let i = 0; i < choices.length && i < ACTS.length; i += 1) {
    const choice = choices[i] ? findChoice(i, choices[i]!) : undefined;
    if (!choice) continue;
    craft = clampMetric(craft + (choice.delta.craft ?? 0));
    rigor = clampMetric(rigor + (choice.delta.rigor ?? 0));
    chaos = clampMetric(chaos + (choice.delta.chaos ?? 0));
  }
  return { craft, rigor, chaos };
}

function buildTimeline(
  choices: readonly string[],
  chaosEvents: readonly ChaosInjection[],
  endingId: EndingId | null,
): readonly ChatMessage[] {
  const list: ChatMessage[] = [];
  const actCount = Math.min(choices.length, ACTS.length);
  for (let i = 0; i < actCount; i += 1) {
    const act = ACTS[i];
    if (!act) continue;
    list.push(...act.opening);
    const choice = choices[i] ? findChoice(i, choices[i]!) : undefined;
    if (choice) {
      list.push({ id: `user-act-${i}-${choice.id}`, sender: 'user', text: choice.userText, delayMs: 0 });
      list.push(...choice.reactions);
    }
  }
  if (actCount < ACTS.length) {
    const activeAct = ACTS[actCount];
    if (activeAct) list.push(...activeAct.opening);
  } else if (endingId) {
    list.push(...ENDINGS[endingId].closing);
  }
  for (const ev of chaosEvents) {
    list.splice(Math.max(0, Math.min(ev.afterMsgIndex, list.length)), 0, ...ev.messages);
  }
  return list;
}

export function resolveEnding(metrics: SimMetrics): EndingId {
  if (metrics.craft >= 66 && metrics.rigor >= 66 && metrics.chaos <= 38) return 'studio_ship';
  if (metrics.chaos >= 62) return 'chaos_rebel';
  if (metrics.craft >= 46 && metrics.rigor < 66) return 'overengineered_void';
  return 'purple_slop';
}

export function deriveBuildState(
  metrics: SimMetrics,
  completedActs: number,
  endingId: EndingId | null,
): BuildVisualState {
  const stabilityScore = clampMetric(metrics.craft * 0.4 + metrics.rigor * 0.4 + (100 - metrics.chaos) * 0.2);
  const stabilityTier: StabilityTier =
    stabilityScore >= 68 ? 'rock_solid' : stabilityScore >= 46 ? 'recovering' : 'fragile';
  const theme: VisualTheme = endingId !== null
    ? ENDING_THEME[endingId]
    : completedActs === 0 ? 'slop'
    : metrics.chaos >= 68 ? 'collapsed'
    : metrics.craft >= 64 && metrics.rigor >= 64 && metrics.chaos <= 38 ? 'studio'
    : metrics.craft >= 50 && metrics.rigor < 56 ? 'austere'
    : stabilityScore >= 46 ? 'cleanup' : 'slop';
  const copy = THEME_COPY[theme];
  return {
    theme, stabilityTier, stabilityScore,
    headline: copy.headline, subtitle: copy.subtitle, statusTag: copy.statusTag,
    kpiMode: theme === 'studio' || theme === 'austere' || metrics.rigor >= 58 ? 'verified_studio' : 'fake_slop',
    proofsRevealed: completedActs >= 4 || metrics.rigor >= 68,
    sandboxUnlocked: endingId !== null,
    orbit: ORBIT_PRESETS[theme],
  };
}

export function createInitialState(unlockedEndings: readonly EndingId[] = []): SimState {
  return {
    choices: [],
    revealedCount: (ACTS[0]?.opening.length ?? 0) > 0 ? 1 : 0,
    chaosEvents: [],
    lastChaosAtMs: -1,
    chaosCountTotal: 0,
    unlockedEndings: ENDING_IDS.filter((id) => unlockedEndings.includes(id)),
    runEpoch: 0,
  };
}

export function projectSim(state: SimState): SimProjection {
  const metrics = computeMetrics(state.choices);
  const isComplete = state.choices.length >= ACTS.length;
  const endingId = isComplete ? resolveEnding(metrics) : null;
  const timeline = buildTimeline(state.choices, state.chaosEvents, endingId);
  const revealed = Math.max(0, Math.min(state.revealedCount, timeline.length));
  const isRevealing = revealed < timeline.length;
  return {
    currentActIndex: Math.min(state.choices.length, ACTS.length - 1),
    metrics,
    ending: endingId ? ENDINGS[endingId] : null,
    timeline,
    visibleMessages: timeline.slice(0, revealed),
    nextSpeaker: isRevealing ? (timeline[revealed]?.sender ?? null) : null,
    isRevealing,
    activeChoices: !isComplete && !isRevealing ? (ACTS[state.choices.length]?.choices ?? null) : null,
    build: deriveBuildState(metrics, state.choices.length, endingId),
  };
}

export function simReducer(state: SimState, action: SimAction): SimState {
  switch (action.type) {
    case 'REVEAL_NEXT': {
      const len = projectSim(state).timeline.length;
      return state.revealedCount >= len ? state : { ...state, revealedCount: state.revealedCount + 1 };
    }
    case 'SKIP_REVEAL': {
      const len = projectSim(state).timeline.length;
      return state.revealedCount >= len ? state : { ...state, revealedCount: len };
    }
    case 'CHOOSE': {
      if (state.choices.length >= ACTS.length || !findChoice(state.choices.length, action.choiceId)) return state;
      const prevLen = projectSim(state).timeline.length;
      const nextChoices = [...state.choices, action.choiceId];
      let unlockedEndings = state.unlockedEndings;
      if (nextChoices.length === ACTS.length) {
        const endingId = resolveEnding(computeMetrics(nextChoices));
        if (!unlockedEndings.includes(endingId)) unlockedEndings = [...unlockedEndings, endingId];
      }
      return { ...state, choices: nextChoices, revealedCount: prevLen + 1, unlockedEndings };
    }
    case 'REWIND': {
      const target = Math.max(0, Math.min(action.targetActIndex, state.choices.length));
      const sliced = state.choices.slice(0, target);
      const endingId = sliced.length >= ACTS.length ? resolveEnding(computeMetrics(sliced)) : null;
      const len = buildTimeline(sliced, [], endingId).length;
      return { ...state, choices: sliced, revealedCount: len, chaosEvents: [], lastChaosAtMs: -1, runEpoch: state.runEpoch + 1 };
    }
    case 'TRIGGER_CHAOS': {
      if (state.lastChaosAtMs >= 0 && action.nowMs - state.lastChaosAtMs < CHAOS_CHAT_COOLDOWN_MS) return state;
      const actIndex = state.choices.length;
      if (state.chaosEvents.filter((e) => e.actIndex === actIndex).length >= MAX_CHAOS_PER_ACT) return state;
      const projection = projectSim(state);
      const tier = projection.build.stabilityTier;
      const pool = CHAOS_REACTIONS[tier];
      const scene = pool.length > 0 ? pool[state.chaosCountTotal % pool.length] : undefined;
      if (!scene || scene.length === 0) return state;
      const prefix = `chaos-${state.runEpoch}-${state.chaosCountTotal}`;
      const messages = scene.map((msg, idx) => ({ ...msg, id: `${prefix}-${idx}-${msg.id}`, ephemeral: true as const }));
      const afterMsgIndex = Math.max(0, Math.min(state.revealedCount, projection.timeline.length));
      const injection: ChaosInjection = { id: prefix, actIndex, afterMsgIndex, tier, messages };
      return {
        ...state,
        chaosEvents: [...state.chaosEvents, injection],
        revealedCount: afterMsgIndex + messages.length,
        lastChaosAtMs: action.nowMs,
        chaosCountTotal: state.chaosCountTotal + 1,
      };
    }
    case 'RESTART':
      return { ...createInitialState(state.unlockedEndings), runEpoch: state.runEpoch + 1 };
  }
}
