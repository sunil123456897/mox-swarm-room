import { useEffect, useMemo, useRef, useState } from 'react';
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
  deepLinkActive?: boolean;
}

const isAgent = (s: SenderId): s is AgentId =>
  s === 'gpt' || s === 'claude' || s === 'gemini' || s === 'grok';
const TYPING_STATUS: Readonly<Record<SenderId, string>> = {
  gpt: 'GPT проверяет инварианты…',
  claude: 'Claude проверяет этику…',
  gemini: 'Gemini ставит пакет…',
  grok: 'Grok режет правду…',
  system: 'Система проверяет политику…',
  user: 'Иван печатает…',
};
const ACT_SHORT_TITLES = [
  'Бриф MOX',
  'Физика без NaN',
  'Автобан и 19 МБ',
  'Пруфы без хайпа',
  'Финальный релиз',
] as const;

const CAST_AGENTS = [AGENTS.gpt, AGENTS.claude, AGENTS.gemini, AGENTS.grok] as const;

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
  deepLinkActive = false,
}: SwarmChatPanelProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const endingRef = useRef<HTMLDivElement | null>(null);
  const stickRef = useRef(true);
  const lastScrollTopRef = useRef(0);
  const choicesShownAtRef = useRef(0);
  const [scrolledDown, setScrolledDown] = useState(false);
  const showEnding = Boolean(projection.ending && !projection.isRevealing);
  const activeChoiceKey = projection.activeChoices?.[0]?.id ?? '';

  useEffect(() => {
    if (activeChoiceKey) choicesShownAtRef.current = performance.now();
  }, [activeChoiceKey]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const syncMask = () => setScrolledDown(el.scrollTop > 0);
    syncMask();
    const ro = new ResizeObserver(syncMask);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    stickRef.current = true;
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = deepLinkActive ? 0 : el.scrollHeight;
      lastScrollTopRef.current = el.scrollTop;
      setScrolledDown(el.scrollTop > 0);
    }
  }, [state.runEpoch, deepLinkActive]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (deepLinkActive) {
      el.scrollTop = 0;
      lastScrollTopRef.current = 0;
      setScrolledDown(false);
      return;
    }
    if (!stickRef.current) return;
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
    const rafId = window.requestAnimationFrame(() => {
      if (scrollRef.current) setScrolledDown(scrollRef.current.scrollTop > 0);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [
    projection.visibleMessages.length,
    projection.activeChoices,
    showEnding,
    showTypingBubble,
    deepLinkActive,
  ]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const prevTop = lastScrollTopRef.current;
    lastScrollTopRef.current = el.scrollTop;
    setScrolledDown(el.scrollTop > 0);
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

  const actFullTitle =
    showEnding && projection.ending
      ? projection.ending.title
      : (ACTS[projection.currentActIndex]?.title ?? '');
  const actTitle = deepLinkActive
    ? '3D-песочница'
    : showEnding && projection.ending
      ? projection.ending.title
      : (ACT_SHORT_TITLES[projection.currentActIndex] ?? actFullTitle);
  const typingText = projection.nextSpeaker
    ? TYPING_STATUS[projection.nextSpeaker]
    : 'Рой синхронизируется…';
  const openingHookText = (ACTS[0]?.opening[0]?.text ?? '').replace(/^\[SYSTEM\]\s*/i, '');
  const pinMobilePremise =
    !deepLinkActive &&
    state.choices.length === 0 &&
    !projection.activeChoices &&
    openingHookText.length > 0;

  return (
    <section
      aria-label="Чат роя агентов"
      className="flex flex-1 min-h-0 flex-col bg-[var(--bg)] overflow-hidden"
    >
      <div className="shrink-0 flex items-center justify-between gap-2 border-b border-white/[0.06] bg-[var(--bg)] px-3 py-1 sm:py-1.5 lg:px-4">
        <div className="flex shrink-0 items-center gap-1.5">
          <nav aria-label="Навигация по актам" className="flex items-center gap-0.5">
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
                  className="group inline-flex h-9 w-7 items-center justify-center sm:h-7 sm:w-6 disabled:cursor-default cursor-pointer"
                >
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center border-b-2 font-mono text-xs font-medium tabular-nums transition-colors ${
                      current
                        ? 'border-[var(--accent)] text-[var(--accent)]'
                        : done
                          ? 'border-white/20 text-[var(--ink)] group-hover:border-white/50'
                          : 'border-transparent text-[var(--ink-muted)]/45'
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
            title="Переключить скорость сообщений"
            aria-label={`Скорость ${speed}×`}
            aria-pressed={speed === 2}
            onClick={onToggleSpeed}
            className={`inline-flex h-7 shrink-0 items-center justify-center whitespace-nowrap rounded px-1.5 font-mono text-[11px] font-medium tabular-nums transition-colors cursor-pointer ${
              speed === 2
                ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                : 'text-[var(--ink)]/85 hover:bg-white/[0.07] hover:text-[var(--ink)]'
            }`}
          >
            Скорость {speed}×
          </button>
        </div>
        <span title={actFullTitle} className="min-w-0 truncate text-xs text-[var(--ink-muted)]">
          {actTitle}
        </span>
      </div>

      <div
        aria-label="Участники комнаты"
        className="shrink-0 border-b border-white/[0.06] bg-white/[0.02]"
      >
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 lg:hidden">
          {CAST_AGENTS.map((agent) => (
            <div key={agent.id} className="flex min-w-0 items-center gap-1.5 text-[11px]">
              <span
                className="inline-block h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: agent.color }}
                aria-hidden="true"
              />
              <span className="truncate font-medium text-[var(--ink)]">{agent.name}</span>
            </div>
          ))}
        </div>
        <div className="hidden lg:flex lg:flex-col lg:gap-1 lg:px-4 lg:py-2">
          {CAST_AGENTS.map((agent) => (
            <div key={agent.id} className="flex min-w-0 items-center gap-2 text-xs leading-tight">
              <span
                className="inline-block h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: agent.color }}
                aria-hidden="true"
              />
              <span className="shrink-0 font-semibold text-[var(--ink)]">{agent.name}</span>
              <span className="truncate text-[var(--ink-muted)]">— {agent.role}</span>
            </div>
          ))}
        </div>
      </div>

      {pinMobilePremise && (
        <div
          aria-label="Завязка сценария"
          className="shrink-0 border-b border-white/[0.06] bg-[var(--surface)]/55 px-3 py-1 text-[11px] leading-snug text-[var(--ink)]/90 lg:hidden"
        >
          <span className="block border-l-2 border-[var(--accent)]/70 pl-2">{openingHookText}</span>
        </div>
      )}

      <div
        ref={scrollRef}
        onScroll={handleScroll}
        aria-live="polite"
        aria-relevant="additions"
        style={
          scrolledDown && !deepLinkActive
            ? {
                maskImage:
                  'linear-gradient(to bottom, transparent 0, transparent 3px, rgba(0, 0, 0, 0.22) 10px, black 18px, black 100%)',
                WebkitMaskImage:
                  'linear-gradient(to bottom, transparent 0, transparent 3px, rgba(0, 0, 0, 0.22) 10px, black 18px, black 100%)',
              }
            : undefined
        }
        className="flex-1 min-h-0 flex flex-col overflow-y-auto px-3 py-2 lg:px-4 lg:py-3"
      >
        <div className="flex flex-col space-y-2.5 lg:mt-auto">
          {projection.visibleMessages.map((msg) => {
            if (msg.sender === 'system') {
              const displayText = msg.text.replace(/^\[SYSTEM\]\s*/i, '');
              const toneClass =
                msg.tone === 'ban'
                  ? 'border border-red-400/55 border-l-[3px] border-l-red-400 bg-red-950/45 px-2.5 py-1.5 rounded text-red-100 font-medium'
                  : msg.tone === 'error'
                    ? 'border-l-2 border-rose-400/70 bg-rose-950/25 pl-2.5 pr-2 py-1 rounded-r text-rose-200'
                    : msg.tone === 'success'
                      ? 'border-l-2 border-emerald-400/70 bg-emerald-950/20 pl-2.5 pr-2 py-1 rounded-r text-emerald-200'
                      : 'border-l-2 border-white/20 pl-2.5 py-0.5 text-[var(--ink-muted)]';
              return (
                <div
                  key={msg.id}
                  className={`msg-enter font-mono text-xs leading-relaxed select-text ${toneClass} ${
                    pinMobilePremise && msg.id === 'a0_o0' ? 'hidden lg:block' : ''
                  }`}
                >
                  <StreamingText
                    text={displayText}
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
                  <p className="max-w-[65ch] text-sm leading-relaxed text-[var(--ink)]">
                    {msg.text}
                  </p>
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

          {deepLinkActive && (
            <div className="msg-enter rounded-lg border border-[var(--accent-border)]/70 bg-[var(--accent-soft)]/35 px-3 py-2 text-xs leading-snug text-[var(--ink)]/90 space-y-1">
              <p className="font-mono text-[11px] tracking-[0.04em] text-[var(--accent)]">
                3D-студия · Песочница
              </p>
              <p>
                Открыт прямой режим 3D-песочницы: вращайте сцену, вводите любое слово или меняйте N.
                Чтобы запустить 5-актовый сюжет с 4 моделями, нажмите «Пройти историю роя».
              </p>
            </div>
          )}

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
                {isAgent(projection.nextSpeaker) ? AGENTS[projection.nextSpeaker].name : 'Система'}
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
                <ul className="space-y-2 text-xs leading-snug text-[var(--ink)]">
                  {THREE_REASONS.map((reason) => (
                    <li key={reason.url} className="flex gap-2">
                      <span
                        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]"
                        aria-hidden="true"
                      />
                      <span>
                        {reason.text}{' '}
                        <a
                          href={reason.url}
                          target="_blank"
                          rel="noreferrer"
                          className="font-mono text-[11px] text-[var(--accent)] underline decoration-[var(--accent-border)] underline-offset-2 hover:decoration-[var(--accent)]"
                        >
                          {reason.proofLabel} ↗
                        </a>
                      </span>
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
      </div>

      {projection.isRevealing && (
        <div className="shrink-0 flex items-center justify-between gap-2 border-t border-white/[0.06] bg-[var(--bg)]/95 px-3 py-1.5 lg:px-4">
          <div className="min-w-0 flex items-center gap-2 text-xs text-[var(--ink-muted)]">
            {deepLinkActive ? (
              <>
                <span
                  className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]/80"
                  aria-hidden="true"
                />
                <span className="truncate text-[var(--ink)]/70">Песочница · свободно</span>
              </>
            ) : chatPaused ? (
              <>
                <span
                  className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400"
                  aria-hidden="true"
                />
                <span className="truncate">Чат на паузе</span>
              </>
            ) : !showTypingBubble ? (
              <>
                <span
                  className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]"
                  aria-hidden="true"
                />
                <span className="truncate">{typingText}</span>
              </>
            ) : null}
          </div>
          {!deepLinkActive && (
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                aria-label={chatPaused ? 'Продолжить авточат' : 'Поставить чат на паузу'}
                title={chatPaused ? 'Продолжить авточат' : 'Пауза чата'}
                onClick={onToggleChatPause}
                className={`inline-flex min-h-[34px] w-[34px] items-center justify-center rounded-md border transition-colors cursor-pointer ${
                  chatPaused
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                    : 'border-white/12 bg-white/[0.04] text-[var(--ink)]/85 hover:border-white/25 hover:bg-white/[0.08] hover:text-[var(--ink)]'
                }`}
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
                  <path
                    d={
                      chatPaused
                        ? 'M4.75 3.25 12.5 8l-7.75 4.75V3.25Z'
                        : 'M5.5 3.25v9.5M10.5 3.25v9.5'
                    }
                  />
                </svg>
              </button>
              {chatPaused && (
                <button
                  type="button"
                  onClick={onNextStep}
                  className="min-h-[34px] rounded-md border border-white/15 bg-white/[0.06] px-2.5 text-xs font-medium text-[var(--ink)] hover:border-white/25 hover:bg-white/[0.11] cursor-pointer"
                >
                  Далее
                </button>
              )}
              <button
                type="button"
                onClick={() => dispatch({ type: 'SKIP_REVEAL' })}
                className="cta-nudge min-h-[34px] rounded-md border border-[var(--accent)] bg-[var(--accent-soft)] px-3 text-xs font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-soft-hover)] cursor-pointer"
              >
                {projection.ending ? 'К итогу →' : 'К выбору →'}
              </button>
            </div>
          )}
        </div>
      )}

      {projection.activeChoices && (
        <div className="shrink-0 max-h-[26dvh] sm:max-h-[45dvh] overflow-y-auto border-t border-[var(--accent-border)]/45 bg-[var(--bg)] px-3 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:pt-2 sm:pb-[max(0.625rem,env(safe-area-inset-bottom))] lg:px-4">
          <p className="mb-1.5 font-mono text-[10px] tracking-[0.06em] text-[var(--accent)] uppercase">
            Выбери решение
          </p>
          <div className="flex flex-col gap-1.5">
            {projection.activeChoices.map((choice) => (
              <button
                key={choice.id}
                type="button"
                onClick={() => {
                  if (performance.now() - choicesShownAtRef.current < 260) return;
                  dispatch({ type: 'CHOOSE', choiceId: choice.id });
                }}
                className="group flex min-h-[40px] w-full items-center justify-between gap-3 rounded-lg border border-[var(--accent-border)]/45 bg-[var(--accent-soft)]/25 px-3.5 py-1.5 text-left text-[13px] text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] cursor-pointer sm:min-h-[44px] sm:py-2 sm:text-sm"
              >
                <span className="leading-snug">{choice.label}</span>
                <span className="shrink-0 font-mono text-[11px] text-[var(--ink-muted)] group-hover:text-[var(--accent)]">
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
