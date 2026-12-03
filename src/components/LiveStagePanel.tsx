import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MAX_FOURIER_HARMONICS } from '../core/fourierEngine';
import { normalizeLogoText } from '../core/glyphTargets';
import type { BuildVisualState, OrbitParams, StageCue } from '../core/types';
import { OrbitCanvas, type OrbitCanvasHandle } from './OrbitCanvas';
import { StageHeader } from './StageHeader';
import { resolveSandboxOrbit, StageSandboxBar } from './StageSandboxBar';

export interface LiveStagePanelProps {
  build: BuildVisualState;
  isActive: boolean;
  onChaos: (energy: number) => void;
  resetKey?: number;
  mobileExpanded?: boolean;
  onToggleMobileExpand?: () => void;
  deepLinkActive?: boolean;
  initialWord?: string;
  initialHarmonics?: number;
  introProgress?: number | null;
  onSkipIntro?: () => void;
  onExitDeepLink?: () => void;
  onSandboxSync?: (word: string, harmonics: number) => void;
  onSandboxWord?: (word: string) => void;
  onChaosSpam?: (count: number) => void;
  onAudioCue?: (cue: 'snap' | 'ripple' | 'morph') => void;
  onHarmonicScrub?: (n: number, maxN: number) => void;
  onOpenProofs?: () => void;
}

const EMPTY_CUE: StageCue = {};
const FAKE_HYPE_CHIPS = ['10x AI-НИНДЗЯ', '+420% ROI', 'Сингулярность 2.0'] as const;

const Svg = ({ d, size = 14 }: { d: string; size?: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);

function copyText(text: string): void {
  const fallback = () => {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
    } catch {
      /* ignore */
    }
    document.body.removeChild(ta);
  };
  if (navigator.clipboard?.writeText) void navigator.clipboard.writeText(text).catch(fallback);
  else fallback();
}

