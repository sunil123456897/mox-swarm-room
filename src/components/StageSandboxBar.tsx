import { useEffect, useRef, useState } from 'react';
import { normalizeLogoText } from '../core/glyphTargets';
import type { OrbitParams } from '../core/types';

export interface StageSandboxBarProps {
  customWord: string;
  polarity: 1 | -1;
  onWordChange: (raw: string) => void;
  onResetWord: () => void;
  onTogglePolarity: () => void;
  onCopyLink: () => void;
  onExportPng: (transparent: boolean) => void;
  onExportSvg: () => void;
  className?: string;
}

const GLYPH_BASE: Omit<OrbitParams, 'shape'> = {
  mode: 'glyph',
  gravity: 1.45,
  swirl: 0.18,
  damping: 0.91,
  jitter: 0.008,
  containment: 0.98,
  palette: ['#80e3d7', '#5fd6c7', '#c8f7f1'],
  speedScale: 1,
};

export function resolveSandboxOrbit(word: string): OrbitParams {
  return { ...GLYPH_BASE, shape: normalizeLogoText(word) };
}

export function StageSandboxBar({
  customWord,
  polarity,
  onWordChange,
  onResetWord,
  onTogglePolarity,
  onCopyLink,
  onExportPng,
  onExportSvg,
  className = '',
}: StageSandboxBarProps) {
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    },
    [],
  );

  const normalized = normalizeLogoText(customWord);
  const polarityLabel = polarity === 1 ? 'Притяжение' : 'Отталкивание';
  const btn =
    'inline-flex min-h-[34px] shrink-0 items-center justify-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)]/92 px-2 py-1 text-xs font-medium text-[var(--ink)] transition-colors hover:bg-[var(--surface-2)] cursor-pointer';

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
        className="min-h-[34px] w-20 shrink-0 rounded-md border border-[var(--accent-border)] bg-[var(--bg)]/95 px-2 py-1 font-mono text-xs font-medium uppercase tracking-[0.06em] text-[var(--ink)] placeholder:normal-case placeholder:tracking-normal placeholder:text-[var(--ink-muted)]/70 transition-colors focus:border-[var(--accent)] sm:w-24 sm:px-2.5"
      />
      {normalized !== 'MOX' && (
        <button
          type="button"
          onClick={onResetWord}
          title="Сбросить слово на MOX"
          className="inline-flex min-h-[34px] shrink-0 items-center justify-center rounded-md border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2 py-1 font-mono text-xs font-medium text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-soft-hover)] cursor-pointer"
        >
          MOX
        </button>
      )}
      <button
        type="button"
        aria-label={polarityLabel}
        title={polarityLabel}
        aria-pressed={polarity === -1}
        onClick={onTogglePolarity}
        className={`${btn} min-w-[34px]`}
      >
        <svg
          width="13"
          height="13"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d={polarity === 1 ? 'M8 2.5v11M2.5 8h11' : 'M3 8h10'} />
        </svg>
        <span className="sm:hidden">{polarity === 1 ? 'Притяг.' : 'Отталк.'}</span>
        <span className="hidden sm:inline">{polarityLabel}</span>
      </button>
      <button
        type="button"
        onClick={handleCopy}
        title="Скопировать прямую ссылку на логотип"
        className={`${btn} ${copied ? 'border-emerald-400/70 bg-emerald-950/50 text-emerald-200' : ''}`}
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
        <span>{copied ? 'Скопировано' : 'Ссылка'}</span>
      </button>
      <button
        type="button"
        onClick={() => onExportPng(false)}
        title="PNG 1600×900 на тёмном фоне"
        className={`${btn} font-mono`}
      >
        PNG
      </button>
      <button
        type="button"
        onClick={() => onExportPng(true)}
        title="PNG 1600×900 с прозрачным фоном"
        className={`${btn} font-mono`}
      >
        PNG α
      </button>
      <button
        type="button"
        onClick={onExportSvg}
        title="Векторный SVG по буквам для Figma"
        className={`${btn} font-mono`}
      >
        SVG
      </button>
    </div>
  );
}
