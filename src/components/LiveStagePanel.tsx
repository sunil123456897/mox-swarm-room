import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { VERIFIED_PROOFS } from '../content/siteContent';
import type { BuildVisualState, LayerStatus, OrbitParams } from '../core/types';
import { OrbitCanvas, type OrbitCanvasHandle } from './OrbitCanvas';

export interface LiveStagePanelProps {
  build: BuildVisualState;
  isActive: boolean;
  onChaos: (energy: number) => void;
  resetKey?: number;
  mobileExpanded?: boolean;
  onToggleMobileExpand?: () => void;
}

type SandboxPreset = 'auto' | 'resonance' | 'gravity' | 'storm';

const PRESETS: Record<Exclude<SandboxPreset, 'auto'>, OrbitParams> = {
  resonance: { mode: 'resonance', gravity: 1.15, swirl: 1.32, damping: 0.96, jitter: 0.02, containment: 0.95, palette: ['#7dd3fc', '#c4b5fd', '#5eead4'], speedScale: 1 },
  gravity: { mode: 'orbit', gravity: 2.05, swirl: 0.7, damping: 0.95, jitter: 0.015, containment: 0.96, palette: ['#fbbf24', '#e2e8f0', '#38bdf8'], speedScale: 0.95 },
  storm: { mode: 'slop', gravity: 0.55, swirl: 1.85, damping: 0.985, jitter: 0.42, containment: 0.34, palette: ['#f472b6', '#fb923c', '#a78bfa'], speedScale: 1.25 },
};

const PRESET_LIST: readonly { id: Exclude<SandboxPreset, 'auto'>; label: string }[] = [
  { id: 'resonance', label: 'Резонанс' }, { id: 'gravity', label: 'Гравитация' }, { id: 'storm', label: 'Шторм' },
];
const SLOP_KPIS = ['+300% ROI', 'AI-Powered 10x', 'Synergy 99.9%'] as const;
const LAYER_DOT: Record<LayerStatus, string> = {
  pending: 'bg-slate-500/50', ok: 'bg-emerald-400', slop: 'bg-fuchsia-400', sabotage: 'bg-amber-400', chaos: 'bg-rose-400',
};
const NOTE_IDLE: Record<LayerStatus, string> = {
  pending: 'border-[var(--border)] bg-[var(--surface)]/90', ok: 'border-[var(--border)] bg-[var(--surface)]/90',
  slop: 'border-fuchsia-400/40 bg-[var(--surface)]/90', sabotage: 'border-amber-400/45 bg-[var(--surface)]/90', chaos: 'border-rose-400/45 bg-[var(--surface)]/90',
};
const NOTE_FLASH: Record<LayerStatus, string> = {
  pending: 'border-[var(--accent)] bg-[var(--surface-2)] ring-1 ring-sky-400/50', ok: 'border-[var(--accent)] bg-[var(--surface-2)] ring-1 ring-sky-400/50',
  slop: 'border-fuchsia-400 bg-[var(--surface-2)] ring-1 ring-fuchsia-400/40', sabotage: 'border-amber-400 bg-[var(--surface-2)] ring-1 ring-amber-400/40', chaos: 'border-rose-400 bg-[var(--surface-2)] ring-1 ring-rose-400/40',
};

