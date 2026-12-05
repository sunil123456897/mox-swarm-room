import { useEffect, useRef, useState } from 'react';
import { MAX_FOURIER_HARMONICS } from '../core/fourierEngine';
import { isCustomShapeKey, normalizeLogoText } from '../core/glyphTargets';
import type { OrbitParams } from '../core/types';
import { isReelRecordingSupported } from '../lib/reelRecorder';

export interface StageSandboxBarProps {
  customWord: string;
  customShapeLabel: string | null;
  harmonics: number;
  isPaused: boolean;
  sketchMode: boolean;
  sketchTool: 'draw' | 'orbit';
  sketchStrokeCount: number;
  reelSecondsLeft: number | null;
  onWordChange: (raw: string) => void;
  onResetWord: () => void;
  onHarmonicsChange: (next: number) => void;
  onTogglePause: () => void;
  onCopyLink: () => void;
  onExportPng: (transparent: boolean) => void;
  onExportSvg: () => void;
  onStartReel: () => void;
  onCancelReel: () => void;
  onEnterSketch: () => void;
  onToggleSketchTool: () => void;
  onUndoSketch: () => void;
  onCancelSketch: () => void;
  onCommitSketch: () => void;
  onTriggerSvgUpload: () => void;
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

export function resolveSandboxOrbit(
  shapeOrWord: string,
  harmonics = MAX_FOURIER_HARMONICS,
): OrbitParams {
  return {
    ...GLYPH_BASE,
    shape: isCustomShapeKey(shapeOrWord)
      ? shapeOrWord.trim().toUpperCase()
      : normalizeLogoText(shapeOrWord),
    harmonics: Math.max(1, Math.min(MAX_FOURIER_HARMONICS, Math.round(harmonics))),
  };
}

export function StageSandboxBar({
  customWord,
  customShapeLabel,
  harmonics,
  isPaused,
  sketchMode,
  sketchTool,
  sketchStrokeCount,
  reelSecondsLeft,
  onWordChange,
  onResetWord,
  onHarmonicsChange,
  onTogglePause,
  onCopyLink,
  onExportPng,
  onExportSvg,
  onStartReel,
  onCancelReel,
  onEnterSketch,
  onToggleSketchTool,
  onUndoSketch,
  onCancelSketch,
  onCommitSketch,
  onTriggerSvgUpload,
  className = '',
}: StageSandboxBarProps) {
  const [copied, setCopied] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const copyTimerRef = useRef<number | null>(null);
  const exportWrapRef = useRef<HTMLDivElement | null>(null);
  const createWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(
    () => () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    },
    [],
  );

