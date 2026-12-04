import {
  ACTS,
  CANONICAL_ENDING_PATHS,
  CHAOS_REACTIONS,
  CHAOS_SPAM_REACTIONS,
  ENDINGS,
  SANDBOX_WORD_TRIGGERS,
} from '../content/scenarioScript';
import { MAX_FOURIER_HARMONICS } from './fourierEngine';
import { normalizeLogoText } from './glyphTargets';
import type {
  BuildLayerPill,
  BuildVisualState,
  ChatMessage,
  ChoiceOption,
  ChaosInjection,
  EndingId,
  LayerStatus,
  OrbitParams,
  ProofsMode,
  SimAction,
  SimMetrics,
  SimProjection,
  SimState,
  StabilityTier,
  StageCue,
  VisualTheme,
} from './types';

export const CHAOS_CHAT_COOLDOWN_MS = 2500;
export const MAX_CHAOS_PER_ACT = 2;
export const INITIAL_METRICS: SimMetrics = { craft: 30, rigor: 30, chaos: 50 };
export const ENDING_IDS: readonly EndingId[] = [
  'studio_ship',
  'purple_slop',
  'overengineered_void',
  'chaos_rebel',
];
const EMPTY_CUE: StageCue = {};
const LAYER_DEFS = [
  { id: 'design', label: 'Дизайн' },
  { id: 'physics', label: 'Физика' },
  { id: 'core', label: 'Ядро' },
  { id: 'proofs', label: 'Пруфы' },
  { id: 'release', label: 'Релиз' },
] as const;
type BuildCopy = {
  theme: VisualTheme;
  headline: string;
  subtitle: string;
  statusTag: string;
  patchNote: string;
};

const ENDING_COPY: Record<EndingId, BuildCopy> = {
  studio_ship: {
    theme: 'studio',
    headline: 'ИВАН СТАРОСЕЛЕЦ · AI-FIRST BUILDER',
    subtitle: 'Управляемый рой моделей, проверяемые пруфы и чистый физический логотип MOX',
    statusTag: 'Финал · Студия проверена',
    patchNote: '✓ Финальный билд верифицирован: 4 пруфа и песочница логотипа MOX',
  },
  purple_slop: {
    theme: 'slop',
    headline: 'AI SYNERGY 10X · ФИНАЛ В СЛОПЕ',
    subtitle: 'Фиолетовые градиенты и +300% синергии победили здравый смысл',
    statusTag: 'Финал · Слоп в проде',
    patchNote: '✗ Релиз ушёл в прод как сырой фиолетовый шаблон без тестов',
  },
  overengineered_void: {
    theme: 'austere',
    headline: 'ЭТИЧЕСКИЙ МОНОЛИТ · БЕЗ РЕЛИЗА',
    subtitle: 'Углы скруглены в круг и манифест чист, но дедлайн сгорел',
    statusTag: 'Финал · Без релиза',
    patchNote: '⚠ Claude скруглил логотип под свои идеалы — релиз не верифицирован',
  },
  chaos_rebel: {
    theme: 'collapsed',
    headline: 'РАЗНОС КОНТУРА · UNHINGED MODE',
    subtitle: 'На сцене 404 и нулевой git log — зато разбор вышел честным',
    statusTag: 'Финал · Хаос и 404',
    patchNote: '✗ Контур разорвало в 404: шум победил спецификацию',
  },
};
const OK_ACT_COPY = [
  {
    headline: 'SWARM ROOM · СЛОЙ 1: СЛОП СНЯТ',
    subtitle: 'Убрали лишний неон и собрали чистый 3D-каркас логотипа MOX',
    statusTag: 'Слой 1/5 · Дизайн',
    patchNote: '✓ Убран фиолетовый слоп, эпициклы Фурье вышли на контур MOX',
  },
  {
    headline: 'SWARM ROOM · СЛОЙ 2: 3D-ЯДРО MOX ЗАЖАТО',
    subtitle: 'Интегратор стабилизирован, NaN и фазовый дрейф под контролем',
    statusTag: 'Слой 2/5 · Физика',
    patchNote: '✓ Введён dt <= 0.05, 3D-эпициклы держат контур MOX без джиттера',
  },
  {
    headline: 'SWARM ROOM · СЛОЙ 3: ЯДРО GPT ПО ТЗ',
    subtitle: 'Контракты чистые, редьюсер и DFT-ядро собраны без лишней драмы',
    statusTag: 'Слой 3/5 · Ядро',
    patchNote: '✓ GPT молча переписал ядро по спецификации, ноль шума',
  },
  {
    headline: 'SWARM ROOM · СЛОЙ 4: ПРУФЫ НА СТОЛЕ',
    subtitle: 'Маркетинговые мифы заменены на живые ссылки и метрики',
    statusTag: 'Слой 4/5 · Пруфы',
    patchNote: '✓ Подтянуты 4 верифицированных кейса вместо +300% ROI',
  },
] as const;

