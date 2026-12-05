import { useEffect } from 'react';
import { ENDINGS } from '../content/scenarioScript';
import { ENDING_IDS } from '../core/simReducer';
import type { EndingId } from '../core/types';

export interface EndingGalleryPopoverProps {
  open: boolean;
  unlockedEndings: readonly EndingId[];
  onClose: () => void;
  onJumpEnding: (endingId: EndingId) => void;
  onRewindToBranch: () => void;
  onUnlockAll: () => void;
}

const LOCKED_HINTS: Readonly<Record<EndingId, string>> = {
  studio_ship: 'Держи строгий курс по ТЗ',
  purple_slop: 'Доверь всё оптимизму Gemini',
  overengineered_void: 'Доверяй правкам Claude и усложняй стек вместо релиза',
  chaos_rebel: 'Дай Grok дважды раскачать контур',
};

export function EndingGalleryPopover({
  open,
  unlockedEndings,
  onClose,
  onJumpEnding,
  onRewindToBranch,
  onUnlockAll,
}: EndingGalleryPopoverProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;
  const unlockedSet = new Set<EndingId>(unlockedEndings);
  const allUnlocked = unlockedEndings.length >= ENDING_IDS.length;

  return (
    <>
      <div aria-hidden="true" onClick={onClose} className="fixed inset-0 z-30 bg-black/30" />
      <div
        role="dialog"
        aria-label="Галерея концовок"
        className="fixed top-[94px] right-3 left-3 z-40 max-h-[calc(100dvh-4rem)] overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--surface)] shadow-2xl sm:top-[52px] sm:left-auto sm:w-88"
      >
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-sm font-semibold text-[var(--ink)]">
              Галерея концовок
            </h2>
            <span className="rounded border border-[var(--border)] bg-[var(--bg)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--ink-muted)] tabular-nums">
              {unlockedEndings.length}/4
            </span>
          </div>
          <button
            type="button"
            aria-label="Закрыть галерею концовок"
            onClick={onClose}
            className="inline-flex h-7 w-7 items-center justify-center rounded border border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)] transition-colors hover:text-[var(--ink)] cursor-pointer"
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
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        </div>

        <ul className="divide-y divide-[var(--border)]">
          {ENDING_IDS.map((id) => {
            const spec = ENDINGS[id];
            const unlocked = unlockedSet.has(id);
            return (
              <li key={id} className="flex items-start justify-between gap-2.5 px-3.5 py-2.5">
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`font-mono text-[10px] font-medium ${unlocked ? 'text-[var(--accent)]' : 'text-[var(--ink-muted)]'}`}
                    >
                      {unlocked ? spec.badge : 'LOCKED'}
                    </span>
                    <span className="truncate text-xs font-medium text-[var(--ink)]">
                      {unlocked ? spec.title : '???'}
                    </span>
                  </div>
                  <p className="line-clamp-2 text-[11px] leading-snug text-[var(--ink-muted)]">
                    {unlocked ? spec.verdict : LOCKED_HINTS[id]}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => (unlocked ? onJumpEnding(id) : onRewindToBranch())}
                  className={`shrink-0 rounded border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                    unlocked
                      ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-ink)] hover:bg-[var(--accent-soft-hover)]'
                      : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  {unlocked ? 'Повторить' : 'К развилке'}
                </button>
              </li>
            );
          })}
        </ul>

        {!allUnlocked && (
          <div className="flex items-center justify-end border-t border-[var(--border)] px-3.5 py-2">
            <button
              type="button"
              onClick={onUnlockAll}
              className="rounded px-2 py-1 text-[11px] font-medium text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-2)] hover:text-[var(--ink)] cursor-pointer"
            >
              Режим жюри: открыть все 4
            </button>
          </div>
        )}
      </div>
    </>
  );
}
