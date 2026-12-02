import { normalizeLogoText } from '../core/glyphTargets';
import type { BuildVisualState, StageCue } from '../core/types';

export interface StageHeaderProps {
  build: BuildVisualState;
  cue: StageCue;
  deepLinkActive: boolean;
  customWord: string;
  mobileExpanded: boolean;
}

const SLOP_KPIS = ['+300% ROI', 'AI-Powered 10x', 'Synergy 99.9%'] as const;

export function StageHeader({
  build,
  cue,
  deepLinkActive,
  customWord,
  mobileExpanded,
}: StageHeaderProps) {
  const isSlop = build.theme === 'slop' && !deepLinkActive;

  return (
    <header className="relative z-10 flex shrink-0 items-start justify-between gap-2 border-b border-[var(--border)]/70 bg-[var(--bg)]/95 px-3 py-2 lg:pointer-events-none lg:absolute lg:inset-x-0 lg:top-0 lg:border-b-0 lg:bg-transparent lg:p-5">
      <div className="min-w-0 max-w-lg">
        <h2
          className={
            isSlop
              ? 'slop-headline truncate font-display text-sm font-bold sm:text-xl lg:whitespace-normal lg:text-2xl'
              : 'truncate font-display text-sm font-semibold tracking-[-0.02em] text-[var(--ink)] sm:text-xl lg:whitespace-normal lg:text-2xl'
          }
        >
          {deepLinkActive ? `SWARM STUDIO · ${normalizeLogoText(customWord)}` : build.headline}
        </h2>
        <p
          className={`mt-0.5 line-clamp-2 text-xs leading-snug text-[var(--ink-muted)] lg:text-sm ${
            mobileExpanded ? 'block' : 'hidden lg:block'
          }`}
        >
          {deepLinkActive
            ? 'Прямой режим 3D-песочницы: тяни логотип для вращения, крути гармоники N и выгружай SVG/PNG'
            : build.subtitle}
        </p>
        {isSlop && (
          <div className="mt-2 hidden flex-wrap gap-1.5 lg:flex">
            {SLOP_KPIS.map((pill) => (
              <span
                key={pill}
                className="slop-pill rounded-full border px-2 py-0.5 font-mono text-[11px] font-medium text-fuchsia-200 tabular-nums"
              >
                {pill}
              </span>
            ))}
          </div>
        )}
      </div>

      {deepLinkActive ? (
        <div className="shrink-0 inline-flex items-center rounded-md border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--accent-ink)]">
          STUDIO · SANDBOX
        </div>
      ) : cue.stabilityOverride === 'hidden' ? null : cue.stabilityOverride === 'nan' ? (
        <div className="shrink-0 inline-flex items-center gap-1.5 rounded-md border border-rose-500/60 bg-rose-950/60 px-2.5 py-1 font-mono text-xs font-medium text-rose-200 tabular-nums">
          <span>NaN%</span>
          <span className="text-rose-300/90">· ERR</span>
        </div>
      ) : cue.stabilityOverride === 'sticker_ok' ? (
        <div className="relative shrink-0 inline-flex items-center gap-2 rounded-md border border-rose-500/45 bg-rose-950/40 px-2.5 py-1 text-xs">
          <span className="font-mono font-medium text-rose-300/65 line-through tabular-nums">
            NaN%
          </span>
          <span className="hidden text-[var(--ink-muted)]/60 sm:inline">{build.statusTag}</span>
          <span className="pointer-events-none absolute -top-1.5 -left-1 rotate-[2deg] rounded border border-fuchsia-300/80 bg-fuchsia-700 px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wide text-white shadow-sm">
            ВСЁ ОК!
          </span>
        </div>
      ) : (
        <div className="shrink-0 inline-flex items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--surface)]/90 px-2.5 py-1 text-xs">
          <span className="font-mono font-medium text-[var(--ink)] tabular-nums">
            {build.stabilityScore}%
          </span>
          <span className="hidden text-[var(--ink-muted)] sm:inline">{build.statusTag}</span>
        </div>
      )}
    </header>
  );
}