const MINT_CLEANUP_PALETTE: readonly [string, string, string] = ['#80e3d7', '#94a3b8', '#e2e8f0'];
const MINT_STUDIO_PALETTE: readonly [string, string, string] = ['#80e3d7', '#5fd6c7', '#c8f7f1'];

const INITIAL_CLEAN_ORBIT: OrbitParams = {
  mode: 'glyph',
  shape: 'MOX',
  harmonics: MAX_FOURIER_HARMONICS,
  gravity: 1.4,
  swirl: 0.35,
  damping: 0.935,
  jitter: 0.025,
  containment: 0.96,
  palette: MINT_STUDIO_PALETTE,
  speedScale: 1.0,
};

const ORBIT_PRESETS: Record<VisualTheme, OrbitParams> = {
  slop: {
    mode: 'slop',
    shape: 'MOX_BROKEN',
    harmonics: 8,
    gravity: 0.35,
    swirl: 0.55,
    damping: 0.992,
    jitter: 0.95,
    containment: 0.22,
    palette: ['#c026d3', '#38bdf8', '#facc15'],
    speedScale: 1.15,
  },
  cleanup: {
    mode: 'glyph',
    shape: 'MOX',
    harmonics: 96,
    gravity: 1.05,
    swirl: 0.45,
    damping: 0.95,
    jitter: 0.16,
    containment: 0.82,
    palette: MINT_CLEANUP_PALETTE,
    speedScale: 1.0,
  },
  austere: {
    mode: 'glyph',
    shape: 'CIRCLE',
    harmonics: 1,
    gravity: 1.25,
    swirl: 0.3,
    damping: 0.94,
    jitter: 0.06,
    containment: 0.92,
    palette: ['#94a3b8', '#cbd5e1', '#64748b'],
    speedScale: 0.88,
  },
  studio: {
    mode: 'glyph',
    shape: 'MOX',
    harmonics: MAX_FOURIER_HARMONICS,
    gravity: 1.48,
    swirl: 0.4,
    damping: 0.93,
    jitter: 0.02,
    containment: 0.97,
    palette: MINT_STUDIO_PALETTE,
    speedScale: 1.0,
  },
  collapsed: {
    mode: 'glyph',
    shape: '404',
    harmonics: 32,
    gravity: 0.72,
    swirl: 0.85,
    damping: 0.96,
    jitter: 0.65,
    containment: 0.42,
    palette: ['#fb7185', '#f97316', '#facc15'],
    speedScale: 1.25,
  },
};
const PROGRESSIVE_ORBITS: readonly OrbitParams[] = [
  {
    mode: 'glyph',
    shape: 'MOX',
    harmonics: 56,
    gravity: 0.95,
    swirl: 0.45,
    damping: 0.952,
    jitter: 0.18,
    containment: 0.78,
    palette: MINT_CLEANUP_PALETTE,
    speedScale: 1.02,
  },
  {
    mode: 'glyph',
    shape: 'MOX',
    harmonics: 96,
    gravity: 1.18,
    swirl: 0.42,
    damping: 0.945,
    jitter: 0.11,
    containment: 0.88,
    palette: MINT_CLEANUP_PALETTE,
    speedScale: 1.0,
  },
  {
    mode: 'glyph',
    shape: 'MOX',
    harmonics: 192,
    gravity: 1.32,
    swirl: 0.4,
    damping: 0.938,
    jitter: 0.06,
    containment: 0.93,
    palette: MINT_STUDIO_PALETTE,
    speedScale: 0.98,
  },
  {
    mode: 'glyph',
    shape: 'MOX',
    harmonics: 384,
    gravity: 1.42,
    swirl: 0.4,
    damping: 0.934,
    jitter: 0.035,
    containment: 0.95,
    palette: MINT_STUDIO_PALETTE,
    speedScale: 0.98,
  },
  ORBIT_PRESETS.studio,
];