export function LiveStagePanel({
  build,
  isActive,
  onChaos,
  resetKey = 0,
  mobileExpanded: controlledExpanded,
  onToggleMobileExpand,
  deepLinkActive = false,
  initialWord = 'MOX',
  initialHarmonics = 144,
  introProgress = null,
  onSkipIntro,
  onExitDeepLink,
  onSandboxSync,
  onSandboxWord,
  onChaosSpam,
  onAudioCue,
  onHarmonicScrub,
  onOpenProofs,
}: LiveStagePanelProps) {
  const canvasRef = useRef<OrbitCanvasHandle | null>(null);
  const lastChaosMsRef = useRef(0);
  const chaosClicksRef = useRef<number[]>([]);
  const lastAutoBurstIdRef = useRef<string | null>(null);
  const timersRef = useRef<number[]>([]);
  const wordTimerRef = useRef<number | null>(null);
  const dftDebounceRef = useRef<number | null>(null);

  const [isPaused, setIsPaused] = useState(false);
  const [localExpanded, setLocalExpanded] = useState(false);
  const [harmonics, setHarmonics] = useState<number>(initialHarmonics);
  const [sandbox, setSandbox] = useState<{
    active: boolean;
    word: string;
    committedWord: string;
    key: number;
  }>(() => ({
    active: deepLinkActive,
    word: deepLinkActive ? initialWord : 'MOX',
    committedWord: deepLinkActive ? initialWord : 'MOX',
    key: resetKey,
  }));
  const [chaosPulse, setChaosPulse] = useState(false);
  const [spamWarn, setSpamWarn] = useState(false);
  const [wiggleX, setWiggleX] = useState<0 | 3 | -3>(0);

  const cue = deepLinkActive ? EMPTY_CUE : build.activeCue;
  const mobileExpanded = controlledExpanded ?? localExpanded;
  const toggleExpand = onToggleMobileExpand ?? (() => setLocalExpanded((v) => !v));
  const sandboxUnlocked = build.sandboxUnlocked || deepLinkActive;
  const sandboxLive =
    sandboxUnlocked && (deepLinkActive || (sandbox.active && sandbox.key === resetKey));
  const customWord = sandboxLive ? sandbox.word : 'MOX';
  const committedWord = sandboxLive ? sandbox.committedWord : 'MOX';
  const effectiveOrbit = useMemo<OrbitParams>(
    () => (sandboxLive ? resolveSandboxOrbit(committedWord, harmonics) : build.orbit),
    [sandboxLive, committedWord, harmonics, build.orbit],
  );

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  }, []);

  useEffect(
    () => () => {
      for (const id of timersRef.current) window.clearTimeout(id);
      if (wordTimerRef.current !== null) window.clearTimeout(wordTimerRef.current);
      if (dftDebounceRef.current !== null) window.clearTimeout(dftDebounceRef.current);
    },
    [],
  );

  useEffect(() => {
    lastAutoBurstIdRef.current = null;
    chaosClicksRef.current = [];
    if (wordTimerRef.current !== null) {
      window.clearTimeout(wordTimerRef.current);
      wordTimerRef.current = null;
    }
    if (dftDebounceRef.current !== null) {
      window.clearTimeout(dftDebounceRef.current);
      dftDebounceRef.current = null;
    }
  }, [resetKey]);

  useEffect(() => {
    if (
      !cue.autoChaosMsgId ||
      !cue.autoChaosImpulse ||
      lastAutoBurstIdRef.current === cue.autoChaosMsgId
    )
      return;
    lastAutoBurstIdRef.current = cue.autoChaosMsgId;
    canvasRef.current?.injectChaos(cue.autoChaosImpulse);
  }, [cue.autoChaosMsgId, cue.autoChaosImpulse]);

  const chaosDisabled = Boolean(cue.chaosBtnDisabled);
  const chaosLabel = spamWarn ? 'Хватит бить логотип' : cue.chaosBtnLabel || 'Удар хаоса';
  const chaosHijacked = !chaosDisabled && !spamWarn && !chaosLabel.startsWith('Удар хаоса');

  const handleChaosClick = useCallback(() => {
    if (chaosDisabled) return;
    const now = performance.now();
    if (now - lastChaosMsRef.current < 280) return;
    lastChaosMsRef.current = now;
    const energy = canvasRef.current?.injectChaos(1.0) ?? 1.0;
    onChaos(energy);
    const recent = [...chaosClicksRef.current.filter((t) => now - t <= 6000), now];
    chaosClicksRef.current = recent;
    if (recent.length === 4 || recent.length === 5 || recent.length === 8)
      onChaosSpam?.(recent.length);
    if (recent.length === 5) {
      setSpamWarn(true);
      setWiggleX(3);
      schedule(() => setWiggleX(-3), 65);
      schedule(() => setWiggleX(3), 130);
      schedule(() => setWiggleX(0), 195);
      schedule(() => setSpamWarn(false), 1800);
    }
    setChaosPulse(true);
    schedule(() => setChaosPulse(false), 320);
  }, [chaosDisabled, onChaos, onChaosSpam, schedule]);

  const handleWordChange = (raw: string) => {
    setSandbox((prev) => ({
      active: true,
      word: raw,
      committedWord: prev.key === resetKey || deepLinkActive ? prev.committedWord : 'MOX',
      key: resetKey,
    }));
    const norm = normalizeLogoText(raw);
    if (dftDebounceRef.current !== null) window.clearTimeout(dftDebounceRef.current);
    dftDebounceRef.current = window.setTimeout(() => {
      setSandbox((prev) => ({ ...prev, committedWord: norm }));
      onSandboxSync?.(norm, harmonics);
    }, 90);
    if (wordTimerRef.current !== null) window.clearTimeout(wordTimerRef.current);
    wordTimerRef.current = window.setTimeout(() => {
      onSandboxWord?.(norm);
      onAudioCue?.('snap');
    }, 550);
  };

  const handleResetWord = () => {
    setSandbox({ active: true, word: 'MOX', committedWord: 'MOX', key: resetKey });
    onSandboxSync?.('MOX', harmonics);
    if (wordTimerRef.current !== null) {
      window.clearTimeout(wordTimerRef.current);
      wordTimerRef.current = null;
    }
    if (dftDebounceRef.current !== null) {
      window.clearTimeout(dftDebounceRef.current);
      dftDebounceRef.current = null;
    }
    onAudioCue?.('snap');
  };

  const handleHarmonicsChange = (next: number) => {
    setHarmonics(next);
    setSandbox((prev) => ({
      active: true,
      word: prev.key === resetKey || deepLinkActive ? prev.word : 'MOX',
      committedWord: prev.key === resetKey || deepLinkActive ? prev.committedWord : 'MOX',
      key: resetKey,
    }));
    // Live real-time Fourier refinement without wiping the canvas!
    onHarmonicScrub?.(next, MAX_FOURIER_HARMONICS);
    if (sandboxUnlocked) onSandboxSync?.(normalizeLogoText(customWord), next);
  };

  const sandboxProps = {
    customWord,
    harmonics,
    onWordChange: handleWordChange,
    onResetWord: handleResetWord,
    onHarmonicsChange: handleHarmonicsChange,
    onResetCamera: () => canvasRef.current?.resetCamera(),
    onCopyLink: () =>
      copyText(
        `${window.location.origin}${window.location.pathname}?word=${encodeURIComponent(normalizeLogoText(customWord))}&n=${harmonics}`,
      ),
    onExportPng: (transparent: boolean) => canvasRef.current?.exportPng(transparent),
    onExportSvg: () => canvasRef.current?.exportSvg(),
  };

  const isSlop = build.theme === 'slop' && !deepLinkActive;
  const introActive = introProgress !== null;
  const btn =
    'inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs font-medium text-[var(--ink)] transition-colors hover:bg-white/[0.09] cursor-pointer';
  const chaosStyle = chaosDisabled
    ? 'line-through opacity-50 cursor-not-allowed hover:bg-white/[0.04]'
    : spamWarn
      ? 'border-rose-400/75 bg-rose-950/55 text-rose-100'
      : chaosHijacked
        ? 'border-amber-300/65 bg-amber-950/45 text-amber-100 hover:bg-amber-950/65'
        : chaosPulse
          ? 'border-amber-400/70 bg-amber-500/20'
          : '';

  return (
    <section
      data-build-theme={deepLinkActive ? 'studio' : build.theme}
      aria-label="Сцена симуляции билда"
      className={`relative flex shrink-0 flex-col overflow-hidden lg:block lg:h-full lg:flex-1 lg:min-h-0 ${
        isSlop
          ? 'slop-frame'
          : build.theme === 'collapsed' && !deepLinkActive
            ? 'bg-[radial-gradient(circle_at_50%_45%,rgba(190,24,93,0.14),var(--bg)_68%)]'
            : 'bg-[var(--bg)]'
      } ${mobileExpanded ? 'h-full flex-1' : ''}`}
    >
      <StageHeader
        build={build}
        cue={cue}
        deepLinkActive={deepLinkActive}
        customWord={customWord}
        mobileExpanded={mobileExpanded}
        introActive={introActive}
      />

      <div
        className={`relative overflow-hidden lg:absolute lg:inset-0 lg:h-auto ${mobileExpanded ? 'flex-1 min-h-[220px]' : 'h-[264px] shrink-0'}`}
      >
        <OrbitCanvas
          ref={canvasRef}
          params={effectiveOrbit}
          isActive={isActive}
          isPaused={isPaused}
          harmonicsOverride={sandboxLive ? harmonics : null}
          bloatFps={deepLinkActive ? 0 : (cue.bloatFps ?? 0)}
          introProgress={introProgress}
          onRipple={() => onAudioCue?.('ripple')}
          onMorph={() => onAudioCue?.('morph')}
        />
        <button
          type="button"
          onClick={toggleExpand}
          aria-label={mobileExpanded ? 'Свернуть сцену' : 'Развернуть сцену'}
          className="absolute top-2.5 right-2.5 z-10 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-[var(--bg)]/75 text-[var(--ink)] backdrop-blur-md transition-colors hover:bg-white/[0.1] cursor-pointer lg:hidden"
        >
          <Svg
            d={
              mobileExpanded
                ? 'M13.5 6.25H9.75V2.5M2.5 9.75h3.75v3.75M9.75 6.25 13.5 2.5M6.25 9.75 2.5 13.5'
                : 'M9.75 2.5h3.75v3.75M6.25 13.5H2.5V9.75M13.5 2.5 9.25 6.75M2.5 13.5l4.25-4.25'
            }
          />
        </button>

        {cue.stampText && !deepLinkActive && !introActive && (
          <div className="pointer-events-none absolute top-2.5 left-2.5 z-10 max-w-[78%] truncate rotate-[-2deg] rounded border border-amber-400/55 bg-[var(--bg)]/85 px-2.5 py-0.5 font-mono text-[10px] font-medium tracking-wide text-amber-200 backdrop-blur-sm lg:top-16 lg:right-6 lg:left-auto lg:text-[11px]">
            {cue.stampText}
          </div>
        )}

        {introActive && (
          <div className="pointer-events-none absolute inset-x-0 bottom-8 z-20 flex flex-col items-center gap-2 text-center">
            <div className="font-mono text-xs tracking-[0.18em] text-[var(--accent)] tabular-nums uppercase">
              3D FOURIER ASTROLABE · N={Math.round(1 + 143 * Math.pow(introProgress, 2.2))}
            </div>
            {onSkipIntro && (
              <button
                type="button"
                onClick={onSkipIntro}
                className="pointer-events-auto rounded-full border border-[var(--accent-border)] bg-[var(--bg)]/85 px-4 py-1.5 text-xs font-medium text-[var(--ink)] shadow-[0_6px_24px_rgba(0,0,0,0.45)] backdrop-blur-md transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-ink)] cursor-pointer"
              >
                Открыть переговорку роя
              </button>
            )}
          </div>
        )}
      </div>

      {!introActive && (
        <div className="relative z-10 flex shrink-0 flex-col gap-1.5 border-t border-white/[0.06] bg-[var(--bg)]/95 px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:pointer-events-none lg:absolute lg:inset-x-0 lg:bottom-0 lg:items-center lg:border-t-0 lg:bg-transparent lg:px-5 lg:pb-4">
          {!deepLinkActive && build.proofsMode === 'fake_hype' && (
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5">
              {FAKE_HYPE_CHIPS.map((c) => (
                <span
                  key={c}
                  className="rounded-full border border-fuchsia-400/70 bg-fuchsia-950/65 px-2.5 py-0.5 font-mono text-[11px] font-medium text-fuchsia-200"
                >
                  {c}
                </span>
              ))}
            </div>
          )}
          {!deepLinkActive && build.proofsMode === 'broken_404' && (
            <div className="pointer-events-auto inline-flex max-w-full items-center gap-2 rounded-lg border border-rose-500/50 bg-rose-950/60 px-2.5 py-1 font-mono text-[11px] text-rose-200 lg:text-xs">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-rose-400" aria-hidden="true" />
              <span className="truncate">404 · RANT.MD · 0 файлов закоммичено</span>
            </div>
          )}

          {/* Single unified floating glass dock on desktop; compact bar on mobile */}
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 lg:inline-flex lg:justify-center lg:rounded-xl lg:border lg:border-white/10 lg:bg-[var(--bg)]/72 lg:px-2.5 lg:py-1.5 lg:shadow-[0_10px_32px_rgba(0,0,0,0.45)] lg:backdrop-blur-md">
            <button
              type="button"
              disabled={chaosDisabled}
              title={chaosDisabled ? 'Отключено политикой бережности' : undefined}
              onClick={handleChaosClick}
              style={wiggleX ? { transform: `translateX(${wiggleX}px)` } : undefined}
              className={`${btn} min-h-[34px] transition-transform ${chaosStyle}`}
            >
              <Svg d="M9.5 1.75 3.5 9h4.25L6.5 14.25 12.5 7H8.25L9.5 1.75Z" />
              <span>{chaosLabel}</span>
            </button>
            <button
              type="button"
              aria-label={isPaused ? 'Возобновить 3D-сцену' : 'Поставить 3D-сцену на паузу'}
              title={isPaused ? 'Возобновить 3D-сцену' : 'Пауза 3D-сцены'}
              onClick={() => setIsPaused((p) => !p)}
              className={`${btn} min-h-[34px] w-[34px] px-0`}
            >
              <Svg
                d={isPaused ? 'M4.75 3.25 12.5 8l-7.75 4.75V3.25Z' : 'M5.5 3.25v9.5M10.5 3.25v9.5'}
              />
            </button>
            {build.proofsMode === 'verified' && !deepLinkActive && onOpenProofs && (
              <button
                type="button"
                onClick={onOpenProofs}
                className="inline-flex min-h-[34px] items-center rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-medium text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-soft-hover)] cursor-pointer"
              >
                4 пруфа ↗
              </button>
            )}
            {deepLinkActive && onExitDeepLink && (
              <button
                type="button"
                onClick={onExitDeepLink}
                className="inline-flex min-h-[34px] items-center rounded-lg border border-[var(--accent)] bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-medium text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-soft-hover)] cursor-pointer"
              >
                Пройти историю роя
              </button>
            )}
            {sandboxUnlocked && <StageSandboxBar {...sandboxProps} />}
          </div>
        </div>
      )}
    </section>
  );
}
