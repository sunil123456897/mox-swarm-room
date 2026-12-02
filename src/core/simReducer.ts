import { ACTS, CHAOS_REACTIONS, ENDINGS } from '../content/scenarioScript';
import type {
  BuildLayerPill, BuildVisualState, ChatMessage, ChoiceIntent, ChoiceOption, ChaosInjection,
  EndingId, LayerStatus, OrbitParams, ProofsMode, SimAction, SimMetrics, SimProjection,
  SimState, StabilityTier, StageCue, VisualTheme,
} from './types';

export const CHAOS_CHAT_COOLDOWN_MS = 2500;
export const MAX_CHAOS_PER_ACT = 2;
export const INITIAL_METRICS: SimMetrics = { craft: 30, rigor: 30, chaos: 50 };
export const ENDING_IDS: readonly EndingId[] = ['studio_ship', 'purple_slop', 'overengineered_void', 'chaos_rebel'];
const EMPTY_CUE: StageCue = {};
const LAYER_DEFS = [
  { id: 'design', label: 'Дизайн' }, { id: 'physics', label: 'Физика' }, { id: 'core', label: 'Ядро' },
  { id: 'proofs', label: 'Пруфы' }, { id: 'release', label: 'Релиз' },
] as const;

type BuildCopy = { theme: VisualTheme; headline: string; subtitle: string; statusTag: string; patchNote: string };

const ENDING_COPY: Record<EndingId, BuildCopy> = {
  studio_ship: { theme: 'studio', headline: 'ИВАН СТАРОСЕЛЕЦ · AI-FIRST BUILDER', subtitle: 'Управляемый рой моделей, проверяемые пруфы и чистый физический логотип MOX', statusTag: 'STUDIO · VERIFIED', patchNote: '✓ Финальный билд верифицирован: 4 пруфа и песочница логотипа MOX' },
  purple_slop: { theme: 'slop', headline: 'AI SYNERGY 10X · ФИНАЛ В СЛОПЕ', subtitle: 'Фиолетовые градиенты и +300% синергии победили здравый смысл', statusTag: 'SLOP · SHIPPED', patchNote: '✗ Релиз ушёл в прод как сырой фиолетовый шаблон без тестов' },
  overengineered_void: { theme: 'austere', headline: 'ЭТИЧЕСКИЙ МОНОЛИТ · БЕЗ РЕЛИЗА', subtitle: 'Углы скруглены в круг и манифест чист, но дедлайн сгорел', statusTag: 'AUSTERE · UNVERIFIED', patchNote: '⚠ Claude скруглил логотип под свои идеалы — релиз не верифицирован' },
  chaos_rebel: { theme: 'collapsed', headline: 'РАЗНОС КОНТУРА · UNHINGED MODE', subtitle: 'На сцене 404 и нулевой git log — зато разбор вышел честным', statusTag: 'COLLAPSED · CHAOS', patchNote: '✗ Контур разорвало в 404: шум победил спецификацию' },
};

const OK_ACT_COPY = [
  { headline: 'SWARM ROOM · СЛОЙ 1: СЛОП СНЯТ', subtitle: 'Убрали лишний неон и собрали чистый каркас логотипа MOX', statusTag: 'СЛОЙ 1/5 · CLEANUP', patchNote: '✓ Убран фиолетовый слоп, частицы встали в логотип MOX' },
  { headline: 'SWARM ROOM · СЛОЙ 2: ФИЗИКА MOX ЗАЖАТА', subtitle: 'Физика стабилизирована, NaN и разлёт частиц под контролем', statusTag: 'СЛОЙ 2/5 · PHYSICS', patchNote: '✓ Введён dt <= 0.05, пружины держат контур MOX без джиттера' },
  { headline: 'SWARM ROOM · СЛОЙ 3: ЯДРО GPT ПО ТЗ', subtitle: 'Контракты чистые, редьюсер и ядро собраны без лишней драмы', statusTag: 'СЛОЙ 3/5 · CORE', patchNote: '✓ GPT молча переписал ядро по спецификации, ноль шума' },
  { headline: 'SWARM ROOM · СЛОЙ 4: ПРУФЫ НА СТОЛЕ', subtitle: 'Маркетинговые мифы заменены на живые ссылки и метрики', statusTag: 'СЛОЙ 4/5 · PROOFS', patchNote: '✓ Подтянуты 4 верифицированных кейса вместо +300% ROI' },
] as const;