const OVERRIDE_ORBIT_CACHE = new Map<string, OrbitParams>();
const clampMetric = (v: number): number => Math.max(0, Math.min(100, Math.round(v)));
const findChoice = (actIndex: number, id: string | undefined): ChoiceOption | undefined =>
  id ? ACTS[actIndex]?.choices.find((c) => c.id === id) : undefined;

function computeMetrics(choices: readonly string[]): SimMetrics {
  let { craft, rigor, chaos } = INITIAL_METRICS;
  for (let i = 0; i < choices.length && i < ACTS.length; i += 1) {
    const d = findChoice(i, choices[i])?.delta;
    if (d) {
      craft = clampMetric(craft + (d.craft ?? 0));
      rigor = clampMetric(rigor + (d.rigor ?? 0));
      chaos = clampMetric(chaos + (d.chaos ?? 0));
    }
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
    const ch = findChoice(i, choices[i]);
    if (ch)
      list.push(
        { id: `user-act-${i}-${ch.id}`, sender: 'user', text: ch.userText, delayMs: 0 },
        ...ch.reactions,
      );
  }
  if (actCount < ACTS.length) {
    const a = ACTS[actCount];
    if (a) list.push(...a.opening);
  } else if (endingId) list.push(...ENDINGS[endingId].closing);
  for (const ev of chaosEvents)
    list.splice(Math.max(0, Math.min(ev.afterMsgIndex, list.length)), 0, ...ev.messages);
  return list;
}

export function resolveEnding(m: SimMetrics): EndingId {
  if (m.craft >= 58 && m.rigor >= 56 && m.chaos <= 42) return 'studio_ship';
  if (m.chaos >= 64) return 'chaos_rebel';
  if (m.craft >= 48 && m.rigor < 56) return 'overengineered_void';
  return 'purple_slop';
}

export function computePathMatrix(): Record<EndingId, number> {
  const counts: Record<EndingId, number> = {
    studio_ship: 0,
    purple_slop: 0,
    overengineered_void: 0,
    chaos_rebel: 0,
  };
  const walk = (i: number, m: SimMetrics): void => {
    if (i === ACTS.length) {
      counts[resolveEnding(m)] += 1;
      return;
    }
    for (const c of ACTS[i]!.choices)
      walk(i + 1, {
        craft: clampMetric(m.craft + (c.delta.craft ?? 0)),
        rigor: clampMetric(m.rigor + (c.delta.rigor ?? 0)),
        chaos: clampMetric(m.chaos + (c.delta.chaos ?? 0)),
      });
  };
  walk(0, INITIAL_METRICS);
  return counts;
}

function buildLayers(
  completedActs: number,
  endingId: EndingId | null,
  choices: readonly string[],
): readonly BuildLayerPill[] {
  const fb: LayerStatus =
    endingId === 'studio_ship'
      ? 'ok'
      : endingId === 'purple_slop'
        ? 'slop'
        : endingId === 'overengineered_void'
          ? 'sabotage'
          : endingId === 'chaos_rebel'
            ? 'chaos'
            : 'pending';
  return LAYER_DEFS.map((def, i) => {
    if (i >= completedActs) return { ...def, status: 'pending' as const };
    const intent = findChoice(i, choices[i])?.intent;
    return { ...def, status: intent === 'spec' ? 'ok' : (intent ?? fb) };
  });
}

