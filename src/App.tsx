import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { EndingGalleryPopover } from './components/EndingGalleryPopover';
import { InfoTabView } from './components/InfoTabView';
import { LiveStagePanel } from './components/LiveStagePanel';
import { SwarmChatPanel } from './components/SwarmChatPanel';
import { MAX_FOURIER_HARMONICS } from './core/fourierEngine';
import { normalizeLogoText } from './core/glyphTargets';
import {
  computePathMatrix,
  createInitialState,
  ENDING_IDS,
  projectSim,
  simReducer,
} from './core/simReducer';
import type { AudioSynth, EndingId, SimAction, TabId } from './core/types';
import { createAudioSynth } from './lib/audioSynth';
import { computeTabTitle, registerDevToolsEasterEgg, setThemeFavicon } from './lib/browserChrome';
import { computeStreamDurationMs, computeTurnPacing } from './lib/chatPacing';

const STORAGE_KEY = 'mox-swarm-room:unlocked-endings:v1';
const TABS: readonly { id: TabId; label: string }[] = [
  { id: 'sim', label: 'Симуляция' },
  { id: 'workflow', label: 'AI Workflow' },
  { id: 'stack', label: 'Стек' },
];
interface DeepLinkInit {
  active: boolean;
  word: string;
  harmonics: number;
}

function parseDeepLink(): DeepLinkInit {
  try {
    const sp = new URLSearchParams(window.location.search);
    const rawWord = sp.get('word');
    const rawMode = sp.get('mode');
    const rawN = sp.get('n');
    const rawPol = sp.get('pol');
    const parsedN = rawN !== null ? Number.parseInt(rawN, 10) : Number.NaN;
    return {
      active: rawWord !== null || rawMode !== null || rawN !== null || rawPol !== null,
      word: rawWord ? normalizeLogoText(rawWord) : 'MOX',
      harmonics: Number.isFinite(parsedN)
        ? Math.max(1, Math.min(MAX_FOURIER_HARMONICS, parsedN))
        : MAX_FOURIER_HARMONICS,
    };
  } catch {
    return { active: false, word: 'MOX', harmonics: MAX_FOURIER_HARMONICS };
  }
}

function loadUnlockedEndings(): EndingId[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid = new Set<string>(ENDING_IDS);
    return parsed.filter((item): item is EndingId => typeof item === 'string' && valid.has(item));
  } catch {
    return [];
  }
}

const INTRO_DURATION_MS = 1900;

function getInitialIntroProgress(deepLinkActive: boolean): number | null {
  if (deepLinkActive || typeof window === 'undefined') return null;
  if (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return 1;
  }
  return 0;
}

