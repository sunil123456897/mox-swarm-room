import { useEffect, useMemo, useRef } from 'react';
import { ACTS, AGENTS } from '../content/scenarioScript';
import { AUTHOR, THREE_REASONS } from '../content/siteContent';
import type { AgentId, SenderId, SimAction, SimProjection, SimState } from '../core/types';
import { StreamingText } from './StreamingText';

export interface SwarmChatPanelProps {
  projection: SimProjection;
  state: SimState;
  dispatch: (action: SimAction) => void;
  onOpenWorkflow: () => void;
  speed: 1 | 2;
  onToggleSpeed: () => void;
  streamingMsg: { readonly id: string; readonly durationMs: number } | null;
  onStreamComplete: (msgId: string) => void;
  showTypingBubble: boolean;
  chatPaused: boolean;
  onToggleChatPause: () => void;
  onNextStep: () => void;
}

const isAgent = (s: SenderId): s is AgentId =>
  s === 'gpt' || s === 'claude' || s === 'gemini' || s === 'grok';
const TYPING_STATUS: Readonly<Record<SenderId, string>> = {
  gpt: 'GPT формулирует инварианты…',
  claude: 'Claude смягчает формулировки…',
  gemini: 'Gemini ставит пакет из npm…',
  grok: 'Grok готовит прожарку…',
  system: 'Система проверяет политику…',
  user: 'Иван печатает…',
};

