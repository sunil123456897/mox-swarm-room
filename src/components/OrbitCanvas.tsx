import {
  useEffect,
  useImperativeHandle,
  useRef,
  type PointerEvent as ReactPointerEvent,
  type Ref,
} from 'react';
import {
  createFourierEngine,
  evalFourierPoint,
  MAX_FOURIER_HARMONICS,
  project3D,
} from '../core/fourierEngine';
import type { Camera3D, FourierEngine, GlyphFourierData, OrbitParams } from '../core/types';
import { exportLogoPng, exportLogoSvg } from '../lib/exportLogo';

export interface OrbitCanvasHandle {
  injectChaos(strength: number): number;
  resetCamera(): void;
  exportPng(transparent?: boolean): void;
  exportSvg(): void;
}

export interface OrbitCanvasProps {
  params: OrbitParams;
  isActive: boolean;
  isPaused: boolean;
  harmonicsOverride?: number | null;
  onRipple?: () => void;
  ref?: Ref<OrbitCanvasHandle>;
}

interface ShockRing {
  active: boolean;
  r: number;
  maxR: number;
  alpha: number;
}

const TAU = Math.PI * 2;
const BASE_YAW = -0.24;
const BASE_PITCH = 0.14;
const FOCAL = 3.5;
const ELLIPSE_STEPS = 20;

const exportSlug = (p: OrbitParams): string =>
  (p.shape || p.mode)
    .toLowerCase()
    .replace(/[^a-z0-9а-яё]+/gi, '-')
    .replace(/^-|-$/g, '') || 'mox';

const makeRings = (): ShockRing[] =>
  [0, 1, 2].map(() => ({ active: false, r: 0, maxR: 0.9, alpha: 0 }));