function deriveCopy(
  m: SimMetrics,
  actProgress: number,
  endingId: EndingId | null,
  choices: readonly string[],
  score: number,
  activeCue: StageCue,
): BuildCopy {
  if (endingId !== null) return ENDING_COPY[endingId];
  if (actProgress === 0) {
    if (activeCue.themeOverride === 'slop') {
      return {
        theme: 'slop',
        headline: 'AI SYNERGY 10X · ЛОГОТИП MOX',
        subtitle: 'Gemini накинул фиолетовый слоп и +300% синергии без тестов',
        statusTag: 'Акт 1/5 · Перехват слопом',
        patchNote: '✗ Gemini сломал чистый логотип фиолетовым слопом',
      };
    }
    return {
      theme: 'cleanup',
      headline: 'SWARM ROOM · БРИФ MOX',
      subtitle: 'Собери живой логотип MOX за 5 дней и доведи до честного релиза',
      statusTag: 'Акт 1/5 · Бриф',
      patchNote: 'Старт: чистый контур MOX готов — запускаем рой',
    };
  }
  const lastAct = actProgress - 1;
  const intent = findChoice(lastAct, choices[lastAct])?.intent;
  if (intent === 'spec') {
    const theme: VisualTheme =
      actProgress >= 3 && m.craft >= 58 && m.rigor >= 58 ? 'studio' : 'cleanup';
    const copy = OK_ACT_COPY[Math.min(lastAct, OK_ACT_COPY.length - 1)]!;
    return {
      ...copy,
      theme,
      statusTag: theme === 'studio' ? `Слой ${actProgress}/5 · Студия` : copy.statusTag,
    };
  }
  if (intent === 'slop')
    return {
      theme: 'slop',
      headline: `AI SYNERGY 10X · v${actProgress + 1} (+900% СИЯНИЯ)`,
      subtitle: 'Ещё больше градиентов и шума — проверка снова отложена',
      statusTag: `Слой ${actProgress}/5 · Слоп`,
      patchNote: '✗ Gemini радостно накинул ещё эффектов без проверки',
    };
  if (intent === 'sabotage')
    return {
      theme: 'austere',
      headline: 'ЭТИЧЕСКИЙ МАНИФЕСТ БЕРЕЖНОГО UI',
      subtitle: 'Модель сама скруглила логотип и переписала UI вопреки ТЗ',
      statusTag: `Слой ${actProgress}/5 · Самоправки`,
      patchNote: '⚠ Claude тихо переписал стиль под свои идеалы',
    };
  if (intent === 'chaos')
    return {
      theme: 'collapsed',
      headline: 'ШУМ ВМЕСТО КОДА · GROK OVERRIDE',
      subtitle: 'Громкие лозунги без диффа раскачали физику и вывели 404',
      statusTag: `Слой ${actProgress}/5 · Разнос`,
      patchNote: '✗ Громкий трёп Grok сломал контур без реальных правок',
    };
  const theme: VisualTheme =
    m.chaos >= 64
      ? 'collapsed'
      : m.craft >= 58 && m.rigor >= 56 && m.chaos <= 42
        ? 'studio'
        : m.craft >= 48 && m.rigor < 56
          ? 'austere'
          : score >= 46
            ? 'cleanup'
            : 'slop';
  return {
    theme,
    headline: OK_ACT_COPY[Math.min(lastAct, OK_ACT_COPY.length - 1)]!.headline,
    subtitle: 'Сборка обновляется по текущему состоянию метрик',
    statusTag: `Слой ${actProgress}/5`,
    patchNote: 'Слой обновлён',
  };
}

function deriveProofsMode(
  completedActs: number,
  endingId: EndingId | null,
  choices: readonly string[],
): ProofsMode {
  if (endingId === 'studio_ship') return 'verified';
  if (completedActs < 4) return 'hidden';
  const intent = findChoice(3, choices[3])?.intent;
  if (intent)
    return intent === 'spec'
      ? 'verified'
      : intent === 'slop'
        ? 'fake_hype'
        : intent === 'chaos'
          ? 'broken_404'
          : 'hidden';
  return endingId === 'purple_slop'
    ? 'fake_hype'
    : endingId === 'chaos_rebel'
      ? 'broken_404'
      : endingId === 'overengineered_void'
        ? 'hidden'
        : 'verified';
}

