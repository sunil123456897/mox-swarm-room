import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type KeyboardEvent } from 'react';
import { InfoTabView } from './components/InfoTabView';
import { LiveStagePanel } from './components/LiveStagePanel';
import { SwarmChatPanel } from './components/SwarmChatPanel';
import { createInitialState, ENDING_IDS, projectSim, simReducer } from './core/simReducer';
import type { AudioSynth, EndingId, SimAction, TabId } from './core/types';
import { createAudioSynth } from './lib/audioSynth';

const STORAGE_KEY = 'mox-swarm-room:unlocked-endings:v1';
const TABS: readonly { id: TabId; label: string }[] = [
  { id: 'sim', label: 'Симуляция' },
  { id: 'workflow', label: 'AI Workflow' },
  { id: 'stack', label: 'Стек' },
];

function loadUnlockedEndings(): EndingId[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid = new Set<string>(ENDING_IDS);
    return parsed.filter((item): item is EndingId => typeof item === 'string' && valid.has(item));
  } catch {
    return [];
  }
}

export default function App() {
  const [state, rawDispatch] = useReducer(simReducer, undefined, () =>
    createInitialState(loadUnlockedEndings()),
  );
  const [activeTab, setActiveTab] = useState<TabId>('sim');
  const [soundOn, setSoundOn] = useState(false);
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const [speed, setSpeed] = useState<1 | 2>(1);

  const audioRef = useRef<AudioSynth | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const projection = useMemo(() => projectSim(state), [state]);
  const nextDelayMs = projection.timeline[state.revealedCount]?.delayMs ?? 650;
  const finishesEnding = Boolean(projection.ending && state.revealedCount + 1 >= projection.timeline.length);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.unlockedEndings));
    } catch {
      // Ignore storage quota or private mode restrictions.
    }
  }, [state.unlockedEndings]);

  useEffect(() => () => {
    audioRef.current?.dispose();
    audioRef.current = null;
  }, []);

  useEffect(() => {
    if (activeTab !== 'sim' || !projection.isRevealing) return;
    const id = window.setTimeout(() => {
      rawDispatch({ type: 'REVEAL_NEXT' });
      audioRef.current?.play(finishesEnding ? 'ending' : 'msg', finishesEnding ? 0.8 : 0.45);
    }, Math.round(nextDelayMs / speed));
    return () => window.clearTimeout(id);
  }, [state.runEpoch, state.revealedCount, projection.isRevealing, activeTab, nextDelayMs, speed, finishesEnding]);

  const dispatch = useCallback((action: SimAction) => {
    if (action.type === 'CHOOSE') audioRef.current?.play('choice', 0.7);
    else if (action.type === 'REWIND' || action.type === 'RESTART') audioRef.current?.play('mutate', 0.6);
    else if (action.type === 'REVEAL_NEXT') audioRef.current?.play(finishesEnding ? 'ending' : 'msg', finishesEnding ? 0.8 : 0.45);
    else if (action.type === 'SKIP_REVEAL' && projection.ending) audioRef.current?.play('ending', 0.8);
    rawDispatch(action);
  }, [projection.ending, finishesEnding]);

  const handleChaos = useCallback((energy: number) => {
    audioRef.current?.play('chaos', Math.min(1, 0.5 + energy * 0.25));
    rawDispatch({ type: 'TRIGGER_CHAOS', nowMs: Date.now(), energy });
  }, []);

  const toggleSound = () => {
    const synth = (audioRef.current ??= createAudioSynth());
    const next = synth.setEnabled(!soundOn);
    setSoundOn(next);
    if (next) synth.play('choice', 0.5);
  };

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const nextIdx =
      e.key === 'ArrowRight' ? (index + 1) % TABS.length
        : e.key === 'ArrowLeft' ? (index - 1 + TABS.length) % TABS.length
          : e.key === 'Home' ? 0
            : e.key === 'End' ? TABS.length - 1
              : -1;
    if (nextIdx === -1) return;
    e.preventDefault();
    const target = TABS[nextIdx];
    if (!target) return;
    setActiveTab(target.id);
    tabRefs.current[nextIdx]?.focus();
  };

  const brandText = projection.build.activeCue.brandOverride || 'SWARM ROOM';
  const brandClass = `order-1 min-w-0 flex-1 truncate font-display text-sm font-bold tracking-[0.04em] sm:flex-initial sm:max-w-[200px] md:max-w-[280px] lg:max-w-[340px] sm:text-base ${projection.build.activeCue.brandOverride ? 'text-amber-200' : 'text-[var(--ink)]'}`;

  return (
    <div className="h-dvh flex flex-col overflow-hidden bg-[var(--bg)] text-[var(--ink)]">
      <header className="shrink-0 flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 border-b border-[var(--border)] bg-[var(--surface)] px-3 py-2 sm:h-[52px] sm:flex-nowrap sm:py-0 lg:px-5">
        {activeTab === 'sim' ? <h1 title={brandText} className={brandClass}>{brandText}</h1> : <span title={brandText} className={brandClass}>{brandText}</span>}

        <div className="order-2 flex shrink-0 items-center gap-2 sm:order-3">
          <span title="Открыто уникальных концовок" className="rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 font-mono text-xs text-[var(--ink-muted)] tabular-nums">
            {state.unlockedEndings.length}/4
          </span>
          <button
            type="button"
            aria-label="Звук"
            aria-pressed={soundOn}
            onClick={toggleSound}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-md border transition-colors cursor-pointer ${
              soundOn ? 'border-[var(--accent)] bg-sky-500/15 text-sky-200' : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={soundOn ? 'M2.5 6h2.75L8.75 3v10l-3.5-3H2.5V6ZM11.25 5.75a3.2 3.2 0 0 1 0 4.5M13.25 3.75a6 6 0 0 1 0 8.5' : 'M2.5 6h2.75L8.75 3v10l-3.5-3H2.5V6ZM11 6l3.5 4M14.5 6 11 10'} />
            </svg>
          </button>
        </div>

        <div role="tablist" aria-label="Разделы приложения" className="order-3 grid w-full grid-cols-3 gap-1 rounded-md border border-[var(--border)] bg-[var(--bg)] p-0.5 sm:order-2 sm:flex sm:w-auto sm:items-center">
          {TABS.map((tab, idx) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => { tabRefs.current[idx] = el; }}
                type="button"
                role="tab"
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={`whitespace-nowrap rounded px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer sm:px-3 sm:py-1 ${
                  selected ? 'bg-[var(--surface-2)] text-[var(--ink)]' : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      <main className={activeTab === 'sim' ? 'flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[minmax(400px,42%)_1fr] lg:grid-rows-[minmax(0,1fr)] overflow-hidden' : 'hidden'}>
        <div className={`order-1 lg:order-2 lg:min-h-0 lg:flex lg:flex-col ${mobileExpanded ? 'flex-1 min-h-0 flex flex-col' : 'shrink-0'}`}>
          <LiveStagePanel
            build={projection.build}
            isActive={activeTab === 'sim'}
            onChaos={handleChaos}
            resetKey={state.runEpoch}
            mobileExpanded={mobileExpanded}
            onToggleMobileExpand={() => setMobileExpanded((v) => !v)}
          />
        </div>
        <div className={`order-2 lg:order-1 flex-1 min-h-0 flex-col border-t border-[var(--border)] lg:border-t-0 lg:border-r overflow-hidden ${mobileExpanded ? 'hidden lg:flex' : 'flex'}`}>
          <SwarmChatPanel
            projection={projection}
            state={state}
            dispatch={dispatch}
            onOpenWorkflow={() => setActiveTab('workflow')}
            speed={speed}
            onToggleSpeed={() => setSpeed((s) => (s === 1 ? 2 : 1))}
          />
        </div>
      </main>

      {activeTab !== 'sim' && <InfoTabView tab={activeTab} />}
    </div>
  );
}
