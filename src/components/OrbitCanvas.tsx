import { useEffect, useImperativeHandle, useRef, type PointerEvent as ReactPointerEvent, type Ref } from 'react';
import { createOrbitEngine } from '../core/orbitEngine';
import type { OrbitEngine, OrbitParams, PointerField } from '../core/types';

export interface OrbitCanvasHandle { injectChaos(strength: number): number; }
export interface OrbitCanvasProps { params: OrbitParams; isActive: boolean; isPaused: boolean; polarity: 1 | -1; ref?: Ref<OrbitCanvasHandle>; }

const PARTICLE_COUNT = 104;
const RINGS = [0.26, 0.48, 0.68, 0.78] as const;
const TAU = Math.PI * 2;

export function OrbitCanvas({ params, isActive, isPaused, polarity, ref }: OrbitCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<OrbitEngine | null>(null);
  const paramsRef = useRef<OrbitParams>(params);
  const pausedRef = useRef(isPaused);
  const drawRef = useRef<(() => void) | null>(null);
  const reducedRef = useRef(false);
  const sizeRef = useRef({ w: 0, h: 0, dpr: 1 });
  const pointerRef = useRef<PointerField>({ active: false, x: 0, y: 0, polarity, strength: 0 });

  const getEngine = () => (engineRef.current ??= createOrbitEngine(42, PARTICLE_COUNT));
  useImperativeHandle(ref, () => ({ injectChaos: (s) => getEngine().injectChaos(s) }));
  useEffect(() => { pausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => { pointerRef.current = { ...pointerRef.current, polarity }; }, [polarity]);
  useEffect(() => {
    const changed = paramsRef.current !== params;
    paramsRef.current = params;
    if (changed && pausedRef.current) {
      const engine = getEngine();
      for (let k = 0; k < 24; k++) engine.step(1 / 60, params, pointerRef.current);
    }
    drawRef.current?.();
  }, [params]);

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
    const sxy = new Float32Array(PARTICLE_COUNT * 2);
    const sr = new Float32Array(PARTICLE_COUNT);

    const draw = () => {
      const { w, h, dpr } = sizeRef.current;
      if (w <= 0 || h <= 0) return;
      const cur = paramsRef.current;
      const snap = engine.snapshot();
      const { count, positions: pos, bands } = snap;
      const compact = h < 260, cx = w * 0.5, cy = h * 0.5, sc = compact ? h * 0.46 : h * 0.5;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      ctx.save();
      ctx.lineWidth = 1;
      if (cur.mode === 'slop') {
        const rx = Math.min(w * 0.44, 0.78 * sc), ry = Math.min(h * 0.42, 0.78 * sc);
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)'; ctx.setLineDash([6, 5]); ctx.strokeRect(cx - rx, cy - ry, rx * 2, ry * 2);
      } else if (cur.mode === 'glyph') {
        const rx = Math.min(w * 0.44, 1.38 * sc), ry = Math.min(h * 0.39, 0.72 * sc), t = compact ? 9 : 13;
        ctx.strokeStyle = 'rgba(216,224,236,0.14)';
        ctx.beginPath();
        ctx.moveTo(cx - rx, cy - ry + t); ctx.lineTo(cx - rx, cy - ry); ctx.lineTo(cx - rx + t, cy - ry);
        ctx.moveTo(cx + rx - t, cy - ry); ctx.lineTo(cx + rx, cy - ry); ctx.lineTo(cx + rx, cy - ry + t);
        ctx.moveTo(cx - rx, cy + ry - t); ctx.lineTo(cx - rx, cy + ry); ctx.lineTo(cx - rx + t, cy + ry);
        ctx.moveTo(cx + rx - t, cy + ry); ctx.lineTo(cx + rx, cy + ry); ctx.lineTo(cx + rx, cy + ry - t);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(216,224,236,0.07)';
        ctx.beginPath(); ctx.moveTo(cx - 8, cy); ctx.lineTo(cx + 8, cy); ctx.moveTo(cx, cy - 8); ctx.lineTo(cx, cy + 8); ctx.stroke();
      } else {
        for (let i = 0; i < RINGS.length; i++) {
          ctx.beginPath(); ctx.arc(cx, cy, (RINGS[i] ?? 0.78) * sc, 0, TAU);
          ctx.strokeStyle = i === 3 ? 'rgba(216,224,236,0.09)' : 'rgba(216,224,236,0.05)'; ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(216,224,236,0.08)';
        ctx.beginPath(); ctx.moveTo(cx - 10, cy); ctx.lineTo(cx + 10, cy); ctx.moveTo(cx, cy - 10); ctx.lineTo(cx, cy + 10); ctx.stroke();
      }
      ctx.restore();

      const isGlyph = cur.mode === 'glyph', isSlop = cur.mode === 'slop';
      const baseR = compact ? (isGlyph ? 1.45 : 1.55) : (isGlyph ? 1.75 : 1.9), maxR = isGlyph ? 3.3 : 3.7;
      for (let i = 0; i < count; i++) {
        sxy[i * 2] = cx + (pos[i * 2] ?? 0) * sc; sxy[i * 2 + 1] = cy + (pos[i * 2 + 1] ?? 0) * sc;
        const rawR = baseR + (snap.speeds[i] ?? 0) * 0.75; sr[i] = rawR < maxR ? rawR : maxR;
      }

      const linkDist = isGlyph ? 0.145 : isSlop ? 0.30 : cur.mode === 'resonance' ? 0.27 : 0.23;
      const linkSq = linkDist * linkDist, nearSq = linkSq * 0.42;
      ctx.lineWidth = isSlop ? 1.15 : isGlyph ? 1.0 : 0.85;
      // 2 batched stroke passes (near + outer links; zero sqrt, zero string allocs)
      for (let pass = 0; pass < 2; pass++) {
        ctx.strokeStyle = pass === 0 ? (isSlop ? 'rgba(217,70,239,0.26)' : isGlyph ? 'rgba(214,226,240,0.26)' : 'rgba(214,226,240,0.18)') : (isSlop ? 'rgba(56,189,248,0.15)' : isGlyph ? 'rgba(214,226,240,0.11)' : 'rgba(214,226,240,0.08)');
        ctx.beginPath();
        for (let i = 0; i < count; i++) {
          const i2 = i * 2, x1 = pos[i2] ?? 0, y1 = pos[i2 + 1] ?? 0, sx1 = sxy[i2] ?? 0, sy1 = sxy[i2 + 1] ?? 0;
          for (let j = i + 1; j < count; j++) {
            const j2 = j * 2, dx = x1 - (pos[j2] ?? 0), dy = y1 - (pos[j2 + 1] ?? 0), dSq = dx * dx + dy * dy;
            if (pass === 0 ? dSq >= nearSq : (dSq < nearSq || dSq >= linkSq)) continue;
            ctx.moveTo(sx1, sy1); ctx.lineTo(sxy[j2] ?? 0, sxy[j2 + 1] ?? 0);
          }
        }
        ctx.stroke();
      }

      // 6 batched fill passes (3 color bands x [halo, core])
      const haloMult = isGlyph ? 2.75 : 3.1;
      for (let band = 0; band < 3; band++) {
        ctx.fillStyle = cur.palette[band] ?? cur.palette[0];
        for (let p = 0; p < 2; p++) {
          ctx.globalAlpha = p === 0 ? 0.16 : 0.92;
          const mult = p === 0 ? haloMult : 1;
          ctx.beginPath();
          for (let i = 0; i < count; i++) {
            if (bands[i] !== band) continue;
            const sx = sxy[i * 2] ?? 0, sy = sxy[i * 2 + 1] ?? 0, r = (sr[i] ?? 1.7) * mult;
            ctx.moveTo(sx + r, sy); ctx.arc(sx, sy, r, 0, TAU);
          }
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      const ptr = pointerRef.current;
      if (ptr.active) {
        ctx.save();
        ctx.strokeStyle = ptr.polarity === 1 ? 'rgba(125,211,252,0.45)' : 'rgba(251,146,60,0.5)'; ctx.lineWidth = 1.2;
        if (ptr.polarity === -1) ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.arc(cx + ptr.x * sc, cy + ptr.y * sc, 18, 0, TAU); ctx.stroke();
        ctx.restore();
      }
    };
    drawRef.current = draw;

    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.floor(rect.width)), h = Math.max(1, Math.floor(rect.height)), dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      sizeRef.current = { w, h, dpr };
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      engine.setAspect(w / h); draw();
    };
    const ro = new ResizeObserver(syncSize);
    ro.observe(canvas); syncSize();

    let rafId = 0, lastTs = 0;
    const tick = (ts: number) => {
      if (!isActive || isPaused || document.hidden) { rafId = 0; return; }
      const dt = lastTs > 0 ? (ts - lastTs) / 1000 : 1 / 60;
      lastTs = ts;
      const base = paramsRef.current;
      engine.step(dt, reducedRef.current ? { ...base, speedScale: Math.min(base.speedScale, 0.25) } : base, pointerRef.current);
      draw(); rafId = requestAnimationFrame(tick);
    };
    const start = () => { if (isActive && !isPaused && !document.hidden && rafId === 0) { lastTs = 0; rafId = requestAnimationFrame(tick); } };
    const onVis = () => { if (document.hidden && rafId !== 0) { cancelAnimationFrame(rafId); rafId = 0; } else start(); };
    document.addEventListener('visibilitychange', onVis); start();
    return () => { drawRef.current = null; ro.disconnect(); document.removeEventListener('visibilitychange', onVis); if (rafId !== 0) cancelAnimationFrame(rafId); };
  }, [isActive, isPaused]);

  const setPointer = (e: ReactPointerEvent<HTMLCanvasElement>, active: boolean, strength: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const compact = rect.height < 260, cy = rect.height * 0.5, sc = Math.max(1, compact ? rect.height * 0.46 : rect.height * 0.5);
    pointerRef.current = { active, polarity, strength, x: (e.clientX - rect.left - rect.width * 0.5) / sc, y: (e.clientY - rect.top - cy) / sc };
  };

  return (
    <canvas
      ref={canvasRef} aria-label="Интерактивная физическая сцена логотипа роя" role="img"
      className="block h-full w-full touch-none select-none cursor-crosshair"
      onPointerMove={(e) => setPointer(e, true, e.buttons > 0 ? 1.35 : 0.72)}
      onPointerDown={(e) => setPointer(e, true, 1.35)} onPointerUp={(e) => setPointer(e, true, 0.72)}
      onPointerLeave={(e) => setPointer(e, false, 0)} onPointerCancel={(e) => setPointer(e, false, 0)}
    />
  );
}