const ORBIT_PRESETS: Record<VisualTheme, OrbitParams> = {
  slop: { mode: 'slop', shape: 'MOX_BROKEN', gravity: 0.35, swirl: 0.55, damping: 0.992, jitter: 0.95, containment: 0.22, palette: ['#c026d3', '#38bdf8', '#facc15'], speedScale: 1.15 },
  cleanup: { mode: 'glyph', shape: 'MOX', gravity: 1.05, swirl: 0.45, damping: 0.95, jitter: 0.16, containment: 0.82, palette: ['#38bdf8', '#94a3b8', '#e2e8f0'], speedScale: 1.0 },
  austere: { mode: 'glyph', shape: 'CIRCLE', gravity: 1.25, swirl: 0.3, damping: 0.94, jitter: 0.06, containment: 0.92, palette: ['#94a3b8', '#cbd5e1', '#64748b'], speedScale: 0.88 },
  studio: { mode: 'glyph', shape: 'MOX', gravity: 1.48, swirl: 0.4, damping: 0.93, jitter: 0.02, containment: 0.97, palette: ['#5eead4', '#38bdf8', '#f5d0a9'], speedScale: 1.0 },
  collapsed: { mode: 'glyph', shape: '404', gravity: 0.72, swirl: 0.85, damping: 0.96, jitter: 0.65, containment: 0.42, palette: ['#fb7185', '#f97316', '#facc15'], speedScale: 1.25 },
};

const PROGRESSIVE_ORBITS: readonly OrbitParams[] = [
  { mode: 'glyph', shape: 'MOX', gravity: 0.95, swirl: 0.45, damping: 0.952, jitter: 0.18, containment: 0.78, palette: ['#38bdf8', '#94a3b8', '#cbd5e1'], speedScale: 1.02 },
  { mode: 'glyph', shape: 'MOX', gravity: 1.18, swirl: 0.42, damping: 0.945, jitter: 0.11, containment: 0.88, palette: ['#38bdf8', '#22d3ee', '#e2e8f0'], speedScale: 1.0 },
  { mode: 'glyph', shape: 'MOX', gravity: 1.32, swirl: 0.4, damping: 0.938, jitter: 0.06, containment: 0.93, palette: ['#2dd4bf', '#38bdf8', '#e2e8f0'], speedScale: 0.98 },
  { mode: 'glyph', shape: 'MOX', gravity: 1.42, swirl: 0.4, damping: 0.934, jitter: 0.035, containment: 0.95, palette: ['#34d399', '#38bdf8', '#fbbf24'], speedScale: 0.98 },
  ORBIT_PRESETS.studio,
];

const OVERRIDE_ORBIT_CACHE = new Map<string, OrbitParams>();
const clampMetric = (v: number): number => Math.max(0, Math.min(100, Math.round(v)));
const findChoice = (actIndex: number, id: string | undefined): ChoiceOption | undefined =>
  id ? ACTS[actIndex]?.choices.find((c) => c.id === id) : undefined;

function computeMetrics(choices: readonly string[]): SimMetrics {
  let { craft, rigor, chaos } = INITIAL_METRICS;
  for (let i = 0; i < choices.length && i < ACTS.length; i += 1) {
    const choice = findChoice(i, choices[i]);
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
    const choice = findChoice(i, choices[i]);
    if (choice) list.push({ id: `user-act-${i}-${choice.id}`, sender: 'user', text: choice.userText, delayMs: 0 }, ...choice.reactions);
  }
  if (actCount < ACTS.length) { const activeAct = ACTS[actCount]; if (activeAct) list.push(...activeAct.opening); }
  else if (endingId) list.push(...ENDINGS[endingId].closing);
  for (const ev of chaosEvents) list.splice(Math.max(0, Math.min(ev.afterMsgIndex, list.length)), 0, ...ev.messages);
  return list;
}

export function resolveEnding(metrics: SimMetrics): EndingId {
  if (metrics.craft >= 58 && metrics.rigor >= 56 && metrics.chaos <= 42) return 'studio_ship';
  if (metrics.chaos >= 64) return 'chaos_rebel';
  if (metrics.craft >= 48 && metrics.rigor < 56) return 'overengineered_void';
  return 'purple_slop';
}

function buildLayers(completedActs: number, endingId: EndingId | null, choices: readonly string[]): readonly BuildLayerPill[] {
  const fallback: LayerStatus = endingId === 'studio_ship' ? 'ok' : endingId === 'purple_slop' ? 'slop' : endingId === 'overengineered_void' ? 'sabotage' : endingId === 'chaos_rebel' ? 'chaos' : 'pending';
  return LAYER_DEFS.map((def, i) => {
    if (i >= completedActs) return { ...def, status: 'pending' as const };
    const intent = findChoice(i, choices[i])?.intent;
    return { ...def, status: intent === 'spec' ? 'ok' : intent ?? fallback };
  });
}

