import { ACTS, CHAOS_REACTIONS, ENDINGS } from '../content/scenarioScript';
import type {
  BuildLayerPill, BuildVisualState, ChatMessage, ChoiceOption, ChaosInjection, EndingId,
  LayerStatus, OrbitParams, SimAction, SimMetrics, SimProjection, SimState, StabilityTier, VisualTheme,
} from './types';

export const CHAOS_CHAT_COOLDOWN_MS = 2500;
export const MAX_CHAOS_PER_ACT = 2;
export const INITIAL_METRICS: SimMetrics = { craft: 30, rigor: 30, chaos: 50 };
export const ENDING_IDS: readonly EndingId[] = ['studio_ship', 'purple_slop', 'overengineered_void', 'chaos_rebel'];

const LAYER_DEFS = [
  { id: 'design', label: 'Дизайн' }, { id: 'physics', label: 'Физика' }, { id: 'core', label: 'Ядро' },
  { id: 'proofs', label: 'Пруфы' }, { id: 'release', label: 'Релиз' },
] as const;

type BuildCopy = { theme: VisualTheme; headline: string; subtitle: string; statusTag: string; patchNote: string };

const ENDING_COPY: Record<EndingId, BuildCopy> = {
  studio_ship: { theme: 'studio', headline: 'ИВАН СТАРОСЕЛЕЦ · AI-FIRST BUILDER', subtitle: 'Управляемый рой моделей, проверяемые пруфы и чистый релиз', statusTag: 'STUDIO · VERIFIED', patchNote: '✓ Финальный билд верифицирован: 4 пруфа и 60 FPS орбиты' },
  purple_slop: { theme: 'slop', headline: 'AI SYNERGY 10X · ФИНАЛ В СЛОПЕ', subtitle: 'Фиолетовые градиенты и +300% синергии победили здравый смысл', statusTag: 'SLOP · SHIPPED', patchNote: '✗ Релиз ушёл в прод как сырой фиолетовый шаблон без тестов' },
  overengineered_void: { theme: 'austere', headline: 'ЭТИЧЕСКИЙ МОНОЛИТ · БЕЗ РЕЛИЗА', subtitle: 'Архитектура и манифесты чистые, но на стол нечего положить', statusTag: 'AUSTERE · UNVERIFIED', patchNote: '⚠ Claude переписал проект под свои идеалы — релиз не верифицирован' },
  chaos_rebel: { theme: 'collapsed', headline: 'РАЗНОС КОНТУРА · UNHINGED MODE', subtitle: 'Агенты сорвались с орбиты — зато разбор получился честным', statusTag: 'COLLAPSED · CHAOS', patchNote: '✗ Контур разорвало на части: шум победил спецификацию' },
};

const OK_ACT_COPY = [
  { headline: 'SWARM ROOM · СЛОЙ 1: СЛОП СНЯТ', subtitle: 'Убрали лишний неон и задали чистые границы контура', statusTag: 'СЛОЙ 1/5 · CLEANUP', patchNote: '✓ Убран фиолетовый слоп, рой стягивается к центру' },
  { headline: 'SWARM ROOM · СЛОЙ 2: ОРБИТЫ ЗАЖАТЫ', subtitle: 'Физика стабилизирована, джиттер и разлёт частиц под контролем', statusTag: 'СЛОЙ 2/5 · ORBITS', patchNote: '✓ Введён dt <= 0.05, частицы встали на 3 стабильных кольца' },
  { headline: 'SWARM ROOM · СЛОЙ 3: ЯДРО GPT ПО ТЗ', subtitle: 'Контракты чистые, редьюсер и ядро собраны без лишней драмы', statusTag: 'СЛОЙ 3/5 · CORE', patchNote: '✓ GPT молча переписал ядро по спецификации, ноль шума' },
  { headline: 'SWARM ROOM · СЛОЙ 4: ПРУФЫ НА СТОЛЕ', subtitle: 'Маркетинговые мифы заменены на живые ссылки и метрики', statusTag: 'СЛОЙ 4/5 · PROOFS', patchNote: '✓ Подтянуты 4 верифицированных кейса вместо +300% ROI' },
] as const;

const ORBIT_PRESETS: Record<VisualTheme, OrbitParams> = {
  slop: { mode: 'slop', gravity: 0.35, swirl: 0.55, damping: 0.992, jitter: 0.95, containment: 0.22, palette: ['#c026d3', '#38bdf8', '#facc15'], speedScale: 1.15 },
  cleanup: { mode: 'orbit', gravity: 1.05, swirl: 0.72, damping: 0.965, jitter: 0.24, containment: 0.74, palette: ['#38bdf8', '#94a3b8', '#e2e8f0'], speedScale: 1.0 },
  austere: { mode: 'orbit', gravity: 1.25, swirl: 0.62, damping: 0.955, jitter: 0.08, containment: 0.92, palette: ['#94a3b8', '#cbd5e1', '#64748b'], speedScale: 0.88 },
  studio: { mode: 'resonance', gravity: 1.48, swirl: 0.94, damping: 0.945, jitter: 0.025, containment: 0.97, palette: ['#5eead4', '#38bdf8', '#f5d0a9'], speedScale: 1.0 },
  collapsed: { mode: 'slop', gravity: 0.25, swirl: 0.95, damping: 0.994, jitter: 1.25, containment: 0.18, palette: ['#fb7185', '#f97316', '#facc15'], speedScale: 1.35 },
};