function deriveOrbit(theme: VisualTheme, actProgress: number, shapeOverride?: string): OrbitParams {
  if (shapeOverride === 'MOX_BROKEN') return ORBIT_PRESETS.slop;
  if (shapeOverride === 'CIRCLE') return ORBIT_PRESETS.austere;
  if (shapeOverride === '404') return ORBIT_PRESETS.collapsed;
  if (!shapeOverride && actProgress === 0 && theme === 'cleanup') return INITIAL_CLEAN_ORBIT;
  const prog =
    PROGRESSIVE_ORBITS[Math.max(0, Math.min(PROGRESSIVE_ORBITS.length - 1, actProgress - 1))] ??
    ORBIT_PRESETS[theme];
  if (!shapeOverride)
    return theme === 'cleanup' || theme === 'studio' ? prog : ORBIT_PRESETS[theme];
  const key = `${theme}|${actProgress}|${shapeOverride}`;
  const cached = OVERRIDE_ORBIT_CACHE.get(key);
  if (cached) return cached;
  const base = theme === 'cleanup' || theme === 'studio' ? prog : ORBIT_PRESETS[theme];
  const built: OrbitParams = {
    ...base,
    mode: 'glyph',
    shape: shapeOverride,
    gravity: Math.max(base.gravity, 1.15),
    jitter: Math.min(base.jitter, 0.12),
    containment: Math.max(base.containment, 0.86),
  };
  OVERRIDE_ORBIT_CACHE.set(key, built);
  return built;
}

function foldActiveCue(messages: readonly ChatMessage[]): StageCue {
  const out: { -readonly [K in keyof StageCue]: StageCue[K] } = {};
  for (const msg of messages) {
    const c = msg.stageCue;
    if (!c) continue;
    if (c.themeOverride !== undefined)
      out.themeOverride = c.themeOverride === 'normal' ? undefined : c.themeOverride;
    if (c.chaosBtnLabel !== undefined) out.chaosBtnLabel = c.chaosBtnLabel || undefined;
    if (c.chaosBtnDisabled !== undefined) out.chaosBtnDisabled = c.chaosBtnDisabled;
    if (c.brandOverride !== undefined) out.brandOverride = c.brandOverride || undefined;
    if (c.shapeOverride !== undefined) out.shapeOverride = c.shapeOverride || undefined;
    if (c.stabilityOverride !== undefined)
      out.stabilityOverride = c.stabilityOverride === 'normal' ? undefined : c.stabilityOverride;
    if (c.stampText !== undefined) out.stampText = c.stampText || undefined;
    if (c.bloatFps !== undefined) out.bloatFps = c.bloatFps > 0 ? c.bloatFps : undefined;
    if (c.autoChaosImpulse !== undefined) {
      out.autoChaosImpulse = c.autoChaosImpulse;
      out.autoChaosMsgId = msg.id;
    }
  }
  return out;
}

export function deriveBuildState(
  metrics: SimMetrics,
  completedActs: number,
  endingId: EndingId | null,
  choices: readonly string[] = [],
  activeCue: StageCue = EMPTY_CUE,
): BuildVisualState {
  const stabilityScore = clampMetric(
    metrics.craft * 0.4 + metrics.rigor * 0.4 + (100 - metrics.chaos) * 0.2,
  );
  const stabilityTier: StabilityTier =
    stabilityScore >= 68 ? 'rock_solid' : stabilityScore >= 46 ? 'recovering' : 'fragile';
  const actProgress = Math.max(0, Math.min(ACTS.length, completedActs));
  const copy = deriveCopy(metrics, actProgress, endingId, choices, stabilityScore, activeCue);
  const proofsMode = deriveProofsMode(actProgress, endingId, choices);
  const kpiMode =
    actProgress === 0
      ? copy.theme === 'slop'
        ? 'fake_slop'
        : 'verified_studio'
      : copy.theme === 'studio' ||
          copy.theme === 'austere' ||
          copy.theme === 'cleanup' ||
          metrics.rigor >= 56
        ? 'verified_studio'
        : 'fake_slop';
  return {
    ...copy,
    stabilityTier,
    stabilityScore,
    actProgress,
    layers: buildLayers(actProgress, endingId, choices),
    kpiMode,
    proofsMode,
    proofsRevealed: proofsMode === 'verified',
    activeCue,
    sandboxUnlocked: endingId !== null,
    orbit: deriveOrbit(copy.theme, actProgress, activeCue.shapeOverride),
  };
}

