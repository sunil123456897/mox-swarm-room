import {
  useEffect,
  useImperativeHandle,
  useRef,
  type PointerEvent as ReactPointerEvent,
  type Ref,
} from 'react';
import { createOrbitEngine } from '../core/orbitEngine';
import type { OrbitEngine, OrbitParams, PointerField } from '../core/types';
import { exportLogoPng, exportLogoSvg } from '../lib/exportLogo';

export interface OrbitCanvasHandle {
  injectChaos(strength: number): number;
  exportPng(transparent?: boolean): void;
  exportSvg(): void;
}
export interface OrbitCanvasProps {
  params: OrbitParams;
  isActive: boolean;
  isPaused: boolean;
  polarity: 1 | -1;
  onRipple?: () => void;
  ref?: Ref<OrbitCanvasHandle>;
}
interface ShockRing {
  active: boolean;
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
}

const PARTICLE_COUNT = 104;
const MAX_PAIRS = (PARTICLE_COUNT * (PARTICLE_COUNT - 1)) / 2;
const TAU = Math.PI * 2;
const RINGS = [0.26, 0.48, 0.68, 0.78] as const;

function buildGlowSprites(palette: readonly [string, string, string]): HTMLCanvasElement[] {
  return [palette[0], palette[1], palette[2], '#f0fdfa'].map((color, idx) => {
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 32;
    const sctx = c.getContext('2d');
    if (!sctx) return c;
    const g = sctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, idx === 3 ? 'rgba(255,255,255,0.52)' : 'rgba(255,255,255,0.5)');
    g.addColorStop(0.45, idx === 3 ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.14)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    sctx.fillStyle = g;
    sctx.fillRect(0, 0, 32, 32);
    sctx.globalCompositeOperation = 'source-in';
    sctx.fillStyle = color;
    sctx.fillRect(0, 0, 32, 32);
    return c;
  });
}

function drawGuides(
  ctx: CanvasRenderingContext2D,
  mode: OrbitParams['mode'],
  w: number,
  h: number,
  cx: number,
  cy: number,
  sc: number,
  compact: boolean,
) {
  ctx.save();
  ctx.lineWidth = 1;
  if (mode === 'slop') {
    const rx = Math.min(w * 0.44, 0.78 * sc);
    const ry = Math.min(h * 0.42, 0.78 * sc);
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
    ctx.setLineDash([6, 5]);
    ctx.strokeRect(cx - rx, cy - ry, rx * 2, ry * 2);
  } else if (mode === 'glyph') {
    const rx = Math.min(w * 0.44, 1.38 * sc);
    const ry = Math.min(h * 0.39, 0.72 * sc);
    const t = compact ? 9 : 13;
    ctx.strokeStyle = 'rgba(216,224,236,0.14)';
    ctx.beginPath();
    ctx.moveTo(cx - rx, cy - ry + t);
    ctx.lineTo(cx - rx, cy - ry);
    ctx.lineTo(cx - rx + t, cy - ry);
    ctx.moveTo(cx + rx - t, cy - ry);
    ctx.lineTo(cx + rx, cy - ry);
    ctx.lineTo(cx + rx, cy - ry + t);
    ctx.moveTo(cx - rx, cy + ry - t);
    ctx.lineTo(cx - rx, cy + ry);
    ctx.lineTo(cx - rx + t, cy + ry);
    ctx.moveTo(cx + rx - t, cy + ry);
    ctx.lineTo(cx + rx, cy + ry);
    ctx.lineTo(cx + rx, cy + ry - t);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(216,224,236,0.07)';
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy);
    ctx.lineTo(cx + 8, cy);
    ctx.moveTo(cx, cy - 8);
    ctx.lineTo(cx, cy + 8);
    ctx.stroke();
  } else {
    for (let i = 0; i < RINGS.length; i++) {
      ctx.beginPath();
      ctx.arc(cx, cy, (RINGS[i] ?? 0.78) * sc, 0, TAU);
      ctx.strokeStyle = i === 3 ? 'rgba(216,224,236,0.09)' : 'rgba(216,224,236,0.05)';
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(216,224,236,0.08)';
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy);
    ctx.lineTo(cx + 10, cy);
    ctx.moveTo(cx, cy - 10);
    ctx.lineTo(cx, cy + 10);
    ctx.stroke();
  }
  ctx.restore();
}