const PROGRESSIVE_ORBITS: readonly OrbitParams[] = [
  { mode: 'orbit', gravity: 0.95, swirl: 0.68, damping: 0.968, jitter: 0.24, containment: 0.72, palette: ['#38bdf8', '#94a3b8', '#cbd5e1'], speedScale: 1.02 },
  { mode: 'orbit', gravity: 1.15, swirl: 0.78, damping: 0.96, jitter: 0.14, containment: 0.84, palette: ['#38bdf8', '#22d3ee', '#e2e8f0'], speedScale: 1.0 },
  { mode: 'orbit', gravity: 1.28, swirl: 0.85, damping: 0.954, jitter: 0.08, containment: 0.9, palette: ['#2dd4bf', '#38bdf8', '#e2e8f0'], speedScale: 0.98 },
  { mode: 'resonance', gravity: 1.38, swirl: 0.9, damping: 0.949, jitter: 0.045, containment: 0.94, palette: ['#34d399', '#38bdf8', '#fbbf24'], speedScale: 0.98 },
  ORBIT_PRESETS.studio,
];
const STUDIO_ACT3_ORBIT: OrbitParams = { ...PROGRESSIVE_ORBITS[2]!, mode: 'resonance' };

const clampMetric = (v: number): number => Math.max(0, Math.min(100, Math.round(v)));
const findChoice = (actIndex: number, id: string): ChoiceOption | undefined => ACTS[actIndex]?.choices.find((c) => c.id === id);
const findChoiceIdx = (actIndex: number, id: string | undefined): number => (id ? (ACTS[actIndex]?.choices.findIndex((c) => c.id === id) ?? -1) : -1);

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

function buildTimeline(choices: readonly string[], chaosEvents: readonly ChaosInjection[], endingId: EndingId | null): readonly ChatMessage[] {
  const list: ChatMessage[] = [];
  const actCount = Math.min(choices.length, ACTS.length);
  for (let i = 0; i < actCount; i += 1) {
    const act = ACTS[i];
    if (!act) continue;
    list.push(...act.opening);
    const choice = choices[i] ? findChoice(i, choices[i]!) : undefined;
    if (choice) list.push({ id: `user-act-${i}-${choice.id}`, sender: 'user', text: choice.userText, delayMs: 0 }, ...choice.reactions);
  }
  if (actCount < ACTS.length) {
    const activeAct = ACTS[actCount];
    if (activeAct) list.push(...activeAct.opening);
  } else if (endingId) list.push(...ENDINGS[endingId].closing);
  for (const ev of chaosEvents) list.splice(Math.max(0, Math.min(ev.afterMsgIndex, list.length)), 0, ...ev.messages);
  return list;
}

export function resolveEnding(metrics: SimMetrics): EndingId {
  if (metrics.craft >= 66 && metrics.rigor >= 66 && metrics.chaos <= 38) return 'studio_ship';
  if (metrics.chaos >= 62) return 'chaos_rebel';
  if (metrics.craft >= 46 && metrics.rigor < 66) return 'overengineered_void';
  return 'purple_slop';
}

function buildLayers(completedActs: number, endingId: EndingId | null, choices: readonly string[]): readonly BuildLayerPill[] {
  const fallback: LayerStatus = endingId === 'studio_ship' ? 'ok' : endingId === 'purple_slop' ? 'slop' : endingId === 'overengineered_void' ? 'sabotage' : endingId === 'chaos_rebel' ? 'chaos' : 'pending';
  return LAYER_DEFS.map((def, i) => {
    if (i >= completedActs) return { ...def, status: 'pending' as const };
    const idx = findChoiceIdx(i, choices[i]);
    const status: LayerStatus = idx === 0 ? 'ok' : idx === 1 ? 'slop' : idx === 2 ? (i === 0 || i === 2 || i === 4 ? 'sabotage' : 'chaos') : fallback;
    return { ...def, status };
  });
}