export const createInitialState = (unlockedEndings: readonly EndingId[] = []): SimState => ({
  choices: [],
  revealedCount: (ACTS[0]?.opening.length ?? 0) > 0 ? 1 : 0,
  chaosEvents: [],
  lastChaosAtMs: -1,
  chaosCountTotal: 0,
  unlockedEndings: ENDING_IDS.filter((id) => unlockedEndings.includes(id)),
  runEpoch: 0,
  triggeredWords: [],
  spamTierHit: 0,
});

export function projectSim(state: SimState): SimProjection {
  const metrics = computeMetrics(state.choices),
    isComplete = state.choices.length >= ACTS.length;
  const endingId = isComplete ? resolveEnding(metrics) : null;
  const timeline = buildTimeline(state.choices, state.chaosEvents, endingId);
  const revealed = Math.max(0, Math.min(state.revealedCount, timeline.length)),
    isRevealing = revealed < timeline.length;
  const visibleMessages = timeline.slice(0, revealed);
  let cueSlice = visibleMessages;
  if (endingId !== null) {
    const firstId = ENDINGS[endingId].closing[0]?.id;
    const closeIdx = firstId ? visibleMessages.findIndex((m) => m.id === firstId) : -1;
    const startIdx =
      closeIdx >= 0
        ? closeIdx
        : visibleMessages.findIndex(
            (m) => m.id === `user-act-${ACTS.length - 1}-${state.choices[ACTS.length - 1]}`,
          );
    cueSlice = startIdx >= 0 ? visibleMessages.slice(startIdx) : [];
  }
  const activeCue = cueSlice.length > 0 ? foldActiveCue(cueSlice) : EMPTY_CUE;
  return {
    currentActIndex: Math.min(state.choices.length, ACTS.length - 1),
    metrics,
    ending: endingId ? ENDINGS[endingId] : null,
    timeline,
    visibleMessages,
    nextSpeaker: isRevealing ? (timeline[revealed]?.sender ?? null) : null,
    isRevealing,
    activeChoices:
      !isComplete && !isRevealing ? (ACTS[state.choices.length]?.choices ?? null) : null,
    build: deriveBuildState(metrics, state.choices.length, endingId, state.choices, activeCue),
  };
}

function injectEphemeral(
  state: SimState,
  id: string,
  scene: readonly ChatMessage[],
  patch: Partial<SimState>,
): SimState {
  const p = projectSim(state);
  const messages = scene.map((m, i) => ({
    ...m,
    id: `${id}-${i}-${m.id}`,
    ephemeral: true as const,
  }));
  const afterMsgIndex = Math.max(0, Math.min(state.revealedCount, p.timeline.length));
  return {
    ...state,
    ...patch,
    chaosEvents: [
      ...state.chaosEvents,
      { id, actIndex: state.choices.length, afterMsgIndex, tier: p.build.stabilityTier, messages },
    ],
    revealedCount: afterMsgIndex + messages.length,
  };
}

