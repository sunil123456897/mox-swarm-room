import { useEffect, useImperativeHandle, useRef, type PointerEvent as ReactPointerEvent, type Ref } from 'react';
import { createOrbitEngine } from '../core/orbitEngine';
import type { OrbitEngine, OrbitParams, PointerField } from '../core/types';

export interface OrbitCanvasHandle { injectChaos(strength: number): number; }

export interface OrbitCanvasProps {
  params: OrbitParams;
  isActive: boolean;
  isPaused: boolean;
  polarity: 1 | -1;
  ref?: Ref<OrbitCanvasHandle>;
}

const RINGS = [0.26, 0.48, 0.68, 0.78] as const;

export function OrbitCanvas({ params, isActive, isPaused, polarity, ref }: OrbitCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<OrbitEngine | null>(null);
  const paramsRef = useRef<OrbitParams>(params);
  const drawRef = useRef<(() => void) | null>(null);
  const reducedRef = useRef(false);
  const sizeRef = useRef({ w: 0, h: 0, dpr: 1 });
  const pointerRef = useRef<PointerField>({ active: false, x: 0, y: 0, polarity, strength: 0 });

  const getEngine = () => (engineRef.current ??= createOrbitEngine(42, 84));
  useImperativeHandle(ref, () => ({ injectChaos: (s) => getEngine().injectChaos(s) }));
  useEffect(() => { paramsRef.current = params; drawRef.current?.(); }, [params]);
  useEffect(() => { pointerRef.current = { ...pointerRef.current, polarity }; }, [polarity]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedRef.current = mq.matches;
    const onChange = (e: MediaQueryListEvent) => { reducedRef.current = e.matches; };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const engine = getEngine();

    const draw = () => {
      const { w, h, dpr } = sizeRef.current;
      if (w <= 0 || h <= 0) return;
      const cur = paramsRef.current;
      const snap = engine.snapshot();
      const compact = h < 260;
      const cx = w * 0.5, cy = compact ? h * 0.54 : h * 0.5, sc = compact ? h * 0.34 : h * 0.5;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      ctx.save();
      ctx.lineWidth = 1;
      if (cur.mode === 'slop') {
        const rx = Math.min(w * 0.44, 0.78 * sc), ry = Math.min(h * 0.42, 0.78 * sc);
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
        ctx.setLineDash([6, 5]);
        ctx.strokeRect(cx - rx, cy - ry, rx * 2, ry * 2);
      } else {
        for (let i = 0; i < RINGS.length; i++) {
          ctx.beginPath();
          ctx.arc(cx, cy, (RINGS[i] ?? 0.78) * sc, 0, Math.PI * 2);
          ctx.strokeStyle = i === 3 ? 'rgba(216,224,236,0.09)' : 'rgba(216,224,236,0.05)';
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(216,224,236,0.08)';
        ctx.beginPath();
        ctx.moveTo(cx - 10, cy); ctx.lineTo(cx + 10, cy);
        ctx.moveTo(cx, cy - 10); ctx.lineTo(cx, cy + 10);
        ctx.stroke();
      }
      ctx.restore();

      const linkDist = cur.mode === 'slop' ? 0.34 : cur.mode === 'resonance' ? 0.28 : 0.23;
      const linkSq = linkDist * linkDist;
      const pos = snap.positions;
      ctx.lineWidth = cur.mode === 'slop' ? 1.15 : 0.85;

      for (let i = 0; i < snap.count; i++) {
        const x1 = pos[i * 2] ?? 0, y1 = pos[i * 2 + 1] ?? 0;
        for (let j = i + 1; j < snap.count; j++) {
          const x2 = pos[j * 2] ?? 0, y2 = pos[j * 2 + 1] ?? 0;
          const dSq = (x1 - x2) ** 2 + (y1 - y2) ** 2;
          if (dSq >= linkSq) continue;
          const a = ((1 - Math.sqrt(dSq) / linkDist) * (cur.mode === 'slop' ? 0.28 : 0.2)).toFixed(3);
          ctx.strokeStyle = cur.mode === 'slop'
            ? ((i + j) % 2 === 0 ? `rgba(217,70,239,${a})` : `rgba(56,189,248,${a})`)
            : `rgba(214,226,240,${a})`;
          ctx.beginPath();
          ctx.moveTo(cx + x1 * sc, cy + y1 * sc);
          ctx.lineTo(cx + x2 * sc, cy + y2 * sc);
          ctx.stroke();
        }
      }

      for (let i = 0; i < snap.count; i++) {
        const sx = cx + (pos[i * 2] ?? 0) * sc, sy = cy + (pos[i * 2 + 1] ?? 0) * sc;
        const r = Math.min(3.8, (compact ? 1.6 : 1.9) + (snap.speeds[i] ?? 0) * 0.85);
        ctx.fillStyle = cur.palette[snap.bands[i] ?? 0] ?? cur.palette[0];
        ctx.globalAlpha = 0.16;
        ctx.beginPath(); ctx.arc(sx, sy, r * 3.1, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.92;
        ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;

      const ptr = pointerRef.current;
      if (ptr.active) {
        ctx.save();
        ctx.strokeStyle = ptr.polarity === 1 ? 'rgba(125,211,252,0.45)' : 'rgba(251,146,60,0.5)';
        ctx.lineWidth = 1.2;
        if (ptr.polarity === -1) ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.arc(cx + ptr.x * sc, cy + ptr.y * sc, 18, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    };
    drawRef.current = draw;

    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.floor(rect.width)), h = Math.max(1, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      sizeRef.current = { w, h, dpr };
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      engine.setAspect(w / h);
      draw();
    };
    const ro = new ResizeObserver(syncSize);
    ro.observe(canvas);
    syncSize();

    let rafId = 0, lastTs = 0;
    const tick = (ts: number) => {
      if (!isActive || isPaused || document.hidden) { rafId = 0; return; }
      const dt = lastTs > 0 ? (ts - lastTs) / 1000 : 1 / 60;
      lastTs = ts;
      const base = paramsRef.current;
      engine.step(dt, reducedRef.current ? { ...base, speedScale: Math.min(base.speedScale, 0.25) } : base, pointerRef.current);
      draw();
      rafId = requestAnimationFrame(tick);
    };
    const start = () => { if (isActive && !isPaused && !document.hidden && rafId === 0) { lastTs = 0; rafId = requestAnimationFrame(tick); } };
    const onVis = () => { if (document.hidden && rafId !== 0) { cancelAnimationFrame(rafId); rafId = 0; } else start(); };
    document.addEventListener('visibilitychange', onVis);
    start();
    return () => { drawRef.current = null; ro.disconnect(); document.removeEventListener('visibilitychange', onVis); if (rafId !== 0) cancelAnimationFrame(rafId); };
  }, [isActive, isPaused]);

  const setPointer = (e: ReactPointerEvent<HTMLCanvasElement>, active: boolean, strength: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const compact = rect.height < 260;
    const cy = compact ? rect.height * 0.54 : rect.height * 0.5;
    const sc = Math.max(1, compact ? rect.height * 0.34 : rect.height * 0.5);
    pointerRef.current = { active, polarity, strength, x: (e.clientX - rect.left - rect.width * 0.5) / sc, y: (e.clientY - rect.top - cy) / sc };
  };

  return (
    <canvas
      ref={canvasRef}
      aria-label="Интерактивная симуляция орбит роя"
      role="img"
      className="block h-full w-full touch-none select-none cursor-crosshair"
      onPointerMove={(e) => setPointer(e, true, e.buttons > 0 ? 1.35 : 0.72)}
      onPointerDown={(e) => setPointer(e, true, 1.35)}
      onPointerUp={(e) => setPointer(e, true, 0.72)}
      onPointerLeave={(e) => setPointer(e, false, 0)}
      onPointerCancel={(e) => setPointer(e, false, 0)}
    />
  );
}