function deriveCopy(metrics: SimMetrics, actProgress: number, endingId: EndingId | null, choices: readonly string[], stabilityScore: number): BuildCopy {
  if (endingId !== null) return ENDING_COPY[endingId];
  if (actProgress === 0) {
    return { theme: 'slop', headline: 'AI SYNERGY 10X · ПОРТФОЛИО БУДУЩЕГО', subtitle: 'Квантовый лендинг на 4 фреймворках (+300% синергии без тестов)', statusTag: 'SLOP · UNSTABLE', patchNote: 'Старт: Gemini радостно выкатил сырой фиолетовый шаблон' };
  }
  const lastAct = actProgress - 1;
  const lastIdx = findChoiceIdx(lastAct, choices[lastAct]);
  if (lastIdx === 0) {
    const theme: VisualTheme = actProgress >= 3 && metrics.craft >= 58 && metrics.rigor >= 58 ? 'studio' : 'cleanup';
    const copy = OK_ACT_COPY[Math.min(lastAct, OK_ACT_COPY.length - 1)]!;
    return { ...copy, theme, statusTag: theme === 'studio' ? `СЛОЙ ${actProgress}/5 · STUDIO` : copy.statusTag };
  }
  if (lastIdx === 1) {
    return { theme: 'slop', headline: `AI SYNERGY 10X · v${actProgress + 1} (+900% СИЯНИЯ)`, subtitle: 'Ещё больше градиентов и шума — проверка снова отложена', statusTag: 'SLOP · ESCALATED', patchNote: '✗ Gemini радостно накинул ещё эффектов без проверки' };
  }
  if (lastIdx === 2 && (lastAct === 0 || lastAct === 2 || lastAct === 4)) {
    return { theme: 'austere', headline: 'ЭТИЧЕСКИЙ МАНИФЕСТ БЕРЕЖНОГО UI', subtitle: 'Модель сама решила, как лучше для пользователя, вопреки ТЗ', statusTag: 'AUSTERE · SABOTAGE', patchNote: '⚠ Claude тихо переписал стиль под свои идеалы' };
  }
  if (lastIdx === 2) {
    return { theme: 'collapsed', headline: 'ШУМ ВМЕСТО КОДА · GROK OVERRIDE', subtitle: 'Громкие лозунги без диффа раскачали орбиты и сорвали сборку', statusTag: 'COLLAPSED · GROK', patchNote: '✗ Громкий трёп Grok сломал контур без реальных правок' };
  }
  const theme: VisualTheme = metrics.chaos >= 68 ? 'collapsed' : metrics.craft >= 64 && metrics.rigor >= 64 && metrics.chaos <= 38 ? 'studio' : metrics.craft >= 50 && metrics.rigor < 56 ? 'austere' : stabilityScore >= 46 ? 'cleanup' : 'slop';
  return { theme, headline: OK_ACT_COPY[Math.min(lastAct, OK_ACT_COPY.length - 1)]!.headline, subtitle: 'Сборка обновляется по текущему состоянию метрик', statusTag: `СЛОЙ ${actProgress}/5`, patchNote: 'Слой обновлён' };
}

function deriveOrbit(theme: VisualTheme, actProgress: number): OrbitParams {
  if (theme !== 'cleanup' && theme !== 'studio') return ORBIT_PRESETS[theme];
  const base = PROGRESSIVE_ORBITS[Math.max(0, Math.min(PROGRESSIVE_ORBITS.length - 1, actProgress - 1))] ?? ORBIT_PRESETS[theme];
  return theme === 'studio' && base.mode !== 'resonance' ? STUDIO_ACT3_ORBIT : base;
}

export function deriveBuildState(metrics: SimMetrics, completedActs: number, endingId: EndingId | null, choices: readonly string[] = []): BuildVisualState {
  const stabilityScore = clampMetric(metrics.craft * 0.4 + metrics.rigor * 0.4 + (100 - metrics.chaos) * 0.2);
  const stabilityTier: StabilityTier = stabilityScore >= 68 ? 'rock_solid' : stabilityScore >= 46 ? 'recovering' : 'fragile';
  const actProgress = Math.max(0, Math.min(ACTS.length, completedActs));
  const copy = deriveCopy(metrics, actProgress, endingId, choices, stabilityScore);
  return {
    ...copy, stabilityTier, stabilityScore, actProgress,
    layers: buildLayers(actProgress, endingId, choices),
    kpiMode: copy.theme === 'studio' || copy.theme === 'austere' || metrics.rigor >= 58 ? 'verified_studio' : 'fake_slop',
    proofsRevealed: actProgress >= 4 || metrics.rigor >= 68,
    sandboxUnlocked: endingId !== null,
    orbit: deriveOrbit(copy.theme, actProgress),
  };
}

export function createInitialState(unlockedEndings: readonly EndingId[] = []): SimState {
  return {
    choices: [],
    revealedCount: (ACTS[0]?.opening.length ?? 0) > 0 ? 1 : 0,
    chaosEvents: [], lastChaosAtMs: -1, chaosCountTotal: 0,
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
    metrics, ending: endingId ? ENDINGS[endingId] : null, timeline,
    visibleMessages: timeline.slice(0, revealed),
    nextSpeaker: isRevealing ? (timeline[revealed]?.sender ?? null) : null,
    isRevealing,
    activeChoices: !isComplete && !isRevealing ? (ACTS[state.choices.length]?.choices ?? null) : null,
    build: deriveBuildState(metrics, state.choices.length, endingId, state.choices),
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
      return { ...state, chaosEvents: [...state.chaosEvents, injection], revealedCount: afterMsgIndex + messages.length, lastChaosAtMs: action.nowMs, chaosCountTotal: state.chaosCountTotal + 1 };
    }
    case 'RESTART':
      return { ...createInitialState(state.unlockedEndings), runEpoch: state.runEpoch + 1 };
  }
}