export function simReducer(state: SimState, action: SimAction): SimState {
  switch (action.type) {
    case 'REVEAL_NEXT': {
      const len = projectSim(state).timeline.length;
      return state.revealedCount >= len
        ? state
        : { ...state, revealedCount: state.revealedCount + 1 };
    }
    case 'SKIP_REVEAL': {
      const len = projectSim(state).timeline.length;
      return state.revealedCount >= len ? state : { ...state, revealedCount: len };
    }
    case 'CHOOSE': {
      if (state.choices.length >= ACTS.length || !findChoice(state.choices.length, action.choiceId))
        return state;
      const prevLen = projectSim(state).timeline.length;
      const choices = [...state.choices, action.choiceId];
      const endId = choices.length === ACTS.length ? resolveEnding(computeMetrics(choices)) : null;
      const unlockedEndings =
        endId && !state.unlockedEndings.includes(endId)
          ? [...state.unlockedEndings, endId]
          : state.unlockedEndings;
      return { ...state, choices, revealedCount: prevLen + 1, unlockedEndings };
    }
    case 'REWIND': {
      const sliced = state.choices.slice(
        0,
        Math.max(0, Math.min(action.targetActIndex, state.choices.length)),
      );
      const endId = sliced.length >= ACTS.length ? resolveEnding(computeMetrics(sliced)) : null;
      return {
        ...state,
        choices: sliced,
        revealedCount: buildTimeline(sliced, [], endId).length,
        chaosEvents: [],
        triggeredWords: [],
        spamTierHit: 0,
        lastChaosAtMs: -1,
        runEpoch: state.runEpoch + 1,
      };
    }
    case 'TRIGGER_CHAOS': {
      if (state.lastChaosAtMs >= 0 && action.nowMs - state.lastChaosAtMs < CHAOS_CHAT_COOLDOWN_MS)
        return state;
      if (
        state.chaosEvents.filter(
          (e) => e.actIndex === state.choices.length && e.id.startsWith('chaos-'),
        ).length >= MAX_CHAOS_PER_ACT
      )
        return state;
      const pool = CHAOS_REACTIONS[projectSim(state).build.stabilityTier];
      const scene = pool.length > 0 ? pool[state.chaosCountTotal % pool.length] : undefined;
      return scene?.length
        ? injectEphemeral(state, `chaos-${state.runEpoch}-${state.chaosCountTotal}`, scene, {
            lastChaosAtMs: action.nowMs,
            chaosCountTotal: state.chaosCountTotal + 1,
          })
        : state;
    }
    case 'SANDBOX_WORD_REACT': {
      const word = normalizeLogoText(action.word);
      if (state.triggeredWords.includes(word)) return state;
      const hit = SANDBOX_WORD_TRIGGERS.find((t) => t.words.includes(word));
      return hit
        ? injectEphemeral(
            state,
            `word-${state.runEpoch}-${state.triggeredWords.length}-${word}`,
            [hit.message],
            { triggeredWords: [...state.triggeredWords, word] },
          )
        : state;
    }
    case 'CHAOS_SPAM': {
      const tier = action.count >= 8 ? 8 : action.count >= 5 ? 5 : action.count >= 4 ? 4 : 0;
      if (tier === 0 || tier <= state.spamTierHit) return state;
      const scene = CHAOS_SPAM_REACTIONS[tier];
      return scene?.length
        ? injectEphemeral(state, `spam-${state.runEpoch}-${tier}`, scene, { spamTierHit: tier })
        : state;
    }
    case 'JUMP_ENDING': {
      const path = CANONICAL_ENDING_PATHS[action.endingId];
      if (!path) return state;
      const choices = [...path];
      const totalLen = buildTimeline(choices, [], action.endingId).length;
      const unlockedEndings = state.unlockedEndings.includes(action.endingId)
        ? state.unlockedEndings
        : [...state.unlockedEndings, action.endingId];
      return {
        ...state,
        choices,
        chaosEvents: [],
        triggeredWords: [],
        spamTierHit: 0,
        lastChaosAtMs: -1,
        runEpoch: state.runEpoch + 1,
        unlockedEndings,
        revealedCount: Math.max(0, totalLen - ENDINGS[action.endingId].closing.length),
      };
    }
    case 'UNLOCK_ALL_ENDINGS':
      return state.unlockedEndings.length === ENDING_IDS.length
        ? state
        : { ...state, unlockedEndings: [...ENDING_IDS] };
    case 'RESTART':
      return { ...createInitialState(state.unlockedEndings), runEpoch: state.runEpoch + 1 };
  }
}