const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function SwarmChatPanel({
  projection,
  state,
  dispatch,
  onOpenWorkflow,
  speed,
  onToggleSpeed,
  streamingMsg,
  onStreamComplete,
  showTypingBubble,
  chatPaused,
  onToggleChatPause,
  onNextStep,
}: SwarmChatPanelProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const endingRef = useRef<HTMLDivElement | null>(null);
  const stickRef = useRef(true);
  const lastScrollTopRef = useRef(0);
  const showEnding = Boolean(projection.ending && !projection.isRevealing);

  useEffect(() => {
    stickRef.current = true;
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
      lastScrollTopRef.current = el.scrollTop;
    }
  }, [state.runEpoch]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !stickRef.current) return;
    const behavior: ScrollBehavior = prefersReducedMotion() ? 'auto' : 'smooth';
    const endEl = endingRef.current;
    if (showEnding && endEl && el.clientHeight - endEl.offsetHeight < 96) {
      const targetTop = Math.max(
        0,
        el.scrollTop + endEl.getBoundingClientRect().top - el.getBoundingClientRect().top,
      );
      el.scrollTo({ top: targetTop, behavior });
    } else {
      el.scrollTo({ top: el.scrollHeight, behavior });
    }
  }, [projection.visibleMessages.length, projection.activeChoices, showEnding, showTypingBubble]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const prevTop = lastScrollTopRef.current;
    lastScrollTopRef.current = el.scrollTop;
    const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    if (el.scrollTop < prevTop - 2 && distFromBottom > 48) {
      stickRef.current = false;
    } else if (distFromBottom < 48) {
      stickRef.current = true;
    }
  };

  const firstByAgent = useMemo(() => {
    const seen = new Set<AgentId>();
    const ids = new Set<string>();
    for (const msg of projection.visibleMessages) {
      if (isAgent(msg.sender) && !seen.has(msg.sender)) {
        seen.add(msg.sender);
        ids.add(msg.id);
      }
    }
    return ids;
  }, [projection.visibleMessages]);

  const actTitle =
    showEnding && projection.ending
      ? projection.ending.title
      : (ACTS[projection.currentActIndex]?.title ?? '');
  const typingText = projection.nextSpeaker
    ? TYPING_STATUS[projection.nextSpeaker]
    : 'Рой синхронизируется…';

  return (
    <section
      aria-label="Чат роя агентов"
      className="flex flex-1 min-h-0 flex-col bg-[var(--bg)] overflow-hidden"
    >
      <div className="shrink-0 flex items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)]/70 px-3 py-1 sm:py-2 lg:px-4">
        <div className="flex shrink-0 items-center gap-1.5">
          <nav aria-label="Навигация по актам" className="flex items-center gap-0.5 sm:gap-1">
            {ACTS.map((act) => {
              const done = act.index < state.choices.length;
              const current = !showEnding && act.index === projection.currentActIndex;
              return (
                <button
                  key={act.index}
                  type="button"
                  disabled={!done}
                  title={done ? `Перемотать к акту ${act.index + 1}: ${act.title}` : act.title}
                  aria-label={`Акт ${act.index + 1}: ${act.title}`}
                  aria-current={current ? 'step' : undefined}
                  onClick={() => dispatch({ type: 'REWIND', targetActIndex: act.index })}
                  className="group inline-flex h-11 w-8 items-center justify-center sm:h-7 sm:w-7 disabled:cursor-default cursor-pointer"
                >
                  <span
                    className={`inline-flex h-7 w-7 items-center justify-center rounded font-mono text-xs font-medium tabular-nums transition-colors ${
                      current
                        ? 'border border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                        : done
                          ? 'border border-[var(--border)] bg-[var(--surface-2)] text-[var(--ink)] group-hover:border-[var(--ink-muted)]'
                          : 'border border-transparent text-[var(--ink-muted)]/55'
                    }`}
                  >
                    {act.index + 1}
                  </span>
                </button>
              );
            })}
          </nav>
          <button
            type="button"
            title="Скорость сообщений"
            aria-label="Скорость сообщений"
            aria-pressed={speed === 2}
            onClick={onToggleSpeed}
            className={`inline-flex h-7 items-center justify-center rounded border px-2 font-mono text-xs font-medium tabular-nums transition-colors cursor-pointer ${
              speed === 2
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)] hover:border-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            {speed}×
          </button>
        </div>
        <span className="min-w-0 truncate text-xs text-[var(--ink-muted)]">{actTitle}</span>
      </div>

      <div
        ref={scrollRef}
        onScroll={handleScroll}
        aria-live="polite"
        aria-relevant="additions"
        className="flex-1 min-h-0 overflow-y-auto px-3 py-3 lg:px-4 space-y-2.5"
      >
        {projection.visibleMessages.map((msg) => {
          if (msg.sender === 'system') {
            const toneClass =
              msg.tone === 'ban' || msg.tone === 'error'
                ? 'border-rose-500/40 bg-rose-950/35 text-rose-200'
                : msg.tone === 'success'
                  ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)]';
            return (
              <div
                key={msg.id}
                className={`msg-enter rounded-md border px-3 py-1.5 font-mono text-xs leading-relaxed select-text ${toneClass}`}
              >
                <StreamingText
                  text={msg.text}
                  active={streamingMsg?.id === msg.id}
                  durationMs={streamingMsg?.id === msg.id ? streamingMsg.durationMs : 0}
                  onComplete={() => onStreamComplete(msg.id)}
                />
              </div>
            );
          }
          if (msg.sender === 'user') {
            return (
              <div
                key={msg.id}
                className="msg-enter ml-auto max-w-[92%] rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2.5 select-text"
              >
                <div className="mb-1 text-[11px] font-medium text-[var(--accent)]">Иван</div>
                <p className="max-w-[65ch] text-sm leading-relaxed text-[var(--ink)]">{msg.text}</p>
              </div>
            );
          }
          const agent = AGENTS[msg.sender];
          return (
            <div key={msg.id} className="msg-enter flex items-start gap-2 py-1 select-text">
              <span
                className="mt-1.5 inline-block h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: agent.color }}
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="text-xs font-semibold text-[var(--ink)]">{agent.name}</span>
                  {firstByAgent.has(msg.id) && (
                    <span className="text-[11px] leading-snug text-[var(--ink-muted)]">
                      {agent.role}
                    </span>
                  )}
                </div>
                <p className="mt-1 max-w-[65ch] text-[0.9375rem] leading-relaxed text-[var(--ink)]">
                  <StreamingText
                    text={msg.text}
                    active={streamingMsg?.id === msg.id}
                    durationMs={streamingMsg?.id === msg.id ? streamingMsg.durationMs : 0}
                    onComplete={() => onStreamComplete(msg.id)}
                  />
                </p>
              </div>
            </div>
          );
        })}

        {showTypingBubble && projection.nextSpeaker && projection.nextSpeaker !== 'user' && (
          <div
            data-testid="inline-typing"
            className="msg-enter flex items-center gap-2 py-1 text-xs text-[var(--ink-muted)]"
          >
            <span
              className="inline-block h-2 w-2 shrink-0 rounded-full"
              style={{
                backgroundColor: isAgent(projection.nextSpeaker)
                  ? AGENTS[projection.nextSpeaker].color
                  : 'var(--accent)',
              }}
              aria-hidden="true"
            />
            <span className="font-medium text-[var(--ink)]/85">
              {isAgent(projection.nextSpeaker) ? AGENTS[projection.nextSpeaker].name : 'SYSTEM'}
            </span>
            <span className="inline-flex items-center gap-1" aria-hidden="true">
              <span className="typing-dot inline-block h-1.5 w-1.5 rounded-full bg-[var(--ink-muted)]" />
              <span
                className="typing-dot inline-block h-1.5 w-1.5 rounded-full bg-[var(--ink-muted)]"
                style={{ animationDelay: '140ms' }}
              />
              <span
                className="typing-dot inline-block h-1.5 w-1.5 rounded-full bg-[var(--ink-muted)]"
                style={{ animationDelay: '280ms' }}
              />
            </span>
          </div>
        )}

        {showEnding && projection.ending && (
          <div
            ref={endingRef}
            className="msg-enter -mx-3 mt-4 border-t border-[var(--border)] bg-[var(--surface)] px-3 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] lg:-mx-4 lg:px-4 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-semibold text-[var(--ink)]">
                {projection.ending.title}
              </h3>
              <span className="rounded border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 font-mono text-[11px] text-[var(--ink)]">
                {projection.ending.badge}
              </span>
            </div>
            <p className="max-w-[65ch] text-xs leading-relaxed text-[var(--ink)]/85">
              {projection.ending.verdict}
            </p>
            {projection.ending.id === 'studio_ship' ? (
              <ul className="space-y-1.5 text-xs leading-snug text-[var(--ink)]">
                {THREE_REASONS.map((reason) => (
                  <li key={reason} className="flex gap-2">
                    <span
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]"
                      aria-hidden="true"
                    />
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs leading-snug text-[var(--ink-muted)]">
                3 реальные причины работать со мной и пруфы всегда открыты во вкладке{' '}
                <button
                  type="button"
                  onClick={onOpenWorkflow}
                  className="text-[var(--accent)] underline decoration-[var(--accent-border)] underline-offset-4 hover:decoration-[var(--accent)] cursor-pointer"
                >
                  AI Workflow
                </button>
                .
              </p>
            )}
            <p className="text-xs leading-snug text-[var(--accent)]">
              Песочница открыта — впиши своё слово вместо MOX и выгрузи SVG/PNG
            </p>
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <a
                href={AUTHOR.telegramUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[40px] items-center rounded-md border border-[var(--accent)] bg-[var(--accent-soft)] px-3 text-xs font-medium text-[var(--accent-ink)] hover:bg-[var(--accent-soft-hover)]"
              >
                Telegram
              </a>
              <a
                href={AUTHOR.githubUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[40px] items-center rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-2)]"
              >
                GitHub
              </a>
              <button
                type="button"
                onClick={onOpenWorkflow}
                className="inline-flex min-h-[40px] items-center rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-2)] cursor-pointer"
              >
                AI Workflow
              </button>
              <button
                type="button"
                onClick={() => dispatch({ type: 'REWIND', targetActIndex: 1 })}
                className="inline-flex min-h-[40px] items-center rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-3 text-xs font-medium text-[var(--ink)] hover:border-[var(--ink-muted)] cursor-pointer"
              >
                Другая ветка
              </button>
              <button
                type="button"
                onClick={() => dispatch({ type: 'RESTART' })}
                className="inline-flex min-h-[40px] items-center rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-medium text-[var(--ink)]/90 hover:bg-[var(--surface-2)] cursor-pointer"
              >
                Сначала
              </button>
            </div>
          </div>
        )}
      </div>

      {projection.isRevealing && (
        <div className="shrink-0 flex items-center justify-between gap-2 border-t border-[var(--border)]/70 bg-[var(--surface)]/80 px-3 py-1.5 lg:px-4">
          <div className="min-w-0 flex items-center gap-2 text-xs text-[var(--ink-muted)]">
            <span
              className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${
                chatPaused ? 'bg-amber-400' : 'bg-[var(--accent)]'
              }`}
              aria-hidden="true"
            />
            <span className="truncate">{chatPaused ? 'Чат на паузе' : typingText}</span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              aria-label={chatPaused ? 'Продолжить авточат' : 'Поставить чат на паузу'}
              onClick={onToggleChatPause}
              className={`min-h-[34px] rounded border px-2 text-xs font-medium transition-colors cursor-pointer ${
                chatPaused
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                  : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)] hover:border-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              {chatPaused ? 'Дальше' : 'Пауза'}
            </button>
            <button
              type="button"
              onClick={onNextStep}
              className="min-h-[34px] rounded border border-[var(--border)] bg-[var(--surface-2)] px-2.5 text-xs font-medium text-[var(--ink)] hover:border-[var(--ink-muted)] cursor-pointer"
            >
              Далее
            </button>
            <button
              type="button"
              onClick={() => dispatch({ type: 'SKIP_REVEAL' })}
              className="min-h-[34px] rounded border border-[var(--border)] bg-[var(--surface-2)] px-2.5 text-xs font-medium text-[var(--ink)] hover:border-[var(--ink-muted)] cursor-pointer"
            >
              {projection.ending ? 'К итогу' : 'К выбору'}
            </button>
          </div>
        </div>
      )}

      {projection.activeChoices && (
        <div className="shrink-0 border-t border-[var(--border)] bg-[var(--surface)] px-3 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] lg:px-4">
          <div className="flex flex-col gap-1.5">
            {projection.activeChoices.map((choice) => (
              <button
                key={choice.id}
                type="button"
                onClick={() => dispatch({ type: 'CHOOSE', choiceId: choice.id })}
                className="group flex min-h-[44px] w-full items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-left text-sm text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--surface-2)] cursor-pointer"
              >
                <span className="leading-snug">{choice.label}</span>
                <span className="shrink-0 rounded border border-[var(--border)] px-2 py-0.5 font-mono text-[11px] text-[var(--ink-muted)] group-hover:text-[var(--ink)]">
                  {choice.toneTag}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