function deriveCopy(metrics: SimMetrics, actProgress: number, endingId: EndingId | null, choices: readonly string[], stabilityScore: number): BuildCopy {
  if (endingId !== null) return ENDING_COPY[endingId];
  if (actProgress === 0) return { theme: 'slop', headline: 'AI SYNERGY 10X · ЛОГОТИП MOX', subtitle: 'Сломанный квантовый стенд MOX (+300% синергии без тестов)', statusTag: 'SLOP · UNSTABLE', patchNote: 'Старт: Gemini выкатил сломанный фиолетовый логотип MOX' };
  const lastAct = actProgress - 1;
  const intent: ChoiceIntent | undefined = findChoice(lastAct, choices[lastAct])?.intent;
  if (intent === 'spec') {
    const theme: VisualTheme = actProgress >= 3 && metrics.craft >= 58 && metrics.rigor >= 58 ? 'studio' : 'cleanup';
    const copy = OK_ACT_COPY[Math.min(lastAct, OK_ACT_COPY.length - 1)]!;
    return { ...copy, theme, statusTag: theme === 'studio' ? `СЛОЙ ${actProgress}/5 · STUDIO` : copy.statusTag };
  }
  if (intent === 'slop') return { theme: 'slop', headline: `AI SYNERGY 10X · v${actProgress + 1} (+900% СИЯНИЯ)`, subtitle: 'Ещё больше градиентов и шума — проверка снова отложена', statusTag: 'SLOP · ESCALATED', patchNote: '✗ Gemini радостно накинул ещё эффектов без проверки' };
  if (intent === 'sabotage') return { theme: 'austere', headline: 'ЭТИЧЕСКИЙ МАНИФЕСТ БЕРЕЖНОГО UI', subtitle: 'Модель сама скруглила логотип и переписала UI вопреки ТЗ', statusTag: 'AUSTERE · SABOTAGE', patchNote: '⚠ Claude тихо переписал стиль под свои идеалы' };
  if (intent === 'chaos') return { theme: 'collapsed', headline: 'ШУМ ВМЕСТО КОДА · GROK OVERRIDE', subtitle: 'Громкие лозунги без диффа раскачали физику и вывели 404', statusTag: 'COLLAPSED · GROK', patchNote: '✗ Громкий трёп Grok сломал контур без реальных правок' };
  const theme: VisualTheme = metrics.chaos >= 64 ? 'collapsed' : metrics.craft >= 58 && metrics.rigor >= 56 && metrics.chaos <= 42 ? 'studio' : metrics.craft >= 48 && metrics.rigor < 56 ? 'austere' : stabilityScore >= 46 ? 'cleanup' : 'slop';
  return { theme, headline: OK_ACT_COPY[Math.min(lastAct, OK_ACT_COPY.length - 1)]!.headline, subtitle: 'Сборка обновляется по текущему состоянию метрик', statusTag: `СЛОЙ ${actProgress}/5`, patchNote: 'Слой обновлён' };
}

function deriveProofsMode(completedActs: number, endingId: EndingId | null, choices: readonly string[]): ProofsMode {
  if (endingId === 'studio_ship') return 'verified';
  if (completedActs < 4) return 'hidden';
  const act4Intent = findChoice(3, choices[3])?.intent;
  if (act4Intent) return act4Intent === 'spec' ? 'verified' : act4Intent === 'slop' ? 'fake_hype' : act4Intent === 'chaos' ? 'broken_404' : 'hidden';
  return endingId === 'purple_slop' ? 'fake_hype' : endingId === 'chaos_rebel' ? 'broken_404' : endingId === 'overengineered_void' ? 'hidden' : 'verified';
}

function deriveOrbit(theme: VisualTheme, actProgress: number, shapeOverride?: string): OrbitParams {
  if (shapeOverride) {
    if (shapeOverride === 'CIRCLE') return ORBIT_PRESETS.austere;
    if (shapeOverride === '404') return ORBIT_PRESETS.collapsed;
    const key = `${theme}|${actProgress}|${shapeOverride}`;
    const cached = OVERRIDE_ORBIT_CACHE.get(key);
    if (cached) return cached;
    const base = theme === 'cleanup' || theme === 'studio'
      ? (PROGRESSIVE_ORBITS[Math.max(0, Math.min(PROGRESSIVE_ORBITS.length - 1, actProgress - 1))] ?? ORBIT_PRESETS[theme])
      : ORBIT_PRESETS[theme];
    const built: OrbitParams = { ...base, mode: 'glyph', shape: shapeOverride, gravity: Math.max(base.gravity, 1.15), jitter: Math.min(base.jitter, 0.12), containment: Math.max(base.containment, 0.86) };
    OVERRIDE_ORBIT_CACHE.set(key, built);
    return built;
  }
  if (theme !== 'cleanup' && theme !== 'studio') return ORBIT_PRESETS[theme];
  return PROGRESSIVE_ORBITS[Math.max(0, Math.min(PROGRESSIVE_ORBITS.length - 1, actProgress - 1))] ?? ORBIT_PRESETS[theme];
}