export default function App() {
  const [deepLink] = useState<DeepLinkInit>(parseDeepLink);
  const [deepLinkActive, setDeepLinkActive] = useState(deepLink.active);

  useEffect(() => {
    if (!deepLink.active) return;
    const params = new URLSearchParams({
      word: deepLink.word,
      n: String(deepLink.harmonics),
    });
    const target = `?${params.toString()}`;
    if (window.location.search !== target) {
      window.history.replaceState(null, '', `${window.location.pathname}${target}`);
    }
  }, [deepLink]);
  const [introProgress, setIntroProgress] = useState<number | null>(() =>
    getInitialIntroProgress(deepLink.active),
  );
  const [state, rawDispatch] = useReducer(simReducer, undefined, () =>
    createInitialState(loadUnlockedEndings()),
  );
  const [activeTab, setActiveTab] = useState<TabId>('sim');
  const [soundOn, setSoundOn] = useState(false);
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [chatPaused, setChatPaused] = useState(false);
  const [streamingMsg, setStreamingMsg] = useState<{ id: string; durationMs: number } | null>(null);
  const [typingForCount, setTypingForCount] = useState<number | null>(null);
  const [scrollToProofsKey, setScrollToProofsKey] = useState(0);

  const audioRef = useRef<AudioSynth | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const urlTimerRef = useRef<number | null>(null);
  const titleFlashTimerRef = useRef<number | null>(null);
  const titleRef = useRef('');

  const projection = useMemo(() => projectSim(state), [state]);
  const currentMsg = projection.visibleMessages.at(-1);
  const nextMsg = projection.timeline[state.revealedCount];
  const isCurrentStreaming = Boolean(currentMsg && streamingMsg?.id === currentMsg.id);
  const isFirstOpening = state.revealedCount === 1 && state.choices.length === 0;
  const pacing = computeTurnPacing(currentMsg, nextMsg, speed, false, isFirstOpening);
  const showTypingBubble =
    typingForCount === state.revealedCount &&
    projection.isRevealing &&
    !chatPaused &&
    !isCurrentStreaming;
  const finishesEnding = Boolean(
    projection.ending && state.revealedCount + 1 >= projection.timeline.length,
  );
  const liveTitle = computeTabTitle(
    deepLinkActive ? 'studio' : projection.build.theme,
    deepLinkActive ? {} : projection.build.activeCue,
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.unlockedEndings));
    } catch {
      /* ignore */
    }
  }, [state.unlockedEndings]);
  useEffect(() => {
    registerDevToolsEasterEgg(computePathMatrix);
  }, []);
  useEffect(() => {
    setThemeFavicon(deepLinkActive ? 'studio' : projection.build.theme);
  }, [deepLinkActive, projection.build.theme]);
  useEffect(() => {
    titleRef.current = liveTitle;
    if (!document.hidden && titleFlashTimerRef.current === null) document.title = liveTitle;
  }, [liveTitle]);

  useEffect(() => {
    const onVis = () => {
      if (document.hidden) {
        if (titleFlashTimerRef.current !== null) {
          window.clearTimeout(titleFlashTimerRef.current);
          titleFlashTimerRef.current = null;
        }
        document.title = 'Gemini остался один с main…';
      } else {
        document.title = 'Фух, вернулся — отменяю push --force';
        if (titleFlashTimerRef.current !== null) window.clearTimeout(titleFlashTimerRef.current);
        titleFlashTimerRef.current = window.setTimeout(() => {
          titleFlashTimerRef.current = null;
          document.title = titleRef.current;
        }, 2500);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      if (titleFlashTimerRef.current !== null) window.clearTimeout(titleFlashTimerRef.current);
    };
  }, []);

  useEffect(
    () => () => {
      audioRef.current?.dispose();
      audioRef.current = null;
      if (urlTimerRef.current !== null) window.clearTimeout(urlTimerRef.current);
    },
    [],
  );

  const playRevealCue = useCallback(() => {
    if (finishesEnding && projection.ending)
      audioRef.current?.play('ending', 0.8, projection.ending.id);
    else if (nextMsg)
      audioRef.current?.play(
        'msg',
        0.45,
        nextMsg.tone === 'ban' || nextMsg.tone === 'error' ? nextMsg.tone : nextMsg.sender,
      );
  }, [finishesEnding, projection.ending, nextMsg]);

  const revealOneWithStream = useCallback(() => {
    const nextStreamMs = computeStreamDurationMs(nextMsg, speed);
    setStreamingMsg(
      nextMsg && nextStreamMs > 0 ? { id: nextMsg.id, durationMs: nextStreamMs } : null,
    );
    setTypingForCount(null);
    rawDispatch({ type: 'REVEAL_NEXT' });
    playRevealCue();
  }, [nextMsg, speed, playRevealCue]);

  const introActive = introProgress !== null;
  const introAnimating = introProgress !== null && introProgress < 1;

  useEffect(() => {
    if (!introAnimating) return;
    let rafId = 0;
    const startTs = performance.now();
    const tick = (ts: number) => {
      const p = Math.min(1, (ts - startTs) / INTRO_DURATION_MS);
      setIntroProgress(p);
      if (p < 1) rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId !== 0) cancelAnimationFrame(rafId);
    };
  }, [introAnimating]);

  useEffect(() => {
    if (!introActive) return;
    const onSkipKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIntroProgress(null);
        return;
      }
      if (e.key !== 'Enter') return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (
        tag === 'BUTTON' ||
        tag === 'A' ||
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT'
      )
        return;
      setIntroProgress(null);
    };
    window.addEventListener('keydown', onSkipKey);
    return () => window.removeEventListener('keydown', onSkipKey);
  }, [introActive]);

  useEffect(() => {
    if (
      activeTab !== 'sim' ||
      deepLinkActive ||
      introActive ||
      !projection.isRevealing ||
      chatPaused ||
      isCurrentStreaming
    )
      return;
    const typingStartMs = Math.max(0, pacing.holdMs - pacing.typingLeadMs);
    const typingId =
      pacing.typingLeadMs > 0
        ? window.setTimeout(() => setTypingForCount(state.revealedCount), typingStartMs)
        : null;
    const revealId = window.setTimeout(revealOneWithStream, pacing.holdMs);
    return () => {
      if (typingId !== null) window.clearTimeout(typingId);
      window.clearTimeout(revealId);
    };
  }, [
    state.runEpoch,
    state.revealedCount,
    projection.isRevealing,
    activeTab,
    deepLinkActive,
    introActive,
    chatPaused,
    isCurrentStreaming,
    pacing.holdMs,
    pacing.typingLeadMs,
    revealOneWithStream,
  ]);

  const dispatch = useCallback(
    (action: SimAction) => {
      if (action.type === 'CHOOSE') {
        audioRef.current?.play('choice', 0.7);
        setStreamingMsg(null);
        setTypingForCount(null);
        setChatPaused(false);
      } else if (
        action.type === 'REWIND' ||
        action.type === 'RESTART' ||
        action.type === 'JUMP_ENDING'
      ) {
        audioRef.current?.play('mutate', 0.6);
        setStreamingMsg(null);
        setTypingForCount(null);
        setChatPaused(false);
      } else if (action.type === 'REVEAL_NEXT') {
        playRevealCue();
      } else if (action.type === 'SKIP_REVEAL') {
        setStreamingMsg(null);
        setTypingForCount(null);
        setChatPaused(false);
        if (projection.ending) audioRef.current?.play('ending', 0.8, projection.ending.id);
      }
      rawDispatch(action);
    },
    [projection.ending, playRevealCue],
  );

  const handleNextStep = useCallback(() => {
    if (isCurrentStreaming) {
      setStreamingMsg(null);
      return;
    }
    if (projection.isRevealing) revealOneWithStream();
  }, [isCurrentStreaming, projection.isRevealing, revealOneWithStream]);

  const handleStreamComplete = useCallback((msgId: string) => {
    setStreamingMsg((prev) => (prev?.id === msgId ? null : prev));
  }, []);

  const handleChaos = useCallback((energy: number) => {
    audioRef.current?.play('chaos', Math.min(1, 0.5 + energy * 0.25));
    rawDispatch({ type: 'TRIGGER_CHAOS', nowMs: Date.now(), energy });
  }, []);

  const handleSandboxSync = useCallback((word: string, harmonics: number) => {
    if (urlTimerRef.current !== null) window.clearTimeout(urlTimerRef.current);
    urlTimerRef.current = window.setTimeout(() => {
      const params = new URLSearchParams({ word, n: String(harmonics) });
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}?${params.toString()}${window.location.hash}`,
      );
    }, 350);
  }, []);

  const clearDeepLinkUrl = useCallback(() => {
    if (urlTimerRef.current !== null) {
      window.clearTimeout(urlTimerRef.current);
      urlTimerRef.current = null;
    }
    setDeepLinkActive(false);
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.hash}`);
  }, []);

  const handleExitDeepLink = useCallback(() => {
    clearDeepLinkUrl();
    rawDispatch({ type: 'RESTART' });
  }, [clearDeepLinkUrl]);

  const handleOpenStudioFromIntro = useCallback(() => {
    setIntroProgress(null);
    setDeepLinkActive(true);
    const params = new URLSearchParams({ word: 'MOX', n: String(MAX_FOURIER_HARMONICS) });
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}?${params.toString()}${window.location.hash}`,
    );
  }, []);

  const handleOpenProofs = useCallback(() => {
    setActiveTab('workflow');
    setScrollToProofsKey((k) => k + 1);
  }, []);

  const toggleSound = () => {
    const synth = (audioRef.current ??= createAudioSynth());
    const next = synth.setEnabled(!soundOn);
    setSoundOn(next);
    if (next) synth.play('choice', 0.5);
  };

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const nextIdx =
      e.key === 'ArrowRight'
        ? (index + 1) % TABS.length
        : e.key === 'ArrowLeft'
          ? (index - 1 + TABS.length) % TABS.length
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? TABS.length - 1
              : -1;
    if (nextIdx === -1) return;
    e.preventDefault();
    const target = TABS[nextIdx];
    if (target) {
      setActiveTab(target.id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  const brandOverride = deepLinkActive ? undefined : projection.build.activeCue.brandOverride;
  const brandText = brandOverride || 'SWARM ROOM';
  const brandClass = `order-1 min-w-0 flex-1 truncate font-display text-sm font-bold tracking-[0.04em] sm:flex-initial sm:max-w-[200px] md:max-w-[280px] lg:max-w-[340px] xl:max-w-none sm:text-base ${brandOverride ? 'text-amber-200' : 'text-[var(--ink)]'}`;
  const showEnding = Boolean(projection.ending && !projection.isRevealing);
  const mobileCompactStage =
    !mobileExpanded &&
    !introActive &&
    !deepLinkActive &&
    (Boolean(projection.activeChoices) || showEnding);

  return (
    <div className="h-dvh flex flex-col overflow-hidden bg-[var(--bg)] text-[var(--ink)]">
      <header className="shrink-0 flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 border-b border-white/[0.06] bg-[var(--bg)] px-3 py-2 sm:h-[48px] sm:flex-nowrap sm:py-0 lg:px-5">
        {activeTab === 'sim' ? (
          <h1 title={brandText} className={brandClass}>
            {brandText}
            {!brandOverride && (
              <span className="hidden xl:inline font-sans text-xs font-normal tracking-normal text-[var(--ink-muted)]/75">
                {' '}
                · Иван Староселец
              </span>
            )}
          </h1>
        ) : (
          <span title={brandText} className={brandClass}>
            {brandText}
            {!brandOverride && (
              <span className="hidden xl:inline font-sans text-xs font-normal tracking-normal text-[var(--ink-muted)]/75">
                {' '}
                · Иван Староселец
              </span>
            )}
          </span>
        )}

        <div className="order-2 flex shrink-0 items-center gap-1.5 sm:order-3">
          <button
            type="button"
            title="Галерея концовок"
            aria-label={`Галерея концовок: открыто ${state.unlockedEndings.length} из 4`}
            aria-haspopup="dialog"
            aria-expanded={galleryOpen}
            onClick={() => setGalleryOpen((v) => !v)}
            className={`inline-flex h-8 items-center rounded-md px-2 font-mono text-xs tabular-nums transition-colors cursor-pointer ${
              galleryOpen
                ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                : 'text-[var(--ink-muted)] hover:bg-white/[0.06] hover:text-[var(--ink)]'
            }`}
          >
            {state.unlockedEndings.length}/4
          </button>
          <button
            type="button"
            aria-label="Звук"
            aria-pressed={soundOn}
            onClick={toggleSound}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors cursor-pointer ${soundOn ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]' : 'text-[var(--ink-muted)] hover:bg-white/[0.06] hover:text-[var(--ink)]'}`}
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path
                d={
                  soundOn
                    ? 'M2.5 6h2.75L8.75 3v10l-3.5-3H2.5V6ZM11.25 5.75a3.2 3.2 0 0 1 0 4.5M13.25 3.75a6 6 0 0 1 0 8.5'
                    : 'M2.5 6h2.75L8.75 3v10l-3.5-3H2.5V6ZM11 6l3.5 4M14.5 6 11 10'
                }
              />
            </svg>
          </button>
        </div>

        <div
          role="tablist"
          aria-label="Разделы приложения"
          className="order-3 grid w-full grid-cols-3 gap-1 sm:order-2 sm:flex sm:w-auto sm:items-center sm:gap-2"
        >
          {TABS.map((tab, idx) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`tab-${tab.id}`}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => {
                  if (introActive) setIntroProgress(null);
                  setActiveTab(tab.id);
                }}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={`whitespace-nowrap border-b-2 px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer sm:px-3 sm:py-2 ${selected ? 'border-[var(--accent)] text-[var(--ink)]' : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink)]'}`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      <EndingGalleryPopover
        open={galleryOpen}
        unlockedEndings={state.unlockedEndings}
        onClose={() => setGalleryOpen(false)}
        onJumpEnding={(endingId) => {
          if (deepLinkActive) clearDeepLinkUrl();
          if (introActive) setIntroProgress(null);
          setGalleryOpen(false);
          setActiveTab('sim');
          dispatch({ type: 'JUMP_ENDING', endingId });
        }}
        onRewindToBranch={() => {
          if (deepLinkActive) clearDeepLinkUrl();
          if (introActive) setIntroProgress(null);
          setGalleryOpen(false);
          setActiveTab('sim');
          dispatch({ type: 'REWIND', targetActIndex: 1 });
        }}
        onUnlockAll={() => dispatch({ type: 'UNLOCK_ALL_ENDINGS' })}
      />

      <main
        id="panel-sim"
        role="tabpanel"
        aria-labelledby="tab-sim"
        className={
          activeTab === 'sim'
            ? introActive
              ? 'flex-1 min-h-0 flex flex-col overflow-hidden'
              : `${mobileExpanded ? '' : 'sim-landscape-grid '}flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[minmax(340px,28%)_1fr] xl:grid-cols-[380px_1fr] lg:grid-rows-[minmax(0,1fr)] overflow-hidden`
            : 'hidden'
        }
      >
        <div
          className={`${mobileExpanded || introActive ? '' : 'sim-landscape-stage '}order-1 lg:order-2 lg:min-h-0 lg:flex lg:flex-col ${mobileExpanded || introActive ? 'flex-1 min-h-0 flex flex-col' : 'shrink-0'}`}
        >
          <LiveStagePanel
            build={projection.build}
            isActive={activeTab === 'sim'}
            onChaos={handleChaos}
            resetKey={state.runEpoch}
            mobileExpanded={mobileExpanded}
            mobileCompact={mobileCompactStage}
            onToggleMobileExpand={() => setMobileExpanded((v) => !v)}
            deepLinkActive={deepLinkActive}
            initialWord={deepLink.word}
            initialHarmonics={deepLink.harmonics}
            introProgress={introProgress}
            onSkipIntro={() => setIntroProgress(null)}
            onOpenStudioFromIntro={handleOpenStudioFromIntro}
            onExitDeepLink={handleExitDeepLink}
            onActivateCustomSandbox={() => setDeepLinkActive(true)}
            onPrepareReelAudio={(sec) =>
              (audioRef.current ??= createAudioSynth()).startReelAudio?.(sec) ?? null
            }
            onSandboxSync={handleSandboxSync}
            onOpenProofs={handleOpenProofs}
            onSandboxWord={(word) => rawDispatch({ type: 'SANDBOX_WORD_REACT', word })}
            onChaosSpam={(count) => rawDispatch({ type: 'CHAOS_SPAM', count })}
            onAudioCue={(cue) =>
              audioRef.current?.play(cue, cue === 'snap' ? 0.5 : cue === 'morph' ? 0.65 : 0.6)
            }
            onHarmonicScrub={(n, maxN) => audioRef.current?.playHarmonicScrub?.(n, maxN)}
          />
        </div>
        <div
          className={`${mobileExpanded || introActive ? '' : 'sim-landscape-chat '}order-2 lg:order-1 flex-1 min-h-0 flex-col border-t border-white/[0.06] lg:border-t-0 lg:border-r lg:border-white/[0.07] overflow-hidden ${mobileExpanded || introActive ? 'hidden' : 'flex'}`}
        >
          <SwarmChatPanel
            projection={projection}
            state={state}
            dispatch={dispatch}
            onOpenWorkflow={() => setActiveTab('workflow')}
            speed={speed}
            onToggleSpeed={() => setSpeed((s) => (s === 1 ? 2 : 1))}
            streamingMsg={streamingMsg}
            onStreamComplete={handleStreamComplete}
            showTypingBubble={showTypingBubble}
            chatPaused={chatPaused}
            onToggleChatPause={() => setChatPaused((p) => !p)}
            onNextStep={handleNextStep}
            deepLinkActive={deepLinkActive}
          />
        </div>
      </main>

      {activeTab !== 'sim' && <InfoTabView tab={activeTab} scrollToProofsKey={scrollToProofsKey} />}
    </div>
  );
}