const exportSlug = (p: OrbitParams): string =>
  (p.shape || p.mode)
    .toLowerCase()
    .replace(/[^a-z0-9а-яё]+/gi, '-')
    .replace(/^-|-$/g, '') || 'mox';
const makeRings = (): ShockRing[] =>
  [0, 1, 2].map(() => ({ active: false, x: 0, y: 0, r: 0, maxR: 0.8, alpha: 0 }));

export function OrbitCanvas({
  params,
  isActive,
  isPaused,
  polarity,
  onRipple,
  ref,
}: OrbitCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<OrbitEngine | null>(null);
  const paramsRef = useRef<OrbitParams>(params);
  const pausedRef = useRef(isPaused);
  const drawRef = useRef<(() => void) | null>(null);
  const onRippleRef = useRef(onRipple);
  const reducedRef = useRef(false);
  const sizeRef = useRef({ w: 0, h: 0, dpr: 1 });
  const pointerRef = useRef<PointerField>({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    polarity,
    strength: 0,
  });
  const lastPtrRef = useRef({ x: 0, y: 0, ts: 0 });
  const ringIdxRef = useRef(0);
  const ringsRef = useRef<ShockRing[]>(makeRings());

  const getEngine = () => (engineRef.current ??= createOrbitEngine(42, PARTICLE_COUNT));
  const spawnRing = (x: number, y: number, maxR: number) => {
    const slot = ringsRef.current[ringIdxRef.current];
    ringIdxRef.current = (ringIdxRef.current + 1) % ringsRef.current.length;
    if (slot) Object.assign(slot, { active: true, x, y, r: 0.04, maxR, alpha: 0.7 });
  };

  useEffect(() => {
    onRippleRef.current = onRipple;
  }, [onRipple]);
  useEffect(() => {
    pausedRef.current = isPaused;
  }, [isPaused]);
  useEffect(() => {
    pointerRef.current = { ...pointerRef.current, polarity };
  }, [polarity]);

  useImperativeHandle(ref, () => ({
    injectChaos: (s) => {
      spawnRing(0, 0, Math.min(1.15, 0.7 + s * 0.28));
      const e = getEngine().injectChaos(s);
      if (pausedRef.current) drawRef.current?.();
      return e;
    },
    exportPng: (transparent = false) =>
      exportLogoPng(
        paramsRef.current.shape || 'MOX',
        paramsRef.current.palette,
        `mox-${exportSlug(paramsRef.current)}.png`,
        transparent,
      ),
    exportSvg: () =>
      exportLogoSvg(
        paramsRef.current.shape || 'MOX',
        paramsRef.current.palette,
        1200,
        675,
        `mox-${exportSlug(paramsRef.current)}.svg`,
      ),
  }));

  useEffect(() => {
    const changed = paramsRef.current !== params;
    paramsRef.current = params;
    if (changed && pausedRef.current) {
      const eng = getEngine();
      for (let k = 0; k < 24; k++) eng.step(1 / 60, params, pointerRef.current);
    }
    drawRef.current?.();
  }, [params]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedRef.current = mq.matches;
    const onChange = (e: MediaQueryListEvent) => {
      reducedRef.current = e.matches;
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const engine = getEngine();
    const sxy = new Float32Array(PARTICLE_COUNT * 2);
    const prevPos = new Float32Array(PARTICLE_COUNT * 2);
    const sr = new Float32Array(PARTICLE_COUNT);
    const nearBuf = new Float32Array(MAX_PAIRS * 4);
    const outerBuf = new Float32Array(MAX_PAIRS * 4);
    prevPos.set(engine.snapshot().positions);
    let hasPrev = false;
    let paletteKey = '';
    let sprites: HTMLCanvasElement[] = [];

    const strokeBuf = (buf: Float32Array, len: number, style: string) => {
      if (len === 0) return;
      ctx.strokeStyle = style;
      ctx.beginPath();
      for (let k = 0; k < len; k += 4) {
        ctx.moveTo(buf[k] ?? 0, buf[k + 1] ?? 0);
        ctx.lineTo(buf[k + 2] ?? 0, buf[k + 3] ?? 0);
      }
      ctx.stroke();
    };

    const draw = () => {
      const { w, h, dpr } = sizeRef.current;
      if (w <= 0 || h <= 0) return;
      const cur = paramsRef.current;
      const nextKey = cur.palette.join('|');
      if (nextKey !== paletteKey) {
        paletteKey = nextKey;
        sprites = buildGlowSprites(cur.palette);
      }

      const { count, positions: pos, speeds, bands, glyphIds } = engine.snapshot();
      const compact = h < 260,
        cx = w * 0.5,
        cy = h * 0.5,
        sc = compact ? h * 0.46 : h * 0.5;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      drawGuides(ctx, cur.mode, w, h, cx, cy, sc, compact);

      const isGlyph = cur.mode === 'glyph',
        isSlop = cur.mode === 'slop';
      const baseR = compact ? (isGlyph ? 1.45 : 1.55) : isGlyph ? 1.75 : 1.9;
      const maxR = isGlyph ? 3.3 : 3.7;
      for (let i = 0; i < count; i++) {
        sxy[i * 2] = cx + (pos[i * 2] ?? 0) * sc;
        sxy[i * 2 + 1] = cy + (pos[i * 2 + 1] ?? 0) * sc;
        sr[i] = Math.min(maxR, baseR + (speeds[i] ?? 0) * (isGlyph ? 0.8 : 0.75));
      }

      const linkDist = isGlyph ? 0.145 : isSlop ? 0.3 : cur.mode === 'resonance' ? 0.27 : 0.23;
      const linkSq = linkDist * linkDist,
        nearSq = linkSq * 0.42;
      let nearLen = 0,
        outerLen = 0;
      for (let i = 0; i < count; i++) {
        const i2 = i * 2,
          x1 = pos[i2] ?? 0,
          y1 = pos[i2 + 1] ?? 0,
          sx1 = sxy[i2] ?? 0,
          sy1 = sxy[i2 + 1] ?? 0,
          gid = glyphIds[i];
        for (let j = i + 1; j < count; j++) {
          if (isGlyph && gid !== glyphIds[j]) continue;
          const j2 = j * 2,
            dx = x1 - (pos[j2] ?? 0),
            dy = y1 - (pos[j2 + 1] ?? 0),
            dSq = dx * dx + dy * dy;
          if (dSq >= linkSq) continue;
          if (dSq < nearSq) {
            nearBuf[nearLen++] = sx1;
            nearBuf[nearLen++] = sy1;
            nearBuf[nearLen++] = sxy[j2] ?? 0;
            nearBuf[nearLen++] = sxy[j2 + 1] ?? 0;
          } else {
            outerBuf[outerLen++] = sx1;
            outerBuf[outerLen++] = sy1;
            outerBuf[outerLen++] = sxy[j2] ?? 0;
            outerBuf[outerLen++] = sxy[j2 + 1] ?? 0;
          }
        }
      }
      ctx.lineWidth = isSlop ? 1.15 : isGlyph ? 1.0 : 0.85;
      strokeBuf(
        nearBuf,
        nearLen,
        isSlop
          ? 'rgba(217,70,239,0.28)'
          : isGlyph
            ? 'rgba(185,243,236,0.26)'
            : 'rgba(214,226,240,0.19)',
      );
      strokeBuf(
        outerBuf,
        outerLen,
        isSlop
          ? 'rgba(56,189,248,0.15)'
          : isGlyph
            ? 'rgba(128,227,215,0.10)'
            : 'rgba(214,226,240,0.08)',
      );

      if (hasPrev && !pausedRef.current) {
        const minSpd = isGlyph ? 0.42 : 0.35;
        ctx.strokeStyle = isSlop ? 'rgba(244,114,182,0.34)' : 'rgba(128,227,215,0.34)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let i = 0; i < count; i++) {
          if ((speeds[i] ?? 0) <= minSpd) continue;
          const i2 = i * 2,
            sx = sxy[i2] ?? 0,
            sy = sxy[i2 + 1] ?? 0;
          const px = cx + (prevPos[i2] ?? 0) * sc,
            py = cy + (prevPos[i2 + 1] ?? 0) * sc;
          const ds = (sx - px) * (sx - px) + (sy - py) * (sy - py);
          if (ds > 0.5 && ds < 1600) {
            ctx.moveTo(px, py);
            ctx.lineTo(sx, sy);
          }
        }
        ctx.stroke();
      }

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glowMult = isGlyph ? 2.65 : 3.2;
      const sparkMin = isGlyph ? 0.72 : 1.15;
      for (let i = 0; i < count; i++) {
        const spr = sprites[bands[i] ?? 0] ?? sprites[0];
        if (!spr) continue;
        const spd = speeds[i] ?? 0,
          gR = (sr[i] ?? 1.7) * glowMult,
          sx = sxy[i * 2] ?? 0,
          sy = sxy[i * 2 + 1] ?? 0;
        ctx.drawImage(spr, sx - gR, sy - gR, gR * 2, gR * 2);
        if (spd > sparkMin && sprites[3]) {
          const spark = isGlyph ? Math.min(0.88, 0.52 + (spd - sparkMin) * 0.32) : 0.65;
          ctx.drawImage(
            sprites[3],
            sx - gR * spark,
            sy - gR * spark,
            gR * spark * 2,
            gR * spark * 2,
          );
        }
      }
      ctx.restore();

      for (let band = 0; band < 3; band++) {
        ctx.fillStyle = cur.palette[band] ?? cur.palette[0];
        ctx.globalAlpha = 0.94;
        ctx.beginPath();
        for (let i = 0; i < count; i++) {
          if (bands[i] !== band) continue;
          const sx = sxy[i * 2] ?? 0,
            sy = sxy[i * 2 + 1] ?? 0,
            r = sr[i] ?? 1.7;
          ctx.moveTo(sx + r, sy);
          ctx.arc(sx, sy, r, 0, TAU);
        }
        ctx.fill();
      }
      if (isGlyph) {
        ctx.fillStyle = '#e6fbf8';
        ctx.globalAlpha = 0.75;
        ctx.beginPath();
        for (let i = 0; i < count; i++) {
          if ((speeds[i] ?? 0) <= 0.88) continue;
          const sx = sxy[i * 2] ?? 0,
            sy = sxy[i * 2 + 1] ?? 0,
            r = (sr[i] ?? 1.7) * 0.68;
          ctx.moveTo(sx + r, sy);
          ctx.arc(sx, sy, r, 0, TAU);
        }
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      for (const ring of ringsRef.current) {
        if (!ring.active) continue;
        ctx.save();
        ctx.globalAlpha = ring.alpha;
        ctx.strokeStyle = cur.palette[0];
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(cx + ring.x * sc, cy + ring.y * sc, ring.r * sc, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
      const ptr = pointerRef.current;
      if (ptr.active) {
        ctx.save();
        ctx.strokeStyle = ptr.polarity === 1 ? 'rgba(128,227,215,0.5)' : 'rgba(251,146,60,0.55)';
        ctx.lineWidth = 1.2;
        if (ptr.polarity === -1) ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(cx + ptr.x * sc, cy + ptr.y * sc, 18, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
    };
    drawRef.current = draw;

    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.floor(rect.width)),
        h = Math.max(1, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      sizeRef.current = { w, h, dpr };
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      engine.setAspect(w / h);
      draw();
    };
    const ro = new ResizeObserver(syncSize);
    ro.observe(canvas);
    syncSize();

    let rafId = 0,
      lastTs = 0;
    const tick = (ts: number) => {
      if (!isActive || isPaused || document.hidden) {
        rafId = 0;
        return;
      }
      const dt = lastTs > 0 ? Math.min(0.05, (ts - lastTs) / 1000) : 1 / 60;
      lastTs = ts;
      prevPos.set(engine.snapshot().positions);
      hasPrev = true;
      const base = paramsRef.current;
      engine.step(
        dt,
        reducedRef.current ? { ...base, speedScale: Math.min(base.speedScale, 0.25) } : base,
        pointerRef.current,
      );
      if (pointerRef.current.vx || pointerRef.current.vy) {
        pointerRef.current = {
          ...pointerRef.current,
          vx: (pointerRef.current.vx ?? 0) * 0.84,
          vy: (pointerRef.current.vy ?? 0) * 0.84,
        };
      }
      for (const ring of ringsRef.current) {
        if (!ring.active) continue;
        ring.r += (ring.maxR - ring.r) * Math.min(1, dt * 6.5) + dt * 0.32;
        ring.alpha = Math.max(0, (1 - ring.r / ring.maxR) * 0.7);
        if (ring.r >= ring.maxR) ring.active = false;
      }
      draw();
      rafId = requestAnimationFrame(tick);
    };
    const start = () => {
      if (isActive && !isPaused && !document.hidden && rafId === 0) {
        lastTs = 0;
        rafId = requestAnimationFrame(tick);
      }
    };
    const onVis = () => {
      if (document.hidden && rafId !== 0) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else start();
    };
    document.addEventListener('visibilitychange', onVis);
    start();
    return () => {
      drawRef.current = null;
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      if (rafId !== 0) cancelAnimationFrame(rafId);
    };
  }, [isActive, isPaused]);

  const setPointer = (
    e: ReactPointerEvent<HTMLCanvasElement>,
    active: boolean,
    strength: number,
    pulse = false,
  ) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const sc = Math.max(1, rect.height < 260 ? rect.height * 0.46 : rect.height * 0.5);
    const x = (e.clientX - rect.left - rect.width * 0.5) / sc;
    const y = (e.clientY - rect.top - rect.height * 0.5) / sc;
    const now = performance.now(),
      prev = lastPtrRef.current,
      dt = Math.max(0.008, (now - prev.ts) / 1000);
    const rvx = active && prev.ts > 0 ? Math.max(-6, Math.min(6, (x - prev.x) / dt)) : 0;
    const rvy = active && prev.ts > 0 ? Math.max(-6, Math.min(6, (y - prev.y) / dt)) : 0;
    lastPtrRef.current = { x, y, ts: active ? now : 0 };
    pointerRef.current = {
      active,
      polarity,
      strength,
      x,
      y,
      vx: active ? (pointerRef.current.vx ?? 0) * 0.65 + rvx * 0.35 : 0,
      vy: active ? (pointerRef.current.vy ?? 0) * 0.65 + rvy * 0.35 : 0,
    };
    if (pulse) {
      getEngine().pulseAt(x, y, 0.75);
      spawnRing(x, y, 0.55);
      onRippleRef.current?.();
    }
  };

  return (
    <canvas
      ref={canvasRef}
      aria-label="Интерактивная физическая сцена логотипа роя"
      role="img"
      className="block h-full w-full touch-none select-none cursor-crosshair"
      onPointerMove={(e) => setPointer(e, true, e.buttons > 0 ? 1.35 : 0.72)}
      onPointerDown={(e) => setPointer(e, true, 1.35, true)}
      onPointerUp={(e) => setPointer(e, true, 0.72)}
      onPointerLeave={(e) => setPointer(e, false, 0)}
      onPointerCancel={(e) => setPointer(e, false, 0)}
    />
  );
}
