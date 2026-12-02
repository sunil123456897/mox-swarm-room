import { useEffect, useMemo, useRef, useState } from 'react';
import { splitStreamTokens } from '../lib/chatPacing';

export interface StreamingTextProps {
  text: string;
  active: boolean;
  durationMs: number;
  onComplete?: () => void;
}

const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function StreamingText({ text, active, durationMs, onComplete }: StreamingTextProps) {
  const tokens = useMemo(() => splitStreamTokens(text), [text]);
  const [visibleCount, setVisibleCount] = useState<number>(() =>
    active && durationMs > 0 && !prefersReducedMotion() ? 1 : tokens.length,
  );
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    if (!active) return;
    if (durationMs <= 0 || tokens.length <= 1 || prefersReducedMotion()) {
      const doneId = window.setTimeout(() => {
        setVisibleCount(tokens.length);
        onCompleteRef.current?.();
      }, 0);
      return () => window.clearTimeout(doneId);
    }

    let rafId = 0;
    const startTs = performance.now();
    const total = tokens.length;

    const step = (now: number) => {
      const progress = Math.min(1, (now - startTs) / durationMs);
      const nextCount = Math.max(1, Math.min(total, Math.ceil(progress * total)));
      setVisibleCount((prev) => (prev === nextCount ? prev : nextCount));
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        onCompleteRef.current?.();
      }
    };

    rafId = requestAnimationFrame(step);
    return () => {
      if (rafId !== 0) cancelAnimationFrame(rafId);
    };
  }, [active, durationMs, tokens.length]);

  if (!active || visibleCount >= tokens.length) {
    return <>{text}</>;
  }

  const shownTokens = tokens.slice(0, visibleCount);
  const hiddenTail = tokens.slice(visibleCount).join('');

  return (
    <>
      {shownTokens.map((tok, idx) => (
        <span key={idx} className="token-in">
          {tok}
        </span>
      ))}
      <span className="pointer-events-none select-none opacity-0" aria-hidden="true">
        {hiddenTail}
      </span>
    </>
  );
}
