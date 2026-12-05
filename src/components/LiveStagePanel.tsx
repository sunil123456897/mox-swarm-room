import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { MAX_FOURIER_HARMONICS } from '../core/fourierEngine';
import {
  normalizeLogoText,
  registerCustomShape,
  type CustomShapeHandle,
} from '../core/glyphTargets';
import type { BuildVisualState, OrbitParams, ReelAudioSession, StageCue } from '../core/types';
import { parseSvgToPolylines } from '../lib/svgImport';
import { OrbitCanvas, type OrbitCanvasHandle } from './OrbitCanvas';
import { StageHeader } from './StageHeader';
import { resolveSandboxOrbit, StageSandboxBar } from './StageSandboxBar';

export interface LiveStagePanelProps {
  build: BuildVisualState;
  isActive: boolean;
  onChaos: (energy: number) => void;
  resetKey?: number;
  mobileExpanded?: boolean;
  mobileCompact?: boolean;
  onToggleMobileExpand?: () => void;
  deepLinkActive?: boolean;
  initialWord?: string;
  initialHarmonics?: number;
  introProgress?: number | null;
  onSkipIntro?: () => void;
  onOpenStudioFromIntro?: () => void;
  onExitDeepLink?: () => void;
  onActivateCustomSandbox?: () => void;
  onPrepareReelAudio?: (durationSec: number) => ReelAudioSession | null;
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
  mobileCompact = false,
  onToggleMobileExpand,
  deepLinkActive = false,
  initialWord = 'MOX',
  initialHarmonics = MAX_FOURIER_HARMONICS,
  introProgress = null,
  onSkipIntro,
  onOpenStudioFromIntro,
  onExitDeepLink,
  onActivateCustomSandbox,
  onPrepareReelAudio,
  onSandboxSync,
  onSandboxWord,
  onChaosSpam,
  onAudioCue,
  onHarmonicScrub,
  onOpenProofs,
}: LiveStagePanelProps) {
  const canvasRef = useRef<OrbitCanvasHandle | null>(null);
  const svgInputRef = useRef<HTMLInputElement | null>(null);
  const dragDepthRef = useRef(0);
  const lastChaosMsRef = useRef(0);
  const chaosClicksRef = useRef<number[]>([]);
  const lastAutoBurstIdRef = useRef<string | null>(null);
  const timersRef = useRef<number[]>([]);
  const wordTimerRef = useRef<number | null>(null);
  const dftDebounceRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [isPaused, setIsPaused] = useState(false);
  const [localExpanded, setLocalExpanded] = useState(false);
  const [harmonics, setHarmonics] = useState<number>(initialHarmonics);
  const [sandbox, setSandbox] = useState<{
    active: boolean;
    word: string;
    committedWord: string;
    customShape: CustomShapeHandle | null;
    key: number;
  }>(() => ({
    active: deepLinkActive,
    word: deepLinkActive ? initialWord : 'MOX',
    committedWord: deepLinkActive ? initialWord : 'MOX',
    customShape: null,
    key: resetKey,
  }));
  const [sketchMode, setSketchMode] = useState(false);
  const [sketchTool, setSketchTool] = useState<'draw' | 'orbit'>('draw');
  const [sketchStrokeCount, setSketchStrokeCount] = useState(0);
  const [reelSecondsLeft, setReelSecondsLeft] = useState<number | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [hasDragged3D, setHasDragged3D] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [chaosPulse, setChaosPulse] = useState(false);
  const [spamWarn, setSpamWarn] = useState(false);
  const [wiggleX, setWiggleX] = useState<0 | 3 | -3>(0);

  const cue = deepLinkActive ? EMPTY_CUE : build.activeCue;
  const mobileExpanded = controlledExpanded ?? localExpanded;
  const toggleExpand = useCallback(() => {
    if (onToggleMobileExpand) onToggleMobileExpand();
    else setLocalExpanded((v) => !v);
  }, [onToggleMobileExpand]);
  const sandboxUnlocked = build.sandboxUnlocked || deepLinkActive;
  const sandboxLive =
    sandboxUnlocked && (deepLinkActive || (sandbox.active && sandbox.key === resetKey));
  const customWord = sandboxLive ? sandbox.word : 'MOX';
  const activeCustomShape = sandboxLive ? sandbox.customShape : null;
  const activeShapeKey = activeCustomShape
    ? activeCustomShape.key
    : sandboxLive
      ? sandbox.committedWord
      : 'MOX';
  const stageLabel = sketchMode
    ? '3D SKETCH'
    : activeCustomShape
      ? activeCustomShape.label
      : normalizeLogoText(customWord);
  const effectiveOrbit = useMemo<OrbitParams>(
    () => (sandboxLive ? resolveSandboxOrbit(activeShapeKey, harmonics) : build.orbit),
    [sandboxLive, activeShapeKey, harmonics, build.orbit],
  );

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToastMsg(null);
    }, 3500);
  }, []);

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
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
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

  const applyImportedSvg = useCallback(
    (rawSvg: string, fallbackLabel?: string) => {
      const parsed = parseSvgToPolylines(rawSvg);
      if (!parsed.ok) {
        showToast(parsed.reason);
        return;
      }
      const label =
        parsed.label !== 'SVG' ? parsed.label : (fallbackLabel?.replace(/\.svg$/i, '') ?? 'SVG');
      const handle = registerCustomShape({
        label,
        kind: '2d',
        polylines: parsed.polylines,
      });
      if (!handle) {
        showToast('Контур слишком мелкий — попробуй другой SVG');
        return;
      }
      if (!sandboxUnlocked) onActivateCustomSandbox?.();
      setSketchMode(false);
      setSandbox({
        active: true,
        word: handle.label,
        committedWord: handle.label,
        customShape: handle,
        key: resetKey,
      });
      onAudioCue?.('morph');
    },
    [onActivateCustomSandbox, onAudioCue, resetKey, sandboxUnlocked, showToast],
  );

  const importSvgFile = useCallback(
    (file: File) => {
      if (file.size > 524_288) {
        showToast('SVG больше 512 КБ — упрости логотип перед импортом');
        return;
      }
      void file
        .text()
        .then((txt) => applyImportedSvg(txt, file.name))
        .catch(() => showToast('Не удалось прочитать SVG-файл'));
    },
    [applyImportedSvg, showToast],
  );

  // Global Figma Ctrl+V SVG import (never intercepts normal text paste inside inputs)
  useEffect(() => {
    if (!isActive || introProgress !== null) return;
    const onPaste = (e: ClipboardEvent) => {
      const cd = e.clipboardData;
      if (!cd) return;
      const svgFile = Array.from(cd.files).find(
        (f) => f.type.includes('svg') || f.name.toLowerCase().endsWith('.svg'),
      );
      if (svgFile) {
        e.preventDefault();
        importSvgFile(svgFile);
        return;
      }
      const text = cd.getData('text/plain') || cd.getData('image/svg+xml') || '';
      if (/<svg[\s>]/i.test(text)) {
        e.preventDefault();
        applyImportedSvg(text);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [applyImportedSvg, importSvgFile, introProgress, isActive]);

  const handleCommitSketch = useCallback(() => {
    const handle = canvasRef.current?.commitSketch() ?? null;
    if (!handle) {
      showToast('Нарисуй хотя бы один штрих на холсте');
      return;
    }
    setSketchMode(false);
    setSketchTool('draw');
    setSandbox({
      active: true,
      word: handle.label,
      committedWord: handle.label,
      customShape: handle,
      key: resetKey,
    });
    onAudioCue?.('morph');
  }, [onAudioCue, resetKey, showToast]);

  // Keyboard shortcuts while 3D sketch mode is active
  useEffect(() => {
    if (!sketchMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setSketchMode(false);
      } else if (e.key === 'Enter' && sketchStrokeCount > 0) {
        e.preventDefault();
        handleCommitSketch();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        canvasRef.current?.undoSketch();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleCommitSketch, sketchMode, sketchStrokeCount]);

  // Global Space shortcut to toggle 3D scene pause (skips interactive inputs & buttons)
  useEffect(() => {
    if (!isActive || introProgress !== null || sketchMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        tag === 'BUTTON' ||
        tag === 'A' ||
        target?.isContentEditable
      ) {
        return;
      }
      e.preventDefault();
      setIsPaused((p) => !p);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [introProgress, isActive, sketchMode]);

  useEffect(() => {
    if (!isActive || !mobileExpanded || sketchMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      toggleExpand();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isActive, mobileExpanded, sketchMode, toggleExpand]);

  const handleWordChange = (raw: string) => {
    setSandbox((prev) => ({
      active: true,
      word: raw,
      committedWord: prev.key === resetKey || deepLinkActive ? prev.committedWord : 'MOX',
      customShape: null,
      key: resetKey,
    }));
    const norm = normalizeLogoText(raw);
    if (dftDebounceRef.current !== null) window.clearTimeout(dftDebounceRef.current);
    dftDebounceRef.current = window.setTimeout(() => {
      setSandbox((prev) => ({ ...prev, committedWord: norm, customShape: null }));
      onSandboxSync?.(norm, harmonics);
    }, 90);
    if (wordTimerRef.current !== null) window.clearTimeout(wordTimerRef.current);
    wordTimerRef.current = window.setTimeout(() => {
      onSandboxWord?.(norm);
      onAudioCue?.('snap');
    }, 550);
  };

  const handleResetWord = () => {
    setSandbox({
      active: true,
      word: 'MOX',
      committedWord: 'MOX',
      customShape: null,
      key: resetKey,
    });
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
      customShape: prev.key === resetKey || deepLinkActive ? prev.customShape : null,
      key: resetKey,
    }));
    // Live real-time Fourier refinement without wiping the canvas!
    onHarmonicScrub?.(next, MAX_FOURIER_HARMONICS);
    if (sandboxUnlocked && !activeCustomShape) onSandboxSync?.(normalizeLogoText(customWord), next);
  };

  const handleStartReel = () => {
    const audio = onPrepareReelAudio?.(6) ?? null;
    const ok = canvasRef.current?.startReel(audio, stageLabel) ?? false;
    if (!ok) {
      audio?.stop();
      showToast('Запись видео не поддерживается в этом браузере');
    }
  };

  const sandboxProps = {
    customWord,
    customShapeLabel: activeCustomShape?.label ?? null,
    harmonics,
    isPaused,
    sketchMode,
    sketchTool,
    sketchStrokeCount,
    reelSecondsLeft,
    onWordChange: handleWordChange,
    onResetWord: handleResetWord,
    onHarmonicsChange: handleHarmonicsChange,
    onTogglePause: () => setIsPaused((p) => !p),
    onCopyLink: () => {
      copyText(
        `${window.location.origin}${window.location.pathname}?word=${encodeURIComponent(normalizeLogoText(customWord))}&n=${harmonics}`,
      );
      showToast('Ссылка скопирована в буфер');
    },
    onExportPng: (transparent: boolean) => canvasRef.current?.exportPng(transparent),
    onExportSvg: () => canvasRef.current?.exportSvg(),
    onStartReel: handleStartReel,
    onCancelReel: () => canvasRef.current?.cancelReel(),
    onEnterSketch: () => {
      setSketchTool('draw');
      setSketchMode(true);
    },
    onToggleSketchTool: () => setSketchTool((t) => (t === 'draw' ? 'orbit' : 'draw')),
    onUndoSketch: () => canvasRef.current?.undoSketch(),
    onCancelSketch: () => setSketchMode(false),
    onCommitSketch: handleCommitSketch,
    onTriggerSvgUpload: () => svgInputRef.current?.click(),
  };

  const handleDragEnter = (e: DragEvent<HTMLElement>) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    dragDepthRef.current += 1;
    setDragActive(true);
  };

  const handleDragOver = (e: DragEvent<HTMLElement>) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleDragLeave = (e: DragEvent<HTMLElement>) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setDragActive(false);
  };

  const handleDrop = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    dragDepthRef.current = 0;
    setDragActive(false);
    const file = Array.from(e.dataTransfer.files).find(
      (f) => f.type.includes('svg') || f.name.toLowerCase().endsWith('.svg'),
    );
    if (!file) {
      showToast('Перетащи векторный .svg файл (например, из Figma)');
      return;
    }
    importSvgFile(file);
  };

  const isSlop = build.theme === 'slop' && !deepLinkActive;
  const introActive = introProgress !== null;
  const btn =
    'inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1.5 text-xs font-medium text-[var(--ink)] transition-colors hover:border-white/25 hover:bg-white/[0.11] cursor-pointer';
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
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`relative flex shrink-0 flex-col overflow-hidden select-none lg:block lg:h-full lg:flex-1 lg:min-h-0 ${
        isSlop
          ? 'slop-frame'
          : build.theme === 'collapsed' && !deepLinkActive
            ? 'bg-[radial-gradient(circle_at_50%_45%,rgba(190,24,93,0.14),var(--bg)_68%)]'
            : 'bg-[var(--bg)]'
      } ${mobileExpanded || introActive ? 'h-full flex-1' : ''}`}
    >
      <input
        ref={svgInputRef}
        type="file"
        accept=".svg,image/svg+xml"
        aria-label="Загрузить SVG-файл"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.currentTarget.value = '';
          if (f) importSvgFile(f);
        }}
      />

      {!introActive && (
        <StageHeader
          build={build}
          cue={cue}
          deepLinkActive={deepLinkActive}
          customWord={customWord}
          stageLabel={stageLabel}
          mobileExpanded={mobileExpanded}
          introActive={introActive}
        />
      )}

      <div
        className={`sim-landscape-canvas relative overflow-hidden lg:absolute lg:inset-0 lg:h-auto ${
          mobileExpanded || introActive
            ? 'flex-1 min-h-[160px]'
            : mobileCompact
              ? 'h-[min(148px,17dvh)] sm:h-[min(220px,28dvh)] md:h-[min(260px,34dvh)] shrink-0 transition-[height] duration-200'
              : 'h-[min(232px,30dvh)] sm:h-[min(310px,38dvh)] md:h-[min(360px,44dvh)] shrink-0 transition-[height] duration-200'
        }`}
      >
        <OrbitCanvas
          ref={canvasRef}
          params={effectiveOrbit}
          isActive={isActive}
          isPaused={isPaused}
          harmonicsOverride={sandboxLive ? harmonics : null}
          bloatFps={deepLinkActive ? 0 : (cue.bloatFps ?? 0)}
          introProgress={introProgress}
          fullContour={sandboxUnlocked}
          sketchMode={sketchMode}
          sketchTool={sketchTool}
          onSketchStrokeCountChange={setSketchStrokeCount}
          onReelStateChange={setReelSecondsLeft}
          onRipple={() => onAudioCue?.('ripple')}
          onMorph={() => onAudioCue?.('morph')}
          onFirstDrag={() => setHasDragged3D(true)}
        />

        {dragActive && (
          <div className="pointer-events-none absolute inset-3 z-30 flex items-center justify-center rounded-2xl border-2 border-dashed border-[var(--accent)] bg-[var(--bg)]/80 backdrop-blur-sm">
            <span className="font-mono text-xs tracking-[0.08em] text-[var(--accent)] uppercase">
              Отпусти .svg — соберём 3D-астролябию Фурье
            </span>
          </div>
        )}

        {sketchMode && (
          <div className="pointer-events-none absolute top-3 left-1/2 z-20 max-w-[92%] -translate-x-1/2 whitespace-nowrap rounded-full border border-[var(--accent-border)] bg-[var(--bg)]/85 px-3 py-1 font-mono text-[11px] text-[var(--accent-ink)] backdrop-blur-md lg:top-16">
            {sketchTool === 'draw' ? (
              <>
                <span className="lg:hidden">Рисуй пальцем · «Орбита» для 3D</span>
                <span className="hidden lg:inline">Рисуй контур · ПКМ / Shift — крутить 3D</span>
              </>
            ) : (
              'Крути камеру · переключи на «Перо» для нового штриха'
            )}
          </div>
        )}
        {!hasDragged3D && !sketchMode && (introActive || deepLinkActive) && (
          <div
            className={`pointer-events-none absolute left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/10 bg-[var(--bg)]/65 px-2.5 py-0.5 font-mono text-[10px] text-[var(--ink-muted)]/85 backdrop-blur-sm ${
              introActive ? 'top-3 sm:top-5' : 'top-2.5 lg:top-16'
            }`}
          >
            <span className="lg:hidden">Потяни 3D пальцем</span>
            <span className="hidden lg:inline">Потяни 3D мышкой · колёсико — зум</span>
          </div>
        )}
        {!introActive && (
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
        )}

        {isPaused && !introActive && (
          <button
            type="button"
            onClick={() => setIsPaused(false)}
            title="Нажми Space или кликни, чтобы возобновить 3D-сцену"
            className="absolute bottom-2.5 left-2.5 z-10 inline-flex items-center gap-1.5 rounded-md border border-white/12 bg-[var(--bg)]/80 px-2 py-0.5 font-mono text-[10px] text-[var(--ink-muted)] backdrop-blur-sm hover:text-[var(--ink)] cursor-pointer lg:bottom-auto lg:top-16 lg:left-6"
          >
            <span
              className="inline-block h-1.5 w-1.5 rounded-full bg-amber-300"
              aria-hidden="true"
            />
            <span>Пауза 3D · Space</span>
          </button>
        )}

        {cue.stampText && !deepLinkActive && !introActive && !sketchMode && (
          <div className="pointer-events-none absolute top-2.5 left-2.5 z-10 max-w-[78%] truncate rotate-[-2deg] rounded border border-amber-400/55 bg-[var(--bg)]/85 px-2.5 py-0.5 font-mono text-[10px] font-medium tracking-wide text-amber-200 backdrop-blur-sm lg:top-16 lg:right-6 lg:left-auto lg:text-[11px]">
            {cue.stampText}
          </div>
        )}

        {introActive && (
          <div className="pointer-events-none absolute inset-x-0 bottom-2.5 z-20 flex flex-col items-center px-4 text-center [@media(min-height:560px)]:bottom-8">
            <div className="flex max-w-md flex-col items-center gap-1.5 rounded-2xl border border-white/[0.07] bg-[var(--bg)]/78 px-4 py-3 shadow-[0_16px_48px_rgba(0,0,0,0.55)] backdrop-blur-md sm:gap-2 sm:px-6 sm:py-4">
              <div className="font-mono text-[10px] tracking-[0.14em] text-[var(--accent)] uppercase sm:text-[11px]">
                Иван Староселец · AI-First Developer для MOX
              </div>
              <p className="text-xs leading-snug text-[var(--ink)]/92 sm:text-sm">
                5 коротких решений (~2 мин): удержи 4 ИИ-модели и не дай им сломать живой 3D-логотип
              </p>
              <div className="pointer-events-auto mt-1 flex flex-wrap items-center justify-center gap-2">
                {onSkipIntro && (
                  <button
                    type="button"
                    onClick={onSkipIntro}
                    className="cta-nudge inline-flex min-h-[38px] items-center justify-center rounded-lg border border-[var(--accent)] bg-[var(--accent-soft)] px-4 py-1.5 text-xs font-semibold text-[var(--accent-ink)] shadow-[0_0_20px_rgba(128,227,215,0.2)] transition-colors hover:bg-[var(--accent-soft-hover)] cursor-pointer sm:min-h-[40px] sm:text-sm"
                  >
                    Начать симуляцию →
                  </button>
                )}
                {onOpenStudioFromIntro && (
                  <button
                    type="button"
                    onClick={onOpenStudioFromIntro}
                    className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-medium text-[var(--ink)] transition-colors hover:border-white/25 hover:bg-white/[0.11] cursor-pointer sm:min-h-[40px] sm:text-sm"
                  >
                    Сразу в 3D-студию
                  </button>
                )}
              </div>
              {introProgress < 0.99 && (
                <div className="font-mono text-[10px] tracking-[0.12em] text-[var(--ink-muted)]/75 tabular-nums uppercase">
                  Сборка 3D-Фурье · N=
                  {Math.round(
                    1 +
                      ((effectiveOrbit.harmonics ?? MAX_FOURIER_HARMONICS) - 1) *
                        Math.pow(introProgress, 2.2),
                  )}
                  /512
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {!introActive && (
        <div className="relative z-10 flex shrink-0 flex-col gap-1.5 border-t border-white/[0.06] bg-[var(--bg)]/95 px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:pointer-events-none lg:absolute lg:inset-x-0 lg:bottom-0 lg:items-center lg:border-t-0 lg:bg-transparent lg:px-5 lg:pb-4">
          {!deepLinkActive && !sandboxUnlocked && build.proofsMode === 'fake_hype' && (
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1 sm:gap-1.5">
              {FAKE_HYPE_CHIPS.map((c) => (
                <span
                  key={c}
                  className="rounded-full border border-fuchsia-400/70 bg-fuchsia-950/65 px-2 py-0.5 font-mono text-[10px] font-medium text-fuchsia-200 sm:px-2.5 sm:text-[11px]"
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

          {toastMsg && (
            <div
              role="status"
              className="pointer-events-auto rounded-lg border border-amber-400/55 bg-[var(--bg)]/92 px-3 py-1 text-xs text-amber-200 shadow-lg backdrop-blur-md"
            >
              {toastMsg}
            </div>
          )}

          {/* Single unified floating glass dock on desktop (<= 6 top-level controls); 2-row compact bar on mobile */}
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 lg:inline-flex lg:flex-nowrap lg:justify-center lg:rounded-xl lg:border lg:border-white/10 lg:bg-[var(--bg)]/72 lg:px-2.5 lg:py-1.5 lg:shadow-[0_10px_32px_rgba(0,0,0,0.45)] lg:backdrop-blur-md">
            {!sketchMode && (
              <>
                <button
                  type="button"
                  disabled={chaosDisabled}
                  title={chaosDisabled ? 'Отключено политикой бережности' : undefined}
                  onClick={handleChaosClick}
                  style={wiggleX ? { transform: `translateX(${wiggleX}px)` } : undefined}
                  className={`${btn} min-h-[34px] shrink-0 transition-transform ${chaosStyle}`}
                >
                  <Svg d="M9.5 1.75 3.5 9h4.25L6.5 14.25 12.5 7H8.25L9.5 1.75Z" />
                  <span>{chaosLabel}</span>
                </button>
                {build.proofsMode === 'verified' && !deepLinkActive && onOpenProofs && (
                  <button
                    type="button"
                    onClick={onOpenProofs}
                    className="inline-flex min-h-[34px] shrink-0 items-center rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-medium text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-soft-hover)] cursor-pointer"
                  >
                    4 пруфа ↗
                  </button>
                )}
                {deepLinkActive && onExitDeepLink && (
                  <button
                    type="button"
                    onClick={onExitDeepLink}
                    className="inline-flex min-h-[34px] flex-1 shrink-0 items-center justify-center rounded-lg border border-[var(--accent)] bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-ink)] shadow-[0_0_16px_rgba(128,227,215,0.16)] transition-colors hover:bg-[var(--accent-soft-hover)] cursor-pointer sm:flex-none"
                  >
                    Пройти историю роя
                  </button>
                )}
              </>
            )}
            {sandboxUnlocked && !sketchMode && (
              <span aria-hidden="true" className="h-0 basis-full sm:hidden" />
            )}
            {sandboxUnlocked && <StageSandboxBar {...sandboxProps} />}
          </div>
        </div>
      )}
    </section>
  );
}
