import { useEffect, useRef, useState } from 'react';
import { normalizeLogoText } from '../core/glyphTargets';
import type { OrbitParams } from '../core/types';

export type SandboxMode = 'glyph' | 'resonance' | 'storm';
export type DeepLinkMode = 'logo' | 'orbit' | 'storm';

export const toSandboxMode = (mode?: DeepLinkMode): SandboxMode =>
  mode === 'orbit' ? 'resonance' : mode === 'storm' ? 'storm' : 'glyph';

export const toDeepLinkMode = (mode: SandboxMode): DeepLinkMode =>
  mode === 'resonance' ? 'orbit' : mode === 'storm' ? 'storm' : 'logo';

export interface StageSandboxBarProps {
  mode: SandboxMode;
  customWord: string;
  polarity: 1 | -1;
  onWordChange: (raw: string) => void;
  onModeChange: (mode: SandboxMode) => void;
  onTogglePolarity: () => void;
  onCopyLink: () => void;
  onExportPng: (transparent: boolean) => void;
  onExportSvg: () => void;
  className?: string;
}

const PRESET_RESONANCE: OrbitParams = {
  mode: 'resonance', gravity: 1.15, swirl: 1.32, damping: 0.96, jitter: 0.02, containment: 0.95,
  palette: ['#80e3d7', '#38bdf8', '#f5d0a9'], speedScale: 1,
};
const PRESET_STORM: OrbitParams = {
  mode: 'slop', gravity: 0.55, swirl: 1.85, damping: 0.985, jitter: 0.42, containment: 0.34,
  palette: ['#f472b6', '#fb923c', '#a78bfa'], speedScale: 1.25,
};
const GLYPH_BASE: Omit<OrbitParams, 'shape'> = {
  mode: 'glyph', gravity: 1.45, swirl: 0.18, damping: 0.91, jitter: 0.008, containment: 0.98,
  palette: ['#80e3d7', '#38bdf8', '#f5d0a9'], speedScale: 1,
};

export function resolveSandboxOrbit(mode: SandboxMode, word: string): OrbitParams {
  if (mode === 'resonance') return PRESET_RESONANCE;
  if (mode === 'storm') return PRESET_STORM;
  return { ...GLYPH_BASE, shape: normalizeLogoText(word) };
}

const MODES: readonly { id: SandboxMode; label: string }[] = [
  { id: 'glyph', label: 'MOX' },
  { id: 'resonance', label: 'Орбиты' },
  { id: 'storm', label: 'Шторм' },
];

export function StageSandboxBar({
  mode, customWord, polarity, onWordChange, onModeChange, onTogglePolarity,
  onCopyLink, onExportPng, onExportSvg, className = '',
}: StageSandboxBarProps) {
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);
  useEffect(() => () => { if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current); }, []);

  const polarityLabel = polarity === 1 ? 'Притяжение' : 'Отталкивание';
  const btn = 'inline-flex min-h-[34px] shrink-0 items-center justify-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)]/92 px-2 py-1 text-xs font-medium text-[var(--ink)] transition-colors hover:bg-[var(--surface-2)] cursor-pointer';

  const handleCopy = () => {
    onCopyLink();
    setCopied(true);
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className={`flex-wrap items-center gap-1.5 ${className}`}>
      <input
        type="text"
        maxLength={8}
        spellCheck={false}
        autoComplete="off"
        aria-label="Слово для физического логотипа"
        placeholder="Слово…"
        value={customWord}
        onChange={(e) => onWordChange(e.target.value)}
        className={`min-h-[34px] w-20 shrink-0 rounded-md border bg-[var(--bg)]/95 px-2 py-1 font-mono text-xs font-medium uppercase tracking-[0.06em] text-[var(--ink)] placeholder:normal-case placeholder:tracking-normal placeholder:text-[var(--ink-muted)]/70 transition-colors focus:border-[var(--accent)] sm:w-24 sm:px-2.5 ${
          mode === 'glyph' ? 'border-[var(--accent)]/60' : 'border-[var(--border)]'
        }`}
      />
      <div role="group" aria-label="Режим физической сцены" className="inline-flex shrink-0 items-center rounded-md border border-[var(--border)] bg-[var(--bg)]/90 p-0.5">
        {MODES.map((item) => {
          const active = mode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              onClick={() => onModeChange(item.id)}
              className={`min-h-[28px] whitespace-nowrap rounded px-2 py-0.5 text-xs font-medium transition-colors cursor-pointer ${
                active ? 'bg-sky-500/20 text-sky-200' : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
      <button type="button" aria-label={polarityLabel} title={polarityLabel} aria-pressed={polarity === -1} onClick={onTogglePolarity} className={`${btn} min-w-[34px]`}>
        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d={polarity === 1 ? 'M8 2.5v11M2.5 8h11' : 'M3 8h10'} />
        </svg>
        <span className="hidden sm:inline">{polarityLabel}</span>
      </button>
      <button type="button" onClick={handleCopy} title="Скопировать прямую ссылку на логотип" className={`${btn} ${copied ? 'border-emerald-400/70 bg-emerald-950/50 text-emerald-200' : ''}`}>
        <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d={copied ? 'M3 8.5 6.5 12 13 4.5' : 'M6.5 9.5 9.5 6.5M7 5l1.5-1.5a3 3 0 0 1 4.2 4.2L11 9.5M9 11l-1.5 1.5a3 3 0 0 1-4.2-4.2L5 6.5'} />
        </svg>
        <span>{copied ? 'Скопировано' : 'Ссылка'}</span>
      </button>
      <button type="button" onClick={(e) => onExportPng(e.shiftKey)} title="2× PNG (Shift — прозрачный)" className={`${btn} font-mono`}>
        PNG
      </button>
      <button type="button" onClick={onExportSvg} title="Векторный SVG для Figma" className={`${btn} font-mono`}>
        SVG
      </button>
    </div>
  );
}
