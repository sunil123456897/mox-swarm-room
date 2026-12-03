import { useEffect, useRef, useState } from 'react';
import { MAX_FOURIER_HARMONICS } from '../core/fourierEngine';
import { normalizeLogoText } from '../core/glyphTargets';
import type { OrbitParams } from '../core/types';

export interface StageSandboxBarProps {
  customWord: string;
  harmonics: number;
  onWordChange: (raw: string) => void;
  onResetWord: () => void;
  onHarmonicsChange: (next: number) => void;
  onResetCamera: () => void;
  onCopyLink: () => void;
  onExportPng: (transparent: boolean) => void;
  onExportSvg: () => void;
  className?: string;
}

const GLYPH_BASE: Omit<OrbitParams, 'shape' | 'harmonics'> = {
  mode: 'glyph',
  gravity: 1.45,
  swirl: 0.18,
  damping: 0.91,
  jitter: 0.008,
  containment: 0.98,
  palette: ['#80e3d7', '#5fd6c7', '#c8f7f1'],
  speedScale: 1,
};

export function resolveSandboxOrbit(word: string, harmonics = 144): OrbitParams {
  return {
    ...GLYPH_BASE,
    shape: normalizeLogoText(word),
    harmonics: Math.max(1, Math.min(MAX_FOURIER_HARMONICS, Math.round(harmonics))),
  };
}

export function StageSandboxBar({
  customWord,
  harmonics,
  onWordChange,
  onResetWord,
  onHarmonicsChange,
  onResetCamera,
  onCopyLink,
  onExportPng,
  onExportSvg,
  className = '',
}: StageSandboxBarProps) {
  const [copied, setCopied] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const copyTimerRef = useRef<number | null>(null);
  const exportWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(
    () => () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    },
    [],
  );

  useEffect(() => {
    if (!exportOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExportOpen(false);
    };
    const onDown = (e: MouseEvent) => {
      if (exportWrapRef.current && !exportWrapRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onDown);
    };
  }, [exportOpen]);

  const normalized = normalizeLogoText(customWord);
  const btn =
    'inline-flex min-h-[34px] shrink-0 items-center justify-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 text-xs font-medium text-[var(--ink)] transition-colors hover:bg-white/[0.09] cursor-pointer sm:px-2.5';

  const handleCopy = () => {
    onCopyLink();
    setCopied(true);
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className={`flex flex-wrap items-center gap-1 sm:gap-1.5 ${className}`}>
      <input
        type="text"
        maxLength={8}
        spellCheck={false}
        autoComplete="off"
        aria-label="Слово для 3D-логотипа Фурье"
        placeholder="Слово…"
        value={customWord}
        onChange={(e) => onWordChange(e.target.value)}
        className="min-h-[34px] w-16 shrink-0 rounded-lg border border-[var(--accent-border)] bg-[var(--bg)]/85 px-2 py-1 font-mono text-xs font-medium uppercase tracking-[0.06em] text-[var(--ink)] placeholder:normal-case placeholder:tracking-normal placeholder:text-[var(--ink-muted)]/70 transition-colors focus:border-[var(--accent)] sm:w-24 sm:px-2.5"
      />
      {normalized !== 'MOX' && (
        <button
          type="button"
          onClick={onResetWord}
          title="Вернуться к MOX"
          className="inline-flex min-h-[34px] shrink-0 items-center justify-center rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2 py-1 font-mono text-xs font-medium text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-soft-hover)] cursor-pointer"
        >
          MOX
        </button>
      )}
      <label
        title="Количество 3D-кругов Фурье (1 = один 3D-круг, 160 = точные 3D-грани)"
        className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 text-xs text-[var(--ink)] sm:px-2.5"
      >
        <span className="font-mono text-[11px] text-[var(--accent)] tabular-nums">
          N={harmonics}
        </span>
        <input
          type="range"
          min={1}
          max={MAX_FOURIER_HARMONICS}
          value={harmonics}
          aria-label="Гармоники Фурье"
          onChange={(e) => onHarmonicsChange(Number(e.target.value))}
          className="h-1.5 w-11 cursor-pointer accent-[var(--accent)] sm:w-20"
        />
      </label>
      <button
        type="button"
        onClick={onResetCamera}
        title="Сбросить 3D-камеру и перерисовать с нуля (вращение 360°, зум колёсиком)"
        className={`${btn} font-mono`}
      >
        3D
      </button>
      <button
        type="button"
        aria-label="Скопировать прямую ссылку"
        onClick={handleCopy}
        title="Скопировать прямую ссылку на 3D-логотип"
        className={`${btn} w-[34px] px-0 sm:w-auto sm:px-2.5 ${copied ? 'border-emerald-400/70 bg-emerald-950/60 text-emerald-200' : ''}`}
      >
        <svg
          width="12"
          height="12"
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
              copied
                ? 'M3 8.5 6.5 12 13 4.5'
                : 'M6.5 9.5 9.5 6.5M7 5l1.5-1.5a3 3 0 0 1 4.2 4.2L11 9.5M9 11l-1.5 1.5a3 3 0 0 1-4.2-4.2L5 6.5'
            }
          />
        </svg>
        <span className="hidden sm:inline">{copied ? 'Скопировано' : 'Ссылка'}</span>
      </button>

      <div ref={exportWrapRef} className="relative">
        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={exportOpen}
          onClick={() => setExportOpen((v) => !v)}
          className={`${btn} ${exportOpen ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-ink)]' : ''}`}
        >
          <span>Экспорт</span>
          <svg
            width="10"
            height="10"
            viewBox="0 0 12 12"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d={exportOpen ? 'M3 7.5 6 4.5 9 7.5' : 'M3 4.5 6 7.5 9 4.5'} />
          </svg>
        </button>

        {exportOpen && (
          <div
            role="menu"
            aria-label="Формат экспорта 3D-логотипа"
            className="absolute right-0 bottom-full z-30 mb-2 min-w-[152px] rounded-xl border border-white/12 bg-[var(--bg)]/95 p-1 shadow-[0_12px_36px_rgba(0,0,0,0.65)] backdrop-blur-md"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setExportOpen(false);
                onExportPng(false);
              }}
              className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs text-[var(--ink)] transition-colors hover:bg-white/[0.08] cursor-pointer"
            >
              <span>3D PNG</span>
              <span className="font-mono text-[10px] text-[var(--ink-muted)]">1600×900</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setExportOpen(false);
                onExportPng(true);
              }}
              className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs text-[var(--ink)] transition-colors hover:bg-white/[0.08] cursor-pointer"
            >
              <span>PNG α</span>
              <span className="font-mono text-[10px] text-[var(--ink-muted)]">прозрачный</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setExportOpen(false);
                onExportSvg();
              }}
              className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs text-[var(--ink)] transition-colors hover:bg-white/[0.08] cursor-pointer"
            >
              <span>SVG</span>
              <span className="font-mono text-[10px] text-[var(--ink-muted)]">Figma</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
