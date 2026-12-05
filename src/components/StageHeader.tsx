import { normalizeLogoText } from '../core/glyphTargets';
import type { BuildVisualState, LayerStatus, StageCue } from '../core/types';

export interface StageHeaderProps {
  build: BuildVisualState;
  cue: StageCue;
  deepLinkActive: boolean;
  customWord: string;
  stageLabel?: string;
  mobileExpanded: boolean;
  introActive?: boolean;
}

const SLOP_KPIS = ['+300% ROI', 'AI-Powered 10x', 'Synergy 99.9%'] as const;
const LAYER_BAR: Record<LayerStatus, string> = {
  pending: 'bg-white/12',
  ok: 'bg-[var(--accent)]',
  slop: 'bg-fuchsia-400',
  sabotage: 'bg-amber-400',
  chaos: 'bg-rose-400',
};

export function StageHeader({
  build,
  cue,
  deepLinkActive,
  customWord,
  stageLabel,
  mobileExpanded,
  introActive = false,
}: StageHeaderProps) {
  const isSlop = build.theme === 'slop' && !deepLinkActive;
  const resolvedLabel = stageLabel?.trim() || normalizeLogoText(customWord);
  const showSubtitle =
    !introActive &&
    !deepLinkActive &&
    (isSlop || build.theme === 'austere' || build.theme === 'collapsed');

  return (
    <header className="relative z-10 flex shrink-0 items-start justify-between gap-3 border-b border-white/[0.06] bg-[var(--bg)]/90 px-3 py-2 lg:pointer-events-none lg:absolute lg:inset-x-0 lg:top-0 lg:border-b-0 lg:bg-transparent lg:px-6 lg:pt-5 lg:pb-0">
      <div className="min-w-0 max-w-lg">
        <div className="flex items-center gap-2.5">
          <h2
            className={
              isSlop
                ? 'slop-headline line-clamp-2 font-display text-[13px] leading-tight font-bold sm:line-clamp-none sm:truncate sm:text-lg lg:whitespace-normal lg:text-xl'
                : 'line-clamp-2 font-display text-[13px] leading-tight font-semibold tracking-[-0.02em] text-[var(--ink)] sm:line-clamp-none sm:truncate sm:text-lg lg:whitespace-normal lg:text-xl'
            }
          >
            {deepLinkActive ? `SWARM STUDIO · ${resolvedLabel}` : build.headline}
          </h2>
        </div>

        {!deepLinkActive && !introActive && (
          <div
            aria-label="Прогресс слоёв сборки"
            className="mt-1.5 flex max-w-[180px] items-center gap-1"
          >
            {build.layers.map((l) => (
              <span
                key={l.id}
                title={`${l.label}: ${l.status}`}
                className={`h-[2px] flex-1 rounded-full transition-colors duration-300 ${LAYER_BAR[l.status]}`}
              />
            ))}
          </div>
        )}

        {showSubtitle && (
          <p
            className={`mt-1 line-clamp-2 text-xs leading-snug text-[var(--ink-muted)] lg:text-sm ${
              mobileExpanded ? 'block' : 'hidden lg:block'
            }`}
          >
            {build.subtitle}
          </p>
        )}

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
        <div className="shrink-0 font-mono text-[11px] font-medium tracking-[0.04em] text-[var(--accent)]">
          3D-студия · Песочница
        </div>
      ) : cue.stabilityOverride === 'hidden' || introActive ? null : cue.stabilityOverride ===
        'nan' ? (
        <div className="shrink-0 inline-flex items-center gap-1.5 rounded-md border border-rose-500/60 bg-rose-950/60 px-2.5 py-1 font-mono text-xs font-medium text-rose-200 tabular-nums">
          <span>Стабильность NaN%</span>
          <span className="text-rose-300/90">· Сбой</span>
        </div>
      ) : cue.stabilityOverride === 'sticker_ok' ? (
        <div className="relative mt-1 shrink-0 inline-flex items-center gap-2 rounded-md border border-rose-500/45 bg-rose-950/40 px-2.5 py-1 text-xs">
          <span className="font-mono font-medium text-rose-300/65 line-through tabular-nums">
            NaN%
          </span>
          <span className="hidden text-[var(--ink-muted)]/60 sm:inline">{build.statusTag}</span>
          <span className="pointer-events-none absolute -top-1.5 left-1 rotate-[2deg] rounded border border-fuchsia-300/80 bg-fuchsia-700 px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wide text-white shadow-sm">
            ВСЁ ОК!
          </span>
        </div>
      ) : (
        <div className="shrink-0 inline-flex items-baseline gap-1.5 text-xs">
          <span className="text-[11px] text-[var(--ink-muted)]">Стабильность</span>
          <span className="font-mono text-sm font-semibold text-[var(--ink)] tabular-nums">
            {build.stabilityScore}%
          </span>
          <span className="hidden font-mono text-[11px] text-[var(--ink-muted)] sm:inline">
            · {build.statusTag}
          </span>
        </div>
      )}
    </header>
  );
}
