import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { normalizeLogoText } from '../core/glyphTargets';
import type { BuildVisualState, LayerStatus, OrbitParams, StageCue } from '../core/types';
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
  onExitDeepLink?: () => void;
  onSandboxSync?: (word: string, harmonics: number) => void;
  onSandboxWord?: (word: string) => void;
  onChaosSpam?: (count: number) => void;
  onAudioCue?: (cue: 'snap' | 'ripple') => void;
  onOpenProofs?: () => void;
}

const EMPTY_CUE: StageCue = {};
const FAKE_HYPE_CHIPS = ['10x AI-НИНДЗЯ', '+420% ROI', 'Сингулярность 2.0'] as const;
const LAYER_DOT: Record<LayerStatus, string> = {
  pending: 'bg-slate-500/50',
  ok: 'bg-emerald-400',
  slop: 'bg-fuchsia-400',
  sabotage: 'bg-amber-400',
  chaos: 'bg-rose-400',
};
const NOTE_IDLE: Record<LayerStatus, string> = {
  pending: 'border-[var(--border)] bg-[var(--surface)]/90',
  ok: 'border-[var(--border)] bg-[var(--surface)]/90',
  slop: 'border-fuchsia-400/40 bg-[var(--surface)]/90',
  sabotage: 'border-amber-400/45 bg-[var(--surface)]/90',
  chaos: 'border-rose-400/45 bg-[var(--surface)]/90',
};
const NOTE_FLASH: Record<LayerStatus, string> = {
  pending: 'border-[var(--accent)] bg-[var(--surface-2)] ring-1 ring-[var(--accent-border)]',
  ok: 'border-[var(--accent)] bg-[var(--surface-2)] ring-1 ring-[var(--accent-border)]',
  slop: 'border-fuchsia-400 bg-[var(--surface-2)] ring-1 ring-fuchsia-400/40',
  sabotage: 'border-amber-400 bg-[var(--surface-2)] ring-1 ring-amber-400/40',
  chaos: 'border-rose-400 bg-[var(--surface-2)] ring-1 ring-rose-400/40',
};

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
  initialHarmonics = 36,
  onExitDeepLink,
  onSandboxSync,
  onSandboxWord,
  onChaosSpam,
  onAudioCue,
  onOpenProofs,
}: LiveStagePanelProps) {
  const canvasRef = useRef<OrbitCanvasHandle | null>(null);
  const lastChaosMsRef = useRef(0);
  const chaosClicksRef = useRef<number[]>([]);
  const lastAutoBurstIdRef = useRef<string | null>(null);
  const timersRef = useRef<number[]>([]);
  const prevNoteRef = useRef(build.patchNote);
  const wordTimerRef = useRef<number | null>(null);

  const [isPaused, setIsPaused] = useState(false);
  const [localExpanded, setLocalExpanded] = useState(false);
  const [harmonics, setHarmonics] = useState<number>(initialHarmonics);
  const [sandbox, setSandbox] = useState<{ active: boolean; word: string; key: number }>(() => ({
    active: deepLinkActive,
    word: deepLinkActive ? initialWord : 'MOX',
    key: resetKey,
  }));
  const [chaosPulse, setChaosPulse] = useState(false);
  const [spamWarn, setSpamWarn] = useState(false);
  const [wiggleX, setWiggleX] = useState<0 | 3 | -3>(0);
  const [noteFlash, setNoteFlash] = useState(false);

  const cue = deepLinkActive ? EMPTY_CUE : build.activeCue;
  const mobileExpanded = controlledExpanded ?? localExpanded;
  const toggleExpand = onToggleMobileExpand ?? (() => setLocalExpanded((v) => !v));
  const sandboxUnlocked = build.sandboxUnlocked || deepLinkActive;
  const sandboxLive =
    sandboxUnlocked && (deepLinkActive || (sandbox.active && sandbox.key === resetKey));
  const customWord = sandboxLive ? sandbox.word : 'MOX';
  const effectiveOrbit = useMemo<OrbitParams>(
    () => (sandboxLive ? resolveSandboxOrbit(customWord, harmonics) : build.orbit),
    [sandboxLive, customWord, harmonics, build.orbit],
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

  useEffect(() => {
    if (prevNoteRef.current === build.patchNote) return;
    prevNoteRef.current = build.patchNote;
    const onId = window.setTimeout(() => setNoteFlash(true), 0);
    const offId = window.setTimeout(() => setNoteFlash(false), 600);
    return () => {
      window.clearTimeout(onId);
      window.clearTimeout(offId);
    };
  }, [build.patchNote]);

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
    setSandbox({ active: true, word: raw, key: resetKey });
    const norm = normalizeLogoText(raw);
    onSandboxSync?.(norm, harmonics);
    if (wordTimerRef.current !== null) window.clearTimeout(wordTimerRef.current);
    wordTimerRef.current = window.setTimeout(() => {
      onSandboxWord?.(norm);
      onAudioCue?.('snap');
    }, 550);
  };

  const handleResetWord = () => {
    setSandbox({ active: true, word: 'MOX', key: resetKey });
    onSandboxSync?.('MOX', harmonics);
    if (wordTimerRef.current !== null) {
      window.clearTimeout(wordTimerRef.current);
      wordTimerRef.current = null;
    }
    onAudioCue?.('snap');
  };

  const handleHarmonicsChange = (next: number) => {
    setHarmonics(next);
    setSandbox((prev) => ({
      active: true,
      word: prev.key === resetKey || deepLinkActive ? prev.word : 'MOX',
      key: resetKey,
    }));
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
  const latestStatus: LayerStatus =
    build.actProgress > 0 ? (build.layers[build.actProgress - 1]?.status ?? 'pending') : 'pending';
  const noteTone = noteFlash ? NOTE_FLASH[latestStatus] : NOTE_IDLE[latestStatus];
  const btn =
    'inline-flex items-center justify-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)]/92 px-2.5 py-1.5 text-xs font-medium text-[var(--ink)] transition-colors hover:bg-[var(--surface-2)] cursor-pointer';
  const chaosStyle = chaosDisabled
    ? 'line-through opacity-50 cursor-not-allowed hover:bg-[var(--surface)]/92'
    : spamWarn
      ? 'border-rose-400/75 bg-rose-950/45 text-rose-100'
      : chaosHijacked
        ? 'border-amber-300/65 bg-amber-950/35 text-amber-100 hover:bg-amber-950/55'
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
            : 'bg-[radial-gradient(circle_at_50%_45%,rgba(128,227,215,0.07),var(--bg)_68%)]'
      } ${mobileExpanded ? 'h-full flex-1' : ''}`}
    >
      <StageHeader
        build={build}
        cue={cue}
        deepLinkActive={deepLinkActive}
        customWord={customWord}
        mobileExpanded={mobileExpanded}
      />

      <div
        className={`relative overflow-hidden lg:absolute lg:inset-0 lg:h-auto ${mobileExpanded ? 'flex-1 min-h-[160px]' : 'h-[156px] shrink-0'}`}
      >
        <OrbitCanvas
          ref={canvasRef}
          params={effectiveOrbit}
          isActive={isActive}
          isPaused={isPaused}
          harmonicsOverride={sandboxLive ? harmonics : null}
          onRipple={() => onAudioCue?.('ripple')}
        />
        {cue.stampText && !deepLinkActive && (
          <div className="pointer-events-none absolute top-2 right-2 z-10 max-w-[90%] truncate rotate-[-3deg] rounded border border-amber-400/55 bg-[var(--bg)]/80 px-2 py-0.5 font-mono text-[10px] font-medium tracking-wide text-amber-200 backdrop-blur-[1px] lg:top-20 lg:right-5 lg:text-[11px]">
            {cue.stampText}
          </div>
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 hidden h-24 bg-gradient-to-b from-[var(--bg)]/85 via-[var(--bg)]/45 to-transparent lg:block"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 hidden h-36 bg-gradient-to-t from-[var(--bg)]/92 via-[var(--bg)]/55 to-transparent lg:block"
        />
      </div>

      <div className="relative z-10 flex shrink-0 flex-col gap-1.5 border-t border-[var(--border)] bg-[var(--surface)]/95 px-3 py-2 lg:pointer-events-none lg:absolute lg:inset-x-0 lg:bottom-0 lg:gap-2 lg:border-t-0 lg:bg-transparent lg:p-5">
        <div className="flex min-w-0 items-center gap-2 lg:flex-wrap lg:gap-x-3 lg:gap-y-1">
          <div
            aria-label="Слои сборки"
            className="shrink-0 inline-flex items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--bg)]/90 px-2 py-1 text-[11px]"
          >
            <div className="flex items-center gap-1.5 lg:hidden">
              {build.layers.map((l) => (
                <span
                  key={l.id}
                  title={`${l.label}: ${l.status}`}
                  className={`inline-block h-2 w-2 rounded-full ${LAYER_DOT[l.status]}`}
                />
              ))}
              <span className="ml-0.5 font-mono text-[var(--ink)] tabular-nums">
                {build.actProgress}/5
              </span>
            </div>
            <div className="hidden items-center gap-2.5 lg:flex">
              {build.layers.map((l) => (
                <span
                  key={l.id}
                  className={`inline-flex items-center gap-1.5 ${l.status === 'pending' ? 'text-[var(--ink-muted)]' : 'text-[var(--ink)]'}`}
                >
                  <span
                    className={`inline-block h-2 w-2 rounded-full ${LAYER_DOT[l.status]}`}
                    aria-hidden="true"
                  />
                  <span>{l.label}</span>
                </span>
              ))}
            </div>
          </div>
          <div
            className={`min-w-0 flex-1 truncate rounded-md border px-2 py-1 text-[11px] text-[var(--ink)] transition-all duration-300 lg:flex-none lg:px-2.5 lg:text-xs ${noteTone}`}
          >
            {build.patchNote}
          </div>
        </div>

        {!deepLinkActive && build.proofsMode === 'fake_hype' && (
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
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
          <div className="pointer-events-auto inline-flex max-w-full items-center gap-2 rounded-md border border-rose-500/50 bg-rose-950/50 px-2.5 py-1 font-mono text-[11px] text-rose-200 lg:text-xs">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-rose-400" aria-hidden="true" />
            <span className="truncate">404 · RANT.MD · 0 файлов закоммичено</span>
          </div>
        )}

        <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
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
              onClick={() => setIsPaused((p) => !p)}
              className={`${btn} min-h-[34px]`}
            >
              <Svg
                d={isPaused ? 'M4.75 3.25 12.5 8l-7.75 4.75V3.25Z' : 'M5.5 3.25v9.5M10.5 3.25v9.5'}
              />
              <span>{isPaused ? 'Старт' : 'Пауза'}</span>
            </button>
            {build.proofsMode === 'verified' && !deepLinkActive && onOpenProofs && (
              <button
                type="button"
                onClick={onOpenProofs}
                className="inline-flex min-h-[34px] items-center rounded-md border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-medium text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-soft-hover)] cursor-pointer"
              >
                4 пруфа ↗
              </button>
            )}
            {deepLinkActive && onExitDeepLink && (
              <button
                type="button"
                onClick={onExitDeepLink}
                className="inline-flex min-h-[34px] items-center rounded-md border border-[var(--accent)] bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-medium text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-soft-hover)] cursor-pointer"
              >
                Пройти историю роя
              </button>
            )}
            {sandboxUnlocked && <StageSandboxBar {...sandboxProps} className="hidden lg:flex" />}
          </div>
          <div className="flex items-center gap-1.5 lg:hidden">
            <button
              type="button"
              onClick={toggleExpand}
              aria-label={mobileExpanded ? 'Свернуть сцену' : 'Развернуть сцену'}
              className={`${btn} min-h-[34px] px-2`}
            >
              <Svg
                d={
                  mobileExpanded
                    ? 'M13.5 6.25H9.75V2.5M2.5 9.75h3.75v3.75M9.75 6.25 13.5 2.5M6.25 9.75 2.5 13.5'
                    : 'M9.75 2.5h3.75v3.75M6.25 13.5H2.5V9.75M13.5 2.5 9.25 6.75M2.5 13.5l4.25-4.25'
                }
              />
            </button>
          </div>
        </div>

        {sandboxUnlocked && (
          <StageSandboxBar {...sandboxProps} className="pointer-events-auto flex lg:hidden" />
        )}
      </div>
    </section>
  );
}
