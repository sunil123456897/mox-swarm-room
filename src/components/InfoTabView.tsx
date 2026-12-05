import { useEffect } from 'react';
import {
  AUTHOR,
  MOX_BRIDGE_ITEMS,
  STACK_ITEMS,
  THREE_REASONS,
  VERIFIED_PROOFS,
  WORKFLOW_SECTIONS,
} from '../content/siteContent';

export interface InfoTabViewProps {
  tab: 'workflow' | 'stack';
  scrollToProofsKey?: number;
}

const ExternalIcon = () => (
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
    <path d="M6.5 3.5h6v6M12.5 3.5 5 11" />
  </svg>
);

export function InfoTabView({ tab, scrollToProofsKey = 0 }: InfoTabViewProps) {
  useEffect(() => {
    if (tab !== 'workflow' || scrollToProofsKey <= 0) return;
    document.getElementById('proofs')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [tab, scrollToProofsKey]);

  if (tab === 'stack') {
    return (
      <main
        key="stack"
        id="panel-stack"
        role="tabpanel"
        aria-labelledby="tab-stack"
        className="flex-1 min-h-0 overflow-y-auto"
      >
        <article className="mx-auto max-w-3xl px-5 py-8 lg:py-10 space-y-10">
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[var(--ink)] sm:text-3xl">
              Стек и инженерные решения
            </h1>
            <p className="mt-2 max-w-[65ch] text-sm leading-relaxed text-[var(--ink-muted)]">
              Минимальный набор без тяжёлых runtime-фреймворков: чистая типизация, детерминированный
              движок физики на типизированных массивах и верификация всех веток тестами.
            </p>
          </div>

          <dl className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
            {STACK_ITEMS.map((item) => (
              <div
                key={item.category}
                className="grid gap-1.5 py-4 sm:grid-cols-[190px_1fr] sm:gap-6"
              >
                <dt className="text-xs font-medium text-[var(--ink-muted)]">{item.category}</dt>
                <dd className="space-y-1.5">
                  <div className="font-mono text-sm font-medium text-[var(--ink)]">{item.tech}</div>
                  <p className="max-w-[65ch] text-sm leading-relaxed text-[var(--ink-muted)]">
                    {item.rationale}
                  </p>
                  {item.rejected && (
                    <p className="max-w-[65ch] text-xs leading-relaxed text-[var(--ink-muted)]">
                      <span className="font-mono font-medium text-[var(--ink)]">
                        От чего отказался:
                      </span>{' '}
                      {item.rejected}
                    </p>
                  )}
                </dd>
              </div>
            ))}
          </dl>

          <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="font-display text-lg font-semibold tracking-[-0.015em] text-[var(--ink)]">
              Как это стыкуется со стеком MOX
            </h2>
            <ul className="mt-3 space-y-2.5">
              {MOX_BRIDGE_ITEMS.map((line, idx) => (
                <li
                  key={line}
                  className="flex gap-3 max-w-[68ch] text-sm leading-relaxed text-[var(--ink)]"
                >
                  <span className="pt-0.5 font-mono text-xs font-medium text-[var(--accent)] tabular-nums">
                    0{idx + 1}
                  </span>
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </section>
        </article>
      </main>
    );
  }

  return (
    <main
      key="workflow"
      id="panel-workflow"
      role="tabpanel"
      aria-labelledby="tab-workflow"
      className="flex-1 min-h-0 overflow-y-auto"
    >
      <article className="mx-auto max-w-3xl px-5 py-8 lg:py-10 space-y-10">
        <header className="space-y-3 border-b border-[var(--border)] pb-6">
          <h1 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[var(--ink)] sm:text-3xl">
            Как собран SWARM ROOM
          </h1>
          <p className="max-w-[65ch] text-sm leading-relaxed text-[var(--ink-muted)]">
            {AUTHOR.name} · {AUTHOR.role}. Честный разбор того, как я управлял агентным роем, где
            модели ошибались и какие проверки закрывают качество результата.
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-1 text-sm">
            <a
              href={AUTHOR.telegramUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-[var(--accent)] underline decoration-[var(--accent-border)] underline-offset-4 hover:decoration-[var(--accent)]"
            >
              <span>Telegram ({AUTHOR.telegramHandle})</span>
              <ExternalIcon />
            </a>
            <a
              href={AUTHOR.githubUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-[var(--ink)] underline decoration-[var(--border)] underline-offset-4 hover:decoration-[var(--ink-muted)]"
            >
              <span>GitHub ({AUTHOR.githubHandle})</span>
              <ExternalIcon />
            </a>
            <a
              href={AUTHOR.repoUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-[var(--ink)] underline decoration-[var(--border)] underline-offset-4 hover:decoration-[var(--ink-muted)]"
            >
              <span>Исходники и AI_WORKLOG</span>
              <ExternalIcon />
            </a>
          </div>
        </header>

        <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
          <h2 className="font-display text-lg font-semibold tracking-[-0.015em] text-[var(--ink)]">
            3 причины работать со мной
          </h2>
          <ol className="mt-3 space-y-2.5">
            {THREE_REASONS.map((reason, idx) => (
              <li
                key={reason.url}
                className="flex gap-3 max-w-[68ch] text-sm leading-relaxed text-[var(--ink)]"
              >
                <span className="pt-0.5 font-mono text-xs font-medium text-[var(--accent)] tabular-nums">
                  0{idx + 1}
                </span>
                <span className="min-w-0 flex-1">
                  {reason.text}{' '}
                  <a
                    href={reason.url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono text-xs text-[var(--accent)] underline decoration-[var(--accent-border)] underline-offset-4 hover:decoration-[var(--accent)] [overflow-wrap:anywhere]"
                  >
                    {reason.proofLabel}
                    <span className="whitespace-nowrap">{'\u00A0'}↗</span>
                  </a>
                </span>
              </li>
            ))}
          </ol>
        </section>

        <div className="space-y-8">
          {WORKFLOW_SECTIONS.map((block) => (
            <section key={block.title}>
              <h2 className="font-display text-lg font-semibold tracking-[-0.015em] text-[var(--ink)]">
                {block.title}
              </h2>
              <ul className="mt-3 space-y-2.5">
                {block.items.map((line) => (
                  <li
                    key={line}
                    className="flex gap-2.5 max-w-[70ch] text-sm leading-relaxed text-[var(--ink-muted)]"
                  >
                    <span
                      className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--ink-muted)]/60"
                      aria-hidden="true"
                    />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <section id="proofs" className="border-t border-[var(--border)] pt-8">
          <h2 className="font-display text-lg font-semibold tracking-[-0.015em] text-[var(--ink)]">
            Проверенные результаты и репозитории
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {VERIFIED_PROOFS.map((proof) => (
              <a
                key={proof.id}
                href={proof.url}
                target="_blank"
                rel="noreferrer"
                className="flex flex-col justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--ink-muted)] hover:bg-[var(--surface-2)]"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-mono text-xs font-medium text-[var(--accent)] tabular-nums">
                    {proof.metric}
                  </span>
                  <ExternalIcon />
                </div>
                <div className="text-sm font-medium text-[var(--ink)]">{proof.label}</div>
                <p className="text-xs leading-relaxed text-[var(--ink-muted)]">{proof.summary}</p>
              </a>
            ))}
          </div>
        </section>
      </article>
    </main>
  );
}