function drawFrameGuides(
  ctx: CanvasRenderingContext2D,
  isSlop: boolean,
  w: number,
  h: number,
  cx: number,
  cy: number,
  sc: number,
  compact: boolean,
  cam: Camera3D,
): void {
  ctx.save();
  ctx.lineWidth = 1;
  if (isSlop) {
    const rx = Math.min(w * 0.44, 0.86 * sc);
    const ry = Math.min(h * 0.42, 0.72 * sc);
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
    ctx.setLineDash([6, 5]);
    ctx.strokeRect(cx - rx, cy - ry, rx * 2, ry * 2);
  } else {
    const rx = compact ? w * 0.46 : Math.min(w * 0.44, 1.38 * sc);
    const ry = compact ? h * 0.43 : Math.min(h * 0.39, 0.72 * sc);
    const t = compact ? 9 : 13;
    ctx.strokeStyle = 'rgba(216, 224, 236, 0.13)';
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

    if (!compact) {
      // Subtle 3D floor perspective baseline anchoring the floating logo sculpture
      const fy = 0.66;
      const spanX = Math.min(1.25, (w / Math.max(1, h)) * 0.68);
      ctx.strokeStyle = 'rgba(128, 227, 215, 0.08)';
      ctx.beginPath();
      for (const fz of [-0.22, 0, 0.22]) {
        const a = project3D(-spanX, fy, fz, cam, cx, cy, sc);
        const b = project3D(spanX, fy, fz, cam, cx, cy, sc);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      }
      for (let i = -3; i <= 3; i += 1) {
        const fx = (i / 3) * spanX;
        const a = project3D(fx, fy, -0.22, cam, cx, cy, sc);
        const b = project3D(fx, fy, 0.22, cam, cx, cy, sc);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      }
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawProjectedLoop(
  ctx: CanvasRenderingContext2D,
  xs: Float32Array,
  ys: Float32Array,
  penUp: Uint8Array,
  z: number,
  skipPenUp: boolean,
  cam: Camera3D,
  cx: number,
  cy: number,
  sc: number,
): void {
  const n = xs.length;
  if (n < 2) return;
  ctx.beginPath();
  let penDown = false;
  for (let i = 0; i <= n; i += 1) {
    const idx = i % n;
    const prevIdx = (idx - 1 + n) % n;
    if (skipPenUp && (penUp[idx] === 1 || penUp[prevIdx] === 1)) {
      penDown = false;
      continue;
    }
    const p = project3D(xs[idx] ?? 0, ys[idx] ?? 0, z, cam, cx, cy, sc);
    if (!penDown) {
      ctx.moveTo(p.x, p.y);
      penDown = true;
    } else {
      ctx.lineTo(p.x, p.y);
    }
  }
  ctx.stroke();
}

function drawGlyph3DFourier(
  ctx: CanvasRenderingContext2D,
  glyph: GlyphFourierData,
  phase: number,
  harmonics: number,
  chaosEnergy: number,
  depth: number,
  palette: readonly [string, string, string],
  cam: Camera3D,
  cx: number,
  cy: number,
  sc: number,
  compact: boolean,
  xsBuf: Float32Array,
  ysBuf: Float32Array,
): void {
  const n = glyph.sampleCount;
  const activeH = Math.max(1, Math.min(glyph.terms.length, harmonics));
  const skipPenUp = activeH >= 5;
  const chaosPhase = chaosEnergy * 0.55;

  for (let i = 0; i < n; i += 1) {
    const [fx, fy] = evalFourierPoint(glyph, i / n, activeH, chaosPhase);
    xsBuf[i] = fx;
    ysBuf[i] = fy;
  }

  const zFront = depth + chaosEnergy * 0.08;
  const zBack = -(depth + chaosEnergy * 0.08);

  // 1. Back 3D extruded contour
  ctx.save();
  ctx.strokeStyle = palette[1];
  ctx.globalAlpha = 0.24;
  ctx.lineWidth = compact ? 1.0 : 1.25;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  drawProjectedLoop(ctx, xsBuf, ysBuf, glyph.penUp, zBack, skipPenUp, cam, cx, cy, sc);

  // 2. Subtle 3D extrusion ribs linking front & back planes
  ctx.strokeStyle = palette[0];
  ctx.globalAlpha = 0.14;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  const ribStep = Math.max(8, Math.floor(n / 12));
  for (let i = 0; i < n; i += ribStep) {
    if (skipPenUp && glyph.penUp[i] === 1) continue;
    const x = xsBuf[i] ?? 0;
    const y = ysBuf[i] ?? 0;
    const pf = project3D(x, y, zFront, cam, cx, cy, sc);
    const pb = project3D(x, y, zBack, cam, cx, cy, sc);
    ctx.moveTo(pf.x, pf.y);
    ctx.lineTo(pb.x, pb.y);
  }
  ctx.stroke();

  // 3. Complete front contour at calm base opacity so logo is always readable from frame 1
  ctx.strokeStyle = palette[0];
  ctx.globalAlpha = 0.42;
  ctx.lineWidth = compact ? 1.6 : 2.1;
  drawProjectedLoop(ctx, xsBuf, ysBuf, glyph.penUp, zFront, skipPenUp, cam, cx, cy, sc);

  // 4. Luminous active pen trail (trailing 55% behind the current phase)
  const headIdx = Math.floor((((phase % 1) + 1) % 1) * n);
  const trailLen = Math.floor(n * 0.56);
  const strokeTrail = (lineW: number, alpha: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = lineW;
    ctx.beginPath();
    let penDown = false;
    for (let s = 0; s <= trailLen; s += 1) {
      const idx = (headIdx - trailLen + s + n) % n;
      const prevIdx = (idx - 1 + n) % n;
      if (skipPenUp && (glyph.penUp[idx] === 1 || glyph.penUp[prevIdx] === 1)) {
        penDown = false;
        continue;
      }
      const p = project3D(xsBuf[idx] ?? 0, ysBuf[idx] ?? 0, zFront, cam, cx, cy, sc);
      if (!penDown) {
        ctx.moveTo(p.x, p.y);
        penDown = true;
      } else {
        ctx.lineTo(p.x, p.y);
      }
    }
    ctx.stroke();
  };

  ctx.globalCompositeOperation = 'lighter';
  strokeTrail(compact ? 4.4 : 6.0, 0.2, palette[0]);
  ctx.globalCompositeOperation = 'source-over';
  strokeTrail(compact ? 2.1 : 2.8, 0.96, palette[0]);

  // 5. 3D-projected rotating epicycle circles & articulated vector arms
  const theta = phase * TAU;
  const maxCircles = Math.min(activeH, compact ? 4 : 6);
  let wx = glyph.cx;
  let wy = glyph.cy;

  const jointsX: number[] = [wx];
  const jointsY: number[] = [wy];

  for (let i = 0; i < activeH; i += 1) {
    const term = glyph.terms[i]!;
    const detune = chaosPhase !== 0 ? chaosPhase * ((i % 5) - 2) * 0.42 : 0;
    const angle = term.freq * theta + term.phase + detune;
    const nx = wx + term.amp * Math.cos(angle);
    const ny = wy + term.amp * Math.sin(angle);

    if (i < maxCircles && term.amp * sc >= 3.5) {
      ctx.strokeStyle = palette[1];
      ctx.globalAlpha = Math.max(0.06, 0.22 - i * 0.032);
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      for (let step = 0; step <= ELLIPSE_STEPS; step += 1) {
        const ea = (step / ELLIPSE_STEPS) * TAU;
        const ep = project3D(
          wx + Math.cos(ea) * term.amp,
          wy + Math.sin(ea) * term.amp,
          zFront,
          cam,
          cx,
          cy,
          sc,
        );
        if (step === 0) ctx.moveTo(ep.x, ep.y);
        else ctx.lineTo(ep.x, ep.y);
      }
      ctx.stroke();
    }

    wx = nx;
    wy = ny;
    if (i < maxCircles + 2) {
      jointsX.push(wx);
      jointsY.push(wy);
    }
  }

  // Articulated mechanical arms from glyph center to pen tip
  ctx.strokeStyle = palette[2];
  ctx.globalAlpha = 0.56;
  ctx.lineWidth = compact ? 1.0 : 1.15;
  ctx.beginPath();
  for (let i = 0; i < jointsX.length; i += 1) {
    const jp = project3D(jointsX[i]!, jointsY[i]!, zFront, cam, cx, cy, sc);
    if (i === 0) ctx.moveTo(jp.x, jp.y);
    else ctx.lineTo(jp.x, jp.y);
  }
  const tipProj = project3D(wx, wy, zFront, cam, cx, cy, sc);
  ctx.lineTo(tipProj.x, tipProj.y);
  ctx.stroke();

  // Joint pins
  ctx.fillStyle = palette[2];
  ctx.globalAlpha = 0.65;
  ctx.beginPath();
  for (let i = 0; i < Math.min(jointsX.length, 5); i += 1) {
    const jp = project3D(jointsX[i]!, jointsY[i]!, zFront, cam, cx, cy, sc);
    ctx.moveTo(jp.x + 1.8, jp.y);
    ctx.arc(jp.x, jp.y, 1.8, 0, TAU);
  }
  ctx.fill();

  // Luminous pen tip spark
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = palette[0];
  ctx.globalAlpha = 0.38;
  ctx.beginPath();
  ctx.arc(tipProj.x, tipProj.y, compact ? 6.5 : 9, 0, TAU);
  ctx.fill();

  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#f0fdfa';
  ctx.globalAlpha = 0.98;
  ctx.beginPath();
  ctx.arc(tipProj.x, tipProj.y, compact ? 2.4 : 3.2, 0, TAU);
  ctx.fill();

  ctx.restore();
}

export function OrbitCanvas({
  params,
  isActive,
  isPaused,
  harmonicsOverride = null,
  onRipple,
  ref,
}: OrbitCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<FourierEngine | null>(null);
  const paramsRef = useRef<OrbitParams>(params);
  const harmonicsRef = useRef<number | null>(harmonicsOverride);
  const pausedRef = useRef(isPaused);
  const drawRef = useRef<(() => void) | null>(null);
  const onRippleRef = useRef(onRipple);
  const reducedRef = useRef(false);
  const sizeRef = useRef({ w: 0, h: 0, dpr: 1 });
  const simClockRef = useRef(0);

  // Interactive 3D camera state (user drag offset + smooth inertia + hover parallax)
  const camRef = useRef({
    userYaw: 0,
    userPitch: 0,
    velYaw: 0,
    velPitch: 0,
    hoverYaw: 0,
    hoverPitch: 0,
    dragging: false,
    movedPx: 0,
    lastX: 0,
    lastY: 0,
  });
  const ringIdxRef = useRef(0);
  const ringsRef = useRef<ShockRing[]>(makeRings());

  const getEngine = () => (engineRef.current ??= createFourierEngine(42));
  const getCurrentCamera = (): Camera3D => {
    const c = camRef.current;
    const t = simClockRef.current;
    const driftY = reducedRef.current ? 0 : Math.sin(t * 0.42) * 0.2;
    const driftP = reducedRef.current ? 0 : Math.cos(t * 0.34) * 0.08;
    const yaw = BASE_YAW + c.userYaw + driftY + c.hoverYaw;
    const pitch = Math.max(-0.85, Math.min(0.85, BASE_PITCH + c.userPitch + driftP + c.hoverPitch));
    return { yaw, pitch, focal: FOCAL };
  };

  const spawnRing = (maxR: number) => {
    const slot = ringsRef.current[ringIdxRef.current];
    ringIdxRef.current = (ringIdxRef.current + 1) % ringsRef.current.length;
    if (slot) {
      slot.active = true;
      slot.r = 0.06;
      slot.maxR = maxR;
      slot.alpha = 0.65;
    }
  };

  useEffect(() => {
    onRippleRef.current = onRipple;
  }, [onRipple]);
  useEffect(() => {
    pausedRef.current = isPaused;
  }, [isPaused]);

  useImperativeHandle(ref, () => ({
    injectChaos: (s) => {
      spawnRing(Math.min(1.2, 0.72 + s * 0.28));
      camRef.current.velYaw += 0.55 * s;
      const e = getEngine().injectChaos(s);
      if (pausedRef.current) drawRef.current?.();
      return e;
    },
    resetCamera: () => {
      camRef.current.userYaw = 0;
      camRef.current.userPitch = 0;
      camRef.current.velYaw = 0;
      camRef.current.velPitch = 0;
      drawRef.current?.();
    },
    exportPng: (transparent = false) => {
      const cur = paramsRef.current;
      const cam = getCurrentCamera();
      const activeH = harmonicsRef.current ?? cur.harmonics ?? 36;
      exportLogoPng(cur.shape || 'MOX', cur.palette, `mox-${exportSlug(cur)}.png`, transparent, {
        yaw: cam.yaw,
        pitch: cam.pitch,
        harmonics: activeH,
      });
    },
    exportSvg: () => {
      const cur = paramsRef.current;
      exportLogoSvg(cur.shape || 'MOX', cur.palette, 1200, 675, `mox-${exportSlug(cur)}.svg`);
    },
  }));

  useEffect(() => {
    paramsRef.current = params;
    harmonicsRef.current = harmonicsOverride;
    getEngine().step(0, params);
    drawRef.current?.();
  }, [params, harmonicsOverride]);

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
    const xsBuf = new Float32Array(128);
    const ysBuf = new Float32Array(128);

    const draw = () => {
      const { w, h, dpr } = sizeRef.current;
      if (w <= 0 || h <= 0) return;

      const cur = paramsRef.current;
      const isSlop = cur.mode === 'slop';
      const snap = engine.snapshot();
      const activeH = Math.max(
        1,
        Math.min(MAX_FOURIER_HARMONICS, Math.round(harmonicsRef.current ?? cur.harmonics ?? 36)),
      );
      const compact = h < 220;
      const cx = w * 0.5;
      const cy = h * 0.5;
      const sc = compact ? h * 0.43 : h * 0.52;
      const cam = getCurrentCamera();
      const depth = isSlop ? 0.2 : 0.13;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      drawFrameGuides(ctx, isSlop, w, h, cx, cy, sc, compact, cam);

      const glyphs = engine.getGlyphs(cur.shape || 'MOX');
      for (const glyph of glyphs) {
        drawGlyph3DFourier(
          ctx,
          glyph,
          snap.phase,
          activeH,
          snap.chaosEnergy,
          depth,
          cur.palette,
          cam,
          cx,
          cy,
          sc,
          compact,
          xsBuf,
          ysBuf,
        );
      }

      // 3D shockwave rings on chaos impulse / tap
      for (const ring of ringsRef.current) {
        if (!ring.active) continue;
        ctx.save();
        ctx.globalAlpha = ring.alpha;
        ctx.strokeStyle = cur.palette[0];
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let i = 0; i <= 32; i += 1) {
          const a = (i / 32) * TAU;
          const rp = project3D(Math.cos(a) * ring.r, Math.sin(a) * ring.r, 0, cam, cx, cy, sc);
          if (i === 0) ctx.moveTo(rp.x, rp.y);
          else ctx.lineTo(rp.x, rp.y);
        }
        ctx.stroke();
        ctx.restore();
      }
    };
    drawRef.current = draw;

    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.floor(rect.width));
      const h = Math.max(1, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      sizeRef.current = { w, h, dpr };
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      engine.setAspect(w / h);
      engine.step(0, paramsRef.current);
      draw();
    };
    const ro = new ResizeObserver(syncSize);
    ro.observe(canvas);
    syncSize();

    let rafId = 0;
    let lastTs = 0;
    const tick = (ts: number) => {
      if (!isActive || isPaused || document.hidden) {
        rafId = 0;
        return;
      }
      const dt = lastTs > 0 ? Math.min(0.05, (ts - lastTs) / 1000) : 1 / 60;
      lastTs = ts;
      simClockRef.current += dt;

      const base = paramsRef.current;
      engine.step(
        dt,
        reducedRef.current ? { ...base, speedScale: Math.min(base.speedScale, 0.22) } : base,
      );

      // Apply smooth 3D camera inertia within architectural viewing cone
      const c = camRef.current;
      if (!c.dragging) {
        c.userYaw = Math.max(-0.85, Math.min(0.85, c.userYaw + c.velYaw * dt));
        c.userPitch = Math.max(-0.65, Math.min(0.65, c.userPitch + c.velPitch * dt));
        const decay = Math.exp(-5.5 * dt);
        c.velYaw *= decay;
        c.velPitch *= decay;
      }

      for (const ring of ringsRef.current) {
        if (!ring.active) continue;
        ring.r += (ring.maxR - ring.r) * Math.min(1, dt * 6.5) + dt * 0.32;
        ring.alpha = Math.max(0, (1 - ring.r / ring.maxR) * 0.65);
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
      } else {
        start();
      }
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

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const c = camRef.current;
    c.dragging = true;
    c.movedPx = 0;
    c.lastX = e.clientX;
    c.lastY = e.clientY;
    c.velYaw = 0;
    c.velPitch = 0;
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const c = camRef.current;
    if (c.dragging) {
      const dx = e.clientX - c.lastX;
      const dy = e.clientY - c.lastY;
      c.lastX = e.clientX;
      c.lastY = e.clientY;
      c.movedPx += Math.hypot(dx, dy);
      c.userYaw = Math.max(-0.85, Math.min(0.85, c.userYaw + dx * 0.0045));
      c.userPitch = Math.max(-0.65, Math.min(0.65, c.userPitch + dy * 0.004));
      c.velYaw = dx * 0.032;
      c.velPitch = dy * 0.025;
      if (pausedRef.current) drawRef.current?.();
    } else if (!reducedRef.current) {
      const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
      const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
      c.hoverYaw = nx * 0.24;
      c.hoverPitch = -ny * 0.14;
    }
  };

  const handlePointerEnd = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const c = camRef.current;
    if (!c.dragging) return;
    c.dragging = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (c.movedPx < 6) {
      getEngine().pulseAt(0, 0, 0.75);
      spawnRing(0.68);
      onRippleRef.current?.();
      if (pausedRef.current) drawRef.current?.();
    }
  };

  const handlePointerLeave = () => {
    camRef.current.hoverYaw = 0;
    camRef.current.hoverPitch = 0;
  };

  return (
    <canvas
      ref={canvasRef}
      aria-label="Интерактивная 3D-сцена логотипа на эпициклах Фурье — потяни для вращения"
      role="img"
      className="block h-full w-full touch-none select-none cursor-grab active:cursor-grabbing"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onPointerLeave={handlePointerLeave}
    />
  );
}