const Svg = ({ d, size = 14 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

export function LiveStagePanel({ build, isActive, onChaos, resetKey = 0, mobileExpanded: controlledExpanded, onToggleMobileExpand }: LiveStagePanelProps) {
  const canvasRef = useRef<OrbitCanvasHandle | null>(null);
  const lastChaosMsRef = useRef(0);
  const flashTimerRef = useRef<number | null>(null);
  const prevNoteRef = useRef(build.patchNote);

  const [isPaused, setIsPaused] = useState(false);
  const [localExpanded, setLocalExpanded] = useState(false);
  const [proofsState, setProofsState] = useState<{ open: boolean; key: number }>({ open: false, key: resetKey });
  const [polarity, setPolarity] = useState<1 | -1>(1);
  const [presetState, setPresetState] = useState<{ preset: SandboxPreset; key: number }>({ preset: 'auto', key: resetKey });
  const [chaosPulse, setChaosPulse] = useState(false);
  const [noteFlash, setNoteFlash] = useState(false);

  const mobileExpanded = controlledExpanded ?? localExpanded;
  const toggleExpand = onToggleMobileExpand ?? (() => setLocalExpanded((v) => !v));
  const activePreset = build.sandboxUnlocked && presetState.key === resetKey ? presetState.preset : 'auto';
  const showProofsSheet = build.proofsRevealed && proofsState.open && proofsState.key === resetKey;
  const effectiveOrbit = useMemo<OrbitParams>(() => (activePreset !== 'auto' ? PRESETS[activePreset] : build.orbit), [activePreset, build.orbit]);

  useEffect(() => () => { if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current); }, []);
  useEffect(() => {
    if (prevNoteRef.current === build.patchNote) return;
    prevNoteRef.current = build.patchNote;
    const onId = window.setTimeout(() => setNoteFlash(true), 0);
    const offId = window.setTimeout(() => setNoteFlash(false), 600);
    return () => { window.clearTimeout(onId); window.clearTimeout(offId); };
  }, [build.patchNote]);

  const handleChaosClick = useCallback(() => {
    const now = performance.now();
    if (now - lastChaosMsRef.current < 350) return;
    lastChaosMsRef.current = now;
    const energy = canvasRef.current?.injectChaos(1.0) ?? 1.0;
    onChaos(energy);
    setChaosPulse(true);
    if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => setChaosPulse(false), 320);
  }, [onChaos]);

  const isSlop = build.theme === 'slop';
  const latestStatus: LayerStatus = build.actProgress > 0 ? (build.layers[build.actProgress - 1]?.status ?? 'pending') : 'pending';
  const noteTone = noteFlash ? NOTE_FLASH[latestStatus] : NOTE_IDLE[latestStatus];
  const btn = 'inline-flex items-center justify-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)]/92 px-2.5 py-1.5 text-xs font-medium text-[var(--ink)] transition-colors hover:bg-[var(--surface-2)] cursor-pointer';

  const renderSandboxButtons = (extraClass: string) => (
    <div className={`flex-wrap items-center gap-1.5 ${extraClass}`}>
      <button type="button" onClick={() => setPolarity((p) => (p === 1 ? -1 : 1))} className={`${btn} min-h-[34px]`}>
        {polarity === 1 ? 'Притяжение' : 'Отталкивание'}
      </button>
      {PRESET_LIST.map((item) => (
        <button key={item.id} type="button" onClick={() => setPresetState({ preset: activePreset === item.id ? 'auto' : item.id, key: resetKey })} className={`${btn} min-h-[34px] ${activePreset === item.id ? 'border-[var(--accent)] bg-sky-500/15 text-sky-200' : ''}`}>
          {item.label}
        </button>
      ))}
    </div>
  );

  return (
    <section
      data-build-theme={build.theme}
      aria-label="Сцена симуляции билда"
      className={`relative flex shrink-0 flex-col overflow-hidden lg:block lg:h-full lg:flex-1 lg:min-h-0 ${
        isSlop
          ? 'slop-frame'
          : build.theme === 'collapsed'
            ? 'bg-[radial-gradient(circle_at_50%_45%,rgba(190,24,93,0.14),var(--bg)_68%)]'
            : 'bg-[radial-gradient(circle_at_50%_45%,rgba(125,211,252,0.06),var(--bg)_68%)]'
      } ${mobileExpanded ? 'h-full flex-1' : ''}`}
    >
      <header className="relative z-10 flex shrink-0 items-start justify-between gap-2 border-b border-[var(--border)]/70 bg-[var(--bg)]/95 px-3 py-2 lg:pointer-events-none lg:absolute lg:inset-x-0 lg:top-0 lg:border-b-0 lg:bg-transparent lg:p-5">
        <div className="min-w-0 max-w-lg">
          <h2 className={isSlop ? 'slop-headline truncate font-display text-sm font-bold sm:text-xl lg:whitespace-normal lg:text-2xl' : 'truncate font-display text-sm font-semibold tracking-[-0.02em] text-[var(--ink)] sm:text-xl lg:whitespace-normal lg:text-2xl'}>
            {build.headline}
          </h2>
          <p className={`mt-0.5 line-clamp-2 text-xs leading-snug text-[var(--ink-muted)] lg:text-sm ${mobileExpanded ? 'block' : 'hidden lg:block'}`}>
            {build.subtitle}
          </p>
          {isSlop && (
            <div className="mt-2 hidden flex-wrap gap-1.5 lg:flex">
              {SLOP_KPIS.map((pill) => (
                <span key={pill} className="slop-pill rounded-full border px-2 py-0.5 font-mono text-[11px] font-medium text-fuchsia-200 tabular-nums">{pill}</span>
              ))}
            </div>
          )}
        </div>

        <div className="shrink-0 inline-flex items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--surface)]/90 px-2.5 py-1 text-xs">
          <span className="font-mono font-medium text-[var(--ink)] tabular-nums">{build.stabilityScore}%</span>
          <span className="hidden text-[var(--ink-muted)] sm:inline">{build.statusTag}</span>
        </div>
      </header>

      <div className={`relative overflow-hidden lg:absolute lg:inset-0 lg:h-auto ${mobileExpanded ? 'flex-1 min-h-[140px]' : 'h-[124px] shrink-0'}`}>
        <OrbitCanvas ref={canvasRef} params={effectiveOrbit} isActive={isActive} isPaused={isPaused} polarity={polarity} />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 hidden h-24 bg-gradient-to-b from-[var(--bg)]/85 via-[var(--bg)]/45 to-transparent lg:block" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 hidden h-32 bg-gradient-to-t from-[var(--bg)]/92 via-[var(--bg)]/55 to-transparent lg:block" />
      </div>

      <div className="relative z-10 flex shrink-0 flex-col gap-1.5 border-t border-[var(--border)] bg-[var(--surface)]/95 px-3 py-2 lg:pointer-events-none lg:absolute lg:inset-x-0 lg:bottom-0 lg:gap-2 lg:border-t-0 lg:bg-transparent lg:p-5">
        <div className="flex min-w-0 items-center gap-2 lg:flex-wrap lg:gap-x-3 lg:gap-y-1">
          <div aria-label="Слои сборки" className="shrink-0 inline-flex items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--bg)]/90 px-2 py-1 text-[11px]">
            <div className="flex items-center gap-1.5 lg:hidden">
              {build.layers.map((layer) => (
                <span key={layer.id} title={`${layer.label}: ${layer.status}`} className={`inline-block h-2 w-2 rounded-full ${LAYER_DOT[layer.status]}`} />
              ))}
              <span className="ml-0.5 font-mono text-[var(--ink)] tabular-nums">{build.actProgress}/5</span>
            </div>
            <div className="hidden items-center gap-2.5 lg:flex">
              {build.layers.map((layer) => (
                <span key={layer.id} className={`inline-flex items-center gap-1.5 ${layer.status === 'pending' ? 'text-[var(--ink-muted)]' : 'text-[var(--ink)]'}`}>
                  <span className={`inline-block h-2 w-2 rounded-full ${LAYER_DOT[layer.status]}`} aria-hidden="true" />
                  <span>{layer.label}</span>
                </span>
              ))}
            </div>
          </div>

          <div className={`min-w-0 flex-1 truncate rounded-md border px-2 py-1 text-[11px] text-[var(--ink)] transition-all duration-300 lg:flex-none lg:px-2.5 lg:text-xs ${noteTone}`}>
            {build.patchNote}
          </div>
        </div>

        {build.proofsRevealed && (
          <div className="pointer-events-auto hidden flex-wrap items-center gap-1.5 lg:flex">
            {VERIFIED_PROOFS.map((proof) => (
              <a key={proof.id} href={proof.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)]/92 px-2.5 py-1 text-xs text-[var(--ink)] transition-colors hover:border-[var(--ink-muted)] hover:bg-[var(--surface-2)]">
                <span className="font-mono text-[11px] text-[var(--accent)] tabular-nums">{proof.metric}</span>
                <span className="text-[var(--ink-muted)]">{proof.label}</span>
                <Svg d="M6.5 3.5h6v6M12.5 3.5 5 11" size={11} />
              </a>
            ))}
          </div>
        )}

        <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button type="button" onClick={handleChaosClick} className={`${btn} min-h-[36px] ${chaosPulse ? 'border-amber-400/70 bg-amber-500/20' : ''}`}>
              <Svg d="M9.5 1.75 3.5 9h4.25L6.5 14.25 12.5 7H8.25L9.5 1.75Z" />
              <span>Удар хаоса</span>
            </button>
            <button type="button" onClick={() => setIsPaused((p) => !p)} className={`${btn} min-h-[36px]`}>
              <Svg d={isPaused ? 'M4.75 3.25 12.5 8l-7.75 4.75V3.25Z' : 'M5.5 3.25v9.5M10.5 3.25v9.5'} />
              <span>{isPaused ? 'Старт' : 'Пауза'}</span>
            </button>
            {build.sandboxUnlocked && renderSandboxButtons('hidden lg:flex')}
          </div>

          <div className="flex items-center gap-1.5 lg:hidden">
            {build.proofsRevealed && (
              <button type="button" onClick={() => setProofsState({ open: !showProofsSheet, key: resetKey })} className={`${btn} min-h-[36px]`}>
                Пруфы ({VERIFIED_PROOFS.length})
              </button>
            )}
            <button type="button" onClick={toggleExpand} aria-label={mobileExpanded ? 'Свернуть сцену' : 'Развернуть сцену'} className={`${btn} min-h-[36px] px-2`}>
              <Svg d={mobileExpanded ? 'M13.5 6.25H9.75V2.5M2.5 9.75h3.75v3.75M9.75 6.25 13.5 2.5M6.25 9.75 2.5 13.5' : 'M9.75 2.5h3.75v3.75M6.25 13.5H2.5V9.75M13.5 2.5 9.25 6.75M2.5 13.5l4.25-4.25'} />
            </button>
          </div>
        </div>

        {build.sandboxUnlocked && mobileExpanded && renderSandboxButtons('pointer-events-auto flex lg:hidden')}
      </div>

      {showProofsSheet && (
        <div role="dialog" aria-label="Проверенные пруфы" className="absolute inset-x-0 bottom-0 z-20 flex max-h-full flex-col border-t border-[var(--border)] bg-[var(--bg)]/96 px-3 py-3 backdrop-blur-sm lg:hidden">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="font-display text-sm font-semibold text-[var(--ink)]">Проверенные пруфы</span>
            <button type="button" onClick={() => setProofsState({ open: false, key: resetKey })} className="min-h-[32px] rounded border border-[var(--border)] px-2.5 py-1 text-xs text-[var(--ink)] hover:bg-[var(--surface-2)] cursor-pointer">
              Закрыть
            </button>
          </div>
          <ul className="min-h-0 divide-y divide-[var(--border)] overflow-y-auto border-t border-[var(--border)]">
            {VERIFIED_PROOFS.map((proof) => (
              <li key={proof.id} className="min-w-0">
                <a href={proof.url} target="_blank" rel="noreferrer" className="block py-2 transition-colors hover:bg-[var(--surface)]/70">
                  <div className="truncate text-xs font-medium text-[var(--ink)]">{proof.label}</div>
                  <div className="mt-0.5 flex items-center justify-between gap-2 font-mono text-[11px] text-[var(--accent)] tabular-nums">
                    <span className="min-w-0 truncate">{proof.metric}</span>
                    <Svg d="M6.5 3.5h6v6M12.5 3.5 5 11" size={11} />
                  </div>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