  useEffect(() => {
    if (!exportOpen && !createOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExportOpen(false);
        setCreateOpen(false);
      }
    };
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (exportOpen && exportWrapRef.current && !exportWrapRef.current.contains(target)) {
        setExportOpen(false);
      }
      if (createOpen && createWrapRef.current && !createWrapRef.current.contains(target)) {
        setCreateOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onDown);
    };
  }, [exportOpen, createOpen]);

  const isCustom = customShapeLabel !== null;
  const normalized = normalizeLogoText(customWord);
  const reelSupported = isReelRecordingSupported();
  const isRecording = reelSecondsLeft !== null;
  const btn =
    'inline-flex min-h-[34px] shrink-0 items-center justify-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-1.5 py-1 text-xs font-medium text-[var(--ink)] transition-colors hover:border-white/25 hover:bg-white/[0.11] cursor-pointer sm:px-2.5';

  const handleCopy = () => {
    if (isCustom) return;
    onCopyLink();
    setCopied(true);
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopied(false), 1500);
  };

  if (sketchMode) {
    return (
      <div className={`flex flex-wrap items-center gap-1.5 ${className}`}>
        <button
          type="button"
          disabled={sketchStrokeCount === 0}
          onClick={onCommitSketch}
          title={`Разложить 3D-скетч на ${MAX_FOURIER_HARMONICS} кругов Фурье (Enter)`}
          className="inline-flex min-h-[34px] shrink-0 items-center justify-center rounded-lg border border-[var(--accent)] bg-[var(--accent-soft)] px-3 py-1 text-xs font-medium text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-soft-hover)] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
        >
          Готово{sketchStrokeCount > 0 ? ` (${sketchStrokeCount})` : ''}
        </button>
        <button
          type="button"
          onClick={onToggleSketchTool}
          title="Переключить рисование / вращение 3D-камеры (или зажми ПКМ / Shift)"
          className={`${btn} px-2.5 border-[var(--accent-border)] bg-[var(--accent-soft)]/55 text-[var(--accent-ink)]`}
        >
          <span
            className={`inline-block h-1.5 w-1.5 rounded-full ${
              sketchTool === 'draw' ? 'bg-[var(--accent)]' : 'bg-amber-300'
            }`}
            aria-hidden="true"
          />
          <span>{sketchTool === 'draw' ? 'Перо' : 'Орбита 3D'}</span>
        </button>
        <button
          type="button"
          disabled={sketchStrokeCount === 0}
          onClick={onUndoSketch}
          title="Отменить последний штрих (Ctrl+Z)"
          className={`${btn} px-2.5 disabled:opacity-40 disabled:cursor-not-allowed`}
        >
          Назад
        </button>
        <button
          type="button"
          onClick={onCancelSketch}
          title="Выйти из режима рисования (Esc)"
          className={`${btn} px-2.5`}
        >
          Отмена
        </button>
      </div>
    );
  }

  const hasResettableWord = normalized !== 'MOX' || isCustom;

  return (
    <>
      <div className="relative flex shrink-0 items-center">
        <input
          type="text"
          maxLength={8}
          spellCheck={false}
          autoComplete="off"
          aria-label="Слово для 3D-логотипа Фурье"
          placeholder={isCustom ? customShapeLabel : 'Слово…'}
          value={isCustom ? '' : customWord}
          onChange={(e) => onWordChange(e.target.value)}
          className={`min-h-[34px] shrink-0 select-text rounded-lg border border-[var(--accent-border)] bg-[var(--bg)]/85 py-1 pl-2 font-mono text-xs font-medium uppercase tracking-[0.06em] text-[var(--ink)] placeholder:text-[var(--accent)]/85 transition-colors focus:border-[var(--accent)] sm:pl-2.5 ${
            hasResettableWord ? 'w-[72px] pr-6 sm:w-28 sm:pr-7' : 'w-[58px] pr-2 sm:w-24 sm:pr-2.5'
          }`}
        />
        {hasResettableWord && (
          <button
            type="button"
            onClick={onResetWord}
            title="Вернуться к MOX"
            aria-label="Вернуться к MOX"
            className="absolute right-1 inline-flex h-6 w-6 items-center justify-center rounded text-xs text-[var(--ink-muted)] transition-colors hover:bg-white/10 hover:text-[var(--ink)] cursor-pointer"
          >
            ×
          </button>
        )}
      </div>

      <div ref={createWrapRef} className="relative">
        <button
          type="button"
          aria-label="Нарисовать в 3D или импортировать SVG"
          aria-haspopup="menu"
          aria-expanded={createOpen}
          title="Нарисовать 3D-скетч или вставить SVG из Figma (Ctrl+V)"
          onClick={() => {
            setExportOpen(false);
            setCreateOpen((v) => !v);
          }}
          className={`${btn} w-[34px] px-0 sm:w-auto sm:px-2.5 ${createOpen ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-ink)]' : ''}`}
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M8 3v10M3 8h10" />
          </svg>
          <span className="hidden sm:inline">3D / SVG</span>
        </button>

        {createOpen && (
          <div
            role="menu"
            aria-label="Создать или импортировать 3D-форму"
            className="absolute left-0 bottom-full z-30 mb-2 min-w-[196px] rounded-xl border border-white/12 bg-[var(--bg)]/95 p-1 shadow-[0_12px_36px_rgba(0,0,0,0.65)] backdrop-blur-md"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setCreateOpen(false);
                onEnterSketch();
              }}
              className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs text-[var(--ink)] transition-colors hover:bg-white/[0.08] cursor-pointer"
            >
              <span>Нарисовать в 3D</span>
              <span className="font-mono text-[10px] text-[var(--ink-muted)]">перо</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setCreateOpen(false);
                onTriggerSvgUpload();
              }}
              className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs text-[var(--ink)] transition-colors hover:bg-white/[0.08] cursor-pointer"
            >
              <span>Импорт SVG</span>
              <span className="font-mono text-[10px] text-[var(--ink-muted)]">Ctrl+V / .svg</span>
            </button>
          </div>
        )}
      </div>

      <label
        title={`Количество 3D-кругов Фурье (1 = один 3D-круг, ${MAX_FOURIER_HARMONICS} = точные 3D-грани)`}
        className="inline-flex min-h-[34px] min-w-[96px] flex-1 items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-1.5 py-1 text-xs text-[var(--ink)] sm:flex-none sm:gap-1.5 sm:px-2.5"
      >
        <span className="shrink-0 font-mono text-[11px] text-[var(--accent)] tabular-nums">
          N={harmonics}
        </span>
        <input
          type="range"
          min={1}
          max={MAX_FOURIER_HARMONICS}
          value={harmonics}
          disabled={isRecording}
          aria-label="Гармоники Фурье"
          onChange={(e) => onHarmonicsChange(Number(e.target.value))}
          className="h-1.5 w-full min-w-[40px] cursor-pointer accent-[var(--accent)] disabled:opacity-45 sm:w-20"
        />
      </label>

      {isRecording ? (
        <button
          type="button"
          onClick={onCancelReel}
          title="Остановить запись видео-рила"
          className="inline-flex min-h-[34px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-rose-400/75 bg-rose-950/70 px-2.5 py-1 font-mono text-xs font-medium text-rose-100 tabular-nums transition-colors hover:bg-rose-950 cursor-pointer"
        >
          <span
            className="inline-block h-2 w-2 animate-pulse rounded-full bg-rose-400"
            aria-hidden="true"
          />
          <span>{reelSecondsLeft}с · Стоп</span>
        </button>
      ) : (
        <div ref={exportWrapRef} className="relative">
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={exportOpen}
            onClick={() => {
              setCreateOpen(false);
              setExportOpen((v) => !v);
            }}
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
              className="absolute right-0 bottom-full z-30 mb-2 min-w-[196px] rounded-xl border border-white/12 bg-[var(--bg)]/95 p-1 shadow-[0_12px_36px_rgba(0,0,0,0.65)] backdrop-blur-md"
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
              {reelSupported && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setExportOpen(false);
                    onStartReel();
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-soft)] cursor-pointer"
                >
                  <span>Видео 6с</span>
                  <span className="font-mono text-[10px] text-[var(--accent)]">60 FPS</span>
                </button>
              )}
              <div className="my-1 border-t border-white/10" role="separator" />
              <button
                type="button"
                role="menuitem"
                disabled={isCustom}
                title={
                  isCustom
                    ? 'Ссылка доступна для текстовых логотипов — для SVG/скетча используй PNG или SVG'
                    : 'Скопировать прямую ссылку'
                }
                onClick={() => {
                  handleCopy();
                  setExportOpen(false);
                }}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs text-[var(--ink)] transition-colors hover:bg-white/[0.08] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                <span>{copied ? 'Ссылка скопирована' : 'Скопировать ссылку'}</span>
                <span className="font-mono text-[10px] text-[var(--ink-muted)]">
                  {isCustom ? 'только текст' : 'URL'}
                </span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setExportOpen(false);
                  onTogglePause();
                }}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs text-[var(--ink)] transition-colors hover:bg-white/[0.08] cursor-pointer"
              >
                <span>{isPaused ? 'Возобновить 3D' : 'Пауза 3D'}</span>
                <span className="font-mono text-[10px] text-[var(--ink-muted)]">Space</span>
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