function foldActiveCue(messages: readonly ChatMessage[]): StageCue {
  const out: { -readonly [K in keyof StageCue]: StageCue[K] } = {};
  for (const msg of messages) {
    const c = msg.stageCue;
    if (!c) continue;
    if (c.chaosBtnLabel !== undefined) out.chaosBtnLabel = c.chaosBtnLabel || undefined;
    if (c.chaosBtnDisabled !== undefined) out.chaosBtnDisabled = c.chaosBtnDisabled;
    if (c.brandOverride !== undefined) out.brandOverride = c.brandOverride || undefined;
    if (c.shapeOverride !== undefined) out.shapeOverride = c.shapeOverride || undefined;
    if (c.stabilityOverride !== undefined) out.stabilityOverride = c.stabilityOverride === 'normal' ? undefined : c.stabilityOverride;
    if (c.stampText !== undefined) out.stampText = c.stampText || undefined;
    if (c.autoChaosImpulse !== undefined) { out.autoChaosImpulse = c.autoChaosImpulse; out.autoChaosMsgId = msg.id; }
  }
  return out;
}

export function deriveBuildState(metrics: SimMetrics, completedActs: number, endingId: EndingId | null, choices: readonly string[] = [], activeCue: StageCue = EMPTY_CUE): BuildVisualState {
  const stabilityScore = clampMetric(metrics.craft * 0.4 + metrics.rigor * 0.4 + (100 - metrics.chaos) * 0.2);
  const stabilityTier: StabilityTier = stabilityScore >= 68 ? 'rock_solid' : stabilityScore >= 46 ? 'recovering' : 'fragile';
  const actProgress = Math.max(0, Math.min(ACTS.length, completedActs));
  const copy = deriveCopy(metrics, actProgress, endingId, choices, stabilityScore);
  const proofsMode = deriveProofsMode(actProgress, endingId, choices);
  return {
    ...copy, stabilityTier, stabilityScore, actProgress, layers: buildLayers(actProgress, endingId, choices),
    kpiMode: copy.theme === 'studio' || copy.theme === 'austere' || metrics.rigor >= 56 ? 'verified_studio' : 'fake_slop',
    proofsMode, proofsRevealed: proofsMode === 'verified', activeCue, sandboxUnlocked: endingId !== null,
    orbit: deriveOrbit(copy.theme, actProgress, activeCue.shapeOverride),
  };
}

export function createInitialState(unlockedEndings: readonly EndingId[] = []): SimState {
  return {
    choices: [], revealedCount: (ACTS[0]?.opening.length ?? 0) > 0 ? 1 : 0,
    chaosEvents: [], lastChaosAtMs: -1, chaosCountTotal: 0,
    unlockedEndings: ENDING_IDS.filter((id) => unlockedEndings.includes(id)), runEpoch: 0,
  };
}

export function projectSim(state: SimState): SimProjection {
  const metrics = computeMetrics(state.choices);
  const isComplete = state.choices.length >= ACTS.length;
  const endingId = isComplete ? resolveEnding(metrics) : null;
  const timeline = buildTimeline(state.choices, state.chaosEvents, endingId);
  const revealed = Math.max(0, Math.min(state.revealedCount, timeline.length));
  const isRevealing = revealed < timeline.length;
  const visibleMessages = timeline.slice(0, revealed);
  const activeCue = foldActiveCue(visibleMessages);
  return {
    currentActIndex: Math.min(state.choices.length, ACTS.length - 1),
    metrics, ending: endingId ? ENDINGS[endingId] : null, timeline, visibleMessages,
    nextSpeaker: isRevealing ? (timeline[revealed]?.sender ?? null) : null, isRevealing,
    activeChoices: !isComplete && !isRevealing ? (ACTS[state.choices.length]?.choices ?? null) : null,
    build: deriveBuildState(metrics, state.choices.length, endingId, state.choices, activeCue),
  };
}

export function simReducer(state: SimState, action: SimAction): SimState {
  switch (action.type) {
    case 'REVEAL_NEXT': { const len = projectSim(state).timeline.length; return state.revealedCount >= len ? state : { ...state, revealedCount: state.revealedCount + 1 }; }
    case 'SKIP_REVEAL': { const len = projectSim(state).timeline.length; return state.revealedCount >= len ? state : { ...state, revealedCount: len }; }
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
      return { ...state, choices: sliced, revealedCount: buildTimeline(sliced, [], endingId).length, chaosEvents: [], lastChaosAtMs: -1, runEpoch: state.runEpoch + 1 };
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
    case 'RESTART': return { ...createInitialState(state.unlockedEndings), runEpoch: state.runEpoch + 1 };
  }
}
