import {
  useEffect,
  useImperativeHandle,
  useRef,
  type PointerEvent as ReactPointerEvent,
  type Ref,
} from 'react';
import {
  createFourierEngine,
  evalFourierPoint3D,
  LOOP_SAMPLES,
  MAX_FOURIER_HARMONICS,
  project3D,
} from '../core/fourierEngine';
import type { Camera3D, FourierEngine, OrbitParams, UnifiedFourierData } from '../core/types';
import { exportLogoPng, exportLogoSvg } from '../lib/exportLogo';

export interface OrbitCanvasHandle {
  injectChaos(strength: number): number;
  resetCamera(): void;
  replayDraw(): void;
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

interface SparkPool {
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly z: Float32Array;
  readonly vx: Float32Array;
  readonly vy: Float32Array;
  readonly vz: Float32Array;
  readonly life: Float32Array;
  cursor: number;
}

const TAU = Math.PI * 2;
const BASE_YAW = -0.36;
const BASE_PITCH = 0.24;
const FOCAL = 3.6;
const FLOOR_Y = 0.64;
const RING_STEPS = 28;
const SPARK_COUNT = 24;

const exportSlug = (p: OrbitParams): string =>
  (p.shape || p.mode)
    .toLowerCase()
    .replace(/[^a-z0-9а-яё]+/gi, '-')
    .replace(/^-|-$/g, '') || 'mox';

const makeRings = (): ShockRing[] =>
  [0, 1, 2].map(() => ({ active: false, r: 0, maxR: 0.95, alpha: 0 }));

const makeSparks = (): SparkPool => ({
  x: new Float32Array(SPARK_COUNT),
  y: new Float32Array(SPARK_COUNT),
  z: new Float32Array(SPARK_COUNT),
  vx: new Float32Array(SPARK_COUNT),
  vy: new Float32Array(SPARK_COUNT),
  vz: new Float32Array(SPARK_COUNT),
  life: new Float32Array(SPARK_COUNT),
  cursor: 0,
});

function drawStudioStage(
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
    const mx = Math.max(14, Math.round(w * 0.04));
    const my = Math.max(12, Math.round(h * 0.05));
    const t = compact ? 9 : 13;
    ctx.strokeStyle = 'rgba(216, 224, 236, 0.13)';
    ctx.beginPath();
    ctx.moveTo(mx, my + t);
    ctx.lineTo(mx, my);
    ctx.lineTo(mx + t, my);
    ctx.moveTo(w - mx - t, my);
    ctx.lineTo(w - mx, my);
    ctx.lineTo(w - mx, my + t);
    ctx.moveTo(mx, h - my - t);
    ctx.lineTo(mx, h - my);
    ctx.lineTo(mx + t, h - my);
    ctx.moveTo(w - mx - t, h - my);
    ctx.lineTo(w - mx, h - my);
    ctx.lineTo(w - mx, h - my - t);
    ctx.stroke();

    if (!compact) {
      // Crisp perspective dark-glass studio floor grid with radial edge fade
      const spanX = Math.min(1.45, (w / Math.max(1, h)) * 0.78);
      const spanZ = 0.58;
      const floorCenter = project3D(0, FLOOR_Y, 0, cam, cx, cy, sc);
      const gridGrad = ctx.createRadialGradient(
        floorCenter.x,
        floorCenter.y,
        sc * 0.1,
        floorCenter.x,
        floorCenter.y,
        Math.max(w * 0.44, sc * 1.3),
      );
      gridGrad.addColorStop(0, 'rgba(128, 227, 215, 0.16)');
      gridGrad.addColorStop(0.65, 'rgba(128, 227, 215, 0.08)');
      gridGrad.addColorStop(1, 'rgba(128, 227, 215, 0)');
      ctx.strokeStyle = gridGrad;
      ctx.beginPath();
      for (let i = -2; i <= 2; i += 1) {
        const fz = (i / 2) * spanZ;
        const a = project3D(-spanX, FLOOR_Y, fz, cam, cx, cy, sc);
        const b = project3D(spanX, FLOOR_Y, fz, cam, cx, cy, sc);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      }
      for (let i = -4; i <= 4; i += 1) {
        const fx = (i / 4) * spanX;
        const a = project3D(fx, FLOOR_Y, -spanZ, cam, cx, cy, sc);
        const b = project3D(fx, FLOOR_Y, spanZ, cam, cx, cy, sc);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      }
      ctx.stroke();
    }
  }
  ctx.restore();
}

function strokeDepthRange(
  ctx: CanvasRenderingContext2D,
  xs: Float32Array,
  ys: Float32Array,
  zs: Float32Array,
  penUp: Uint8Array,
  startStep: number,
  endStep: number,
  n: number,
  skipPenUp: boolean,
  cam: Camera3D,
  cx: number,
  cy: number,
  sc: number,
  colorFar: string,
  colorNear: string,
  widthBase: number,
  alphaBase: number,
): void {
  if (endStep <= startStep) return;

  const renderBucket = (wantNear: boolean, color: string, lineW: number, alpha: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = lineW;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    let penDown = false;

    for (let s = startStep; s <= endStep; s += 1) {
      const idx = ((s % n) + n) % n;
      if (skipPenUp && penUp[idx] === 1) {
        penDown = false;
        continue;
      }
      const p = project3D(xs[idx] ?? 0, ys[idx] ?? 0, zs[idx] ?? 0, cam, cx, cy, sc);
      const isNear = p.z <= 0.04;
      if (isNear !== wantNear) {
        if (penDown) {
          ctx.lineTo(p.x, p.y);
          penDown = false;
        }
        continue;
      }
      if (!penDown) {
        ctx.moveTo(p.x, p.y);
        penDown = true;
      } else {
        ctx.lineTo(p.x, p.y);
      }
    }
    ctx.stroke();
  };

  renderBucket(false, colorFar, widthBase * 0.78, alphaBase * 0.62);
  renderBucket(true, colorNear, widthBase * 1.04, alphaBase);
}

function drawFloorReflection(
  ctx: CanvasRenderingContext2D,
  xs: Float32Array,
  ys: Float32Array,
  zs: Float32Array,
  penUp: Uint8Array,
  maxStep: number,
  n: number,
  skipPenUp: boolean,
  palette: readonly [string, string, string],
  cam: Camera3D,
  cx: number,
  cy: number,
  sc: number,
): void {
  if (maxStep < 2) return;
  const floorTop = project3D(0, FLOOR_Y, 0, cam, cx, cy, sc).y;
  const reflGrad = ctx.createLinearGradient(0, floorTop, 0, floorTop + sc * 0.42);
  reflGrad.addColorStop(0, palette[0]);
  reflGrad.addColorStop(1, 'rgba(11, 14, 20, 0)');

  ctx.save();
  ctx.strokeStyle = reflGrad;
  ctx.globalAlpha = 0.14;
  ctx.lineWidth = 2.0;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  let penDown = false;
  for (let s = 0; s <= maxStep; s += 1) {
    const idx = ((s % n) + n) % n;
    if (skipPenUp && penUp[idx] === 1) {
      penDown = false;
      continue;
    }
    const yOrig = ys[idx] ?? 0;
    const yRefl = FLOOR_Y + (FLOOR_Y - yOrig) * 0.3;
    const p = project3D(xs[idx] ?? 0, yRefl, zs[idx] ?? 0, cam, cx, cy, sc);
    if (!penDown) {
      ctx.moveTo(p.x, p.y);
      penDown = true;
    } else {
      ctx.lineTo(p.x, p.y);
    }
  }
  ctx.stroke();
  ctx.restore();
}

function drawUnifiedAstrolabe(
  ctx: CanvasRenderingContext2D,
  curve: UnifiedFourierData,
  xs: Float32Array,
  ys: Float32Array,
  zs: Float32Array,
  phase: number,
  drawProgress: number,
  activeH: number,
  chaosEnergy: number,
  palette: readonly [string, string, string],
  cam: Camera3D,
  cx: number,
  cy: number,
  sc: number,
  compact: boolean,
  sparks: SparkPool,
  emitSparks: boolean,
): void {
  const n = curve.sampleCount;
  const skipPenUp = activeH >= 7;
  const chaosPhase = chaosEnergy * 0.55;
  const headIdx = Math.floor((((phase % 1) + 1) % 1) * n);
  const completed = drawProgress >= 0.999;
  const drawnEnd = completed ? n : Math.max(1, Math.floor(drawProgress * n));

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 1. Subtle mirrored studio glass reflection on floor (desktop)
  if (!compact) {
    drawFloorReflection(
      ctx,
      xs,
      ys,
      zs,
      curve.penUp,
      drawnEnd,
      n,
      skipPenUp,
      palette,
      cam,
      cx,
      cy,
      sc,
    );
  }

  // 2. Drawn 3D sculpture: progressive live trace on loop 1, high-contrast phosphor once complete
  if (completed) {
    // Even, high-legibility base across full closed 3D loop (keeps X and front of CAR crisp)
    strokeDepthRange(
      ctx,
      xs,
      ys,
      zs,
      curve.penUp,
      0,
      n,
      n,
      skipPenUp,
      cam,
      cx,
      cy,
      sc,
      palette[1],
      palette[0],
      compact ? 1.75 : 2.25,
      0.82,
    );
    // Luminous trailing comet highlighting the active laser front
    const cometLen = Math.floor(n * 0.24);
    const cometStart = headIdx - cometLen;
    ctx.globalCompositeOperation = 'lighter';
    strokeDepthRange(
      ctx,
      xs,
      ys,
      zs,
      curve.penUp,
      cometStart,
      headIdx,
      n,
      skipPenUp,
      cam,
      cx,
      cy,
      sc,
      palette[0],
      palette[0],
      compact ? 4.8 : 6.4,
      0.24,
    );
    ctx.globalCompositeOperation = 'source-over';
    strokeDepthRange(
      ctx,
      xs,
      ys,
      zs,
      curve.penUp,
      cometStart,
      headIdx,
      n,
      skipPenUp,
      cam,
      cx,
      cy,
      sc,
      palette[2],
      '#e6fffa',
      compact ? 2.2 : 2.9,
      0.98,
    );
  } else {
    // Loop 1: zero pre-drawn ghost underneath — pure progressive laser drawing from scratch
    ctx.globalCompositeOperation = 'lighter';
    strokeDepthRange(
      ctx,
      xs,
      ys,
      zs,
      curve.penUp,
      0,
      drawnEnd,
      n,
      skipPenUp,
      cam,
      cx,
      cy,
      sc,
      palette[0],
      palette[0],
      compact ? 4.5 : 6.2,
      0.22,
    );
    ctx.globalCompositeOperation = 'source-over';
    strokeDepthRange(
      ctx,
      xs,
      ys,
      zs,
      curve.penUp,
      0,
      drawnEnd,
      n,
      skipPenUp,
      cam,
      cx,
      cy,
      sc,
      palette[1],
      palette[0],
      compact ? 2.1 : 2.85,
      0.96,
    );
  }

  // 3. ONE giant unified 3D astrolabe mechanism rooted at (cx, cy, cz)
  const theta = phase * TAU;
  const maxRings = Math.min(activeH, compact ? 9 : 16);
  const maxArmJoints = Math.min(activeH, compact ? 24 : 48);
  let wx = curve.cx;
  let wy = curve.cy;
  let wz = curve.cz;

  const armX: number[] = [wx];
  const armY: number[] = [wy];
  const armZ: number[] = [wz];

  for (let i = 0; i < activeH; i += 1) {
    const term = curve.terms[i]!;
    const detune = chaosPhase !== 0 ? chaosPhase * ((i % 7) - 3) * 0.28 : 0;
    const angle = Math.abs(term.freq) * theta + detune;
    const c = Math.cos(angle);
    const s = Math.sin(angle);

    // Draw true 3D circular epicycle ring in the tilted plane spanned by orthogonal (U, V) in R^3
    if (i < maxRings && term.radius * sc >= 3.5) {
      const ringAlpha = Math.max(0.07, 0.32 - i * 0.017);
      ctx.strokeStyle = i < 2 ? palette[0] : palette[1];
      ctx.globalAlpha = ringAlpha;
      ctx.lineWidth = i < 3 ? 1.25 : 0.85;
      ctx.beginPath();
      for (let st = 0; st <= RING_STEPS; st += 1) {
        const phi = (st / RING_STEPS) * TAU;
        const cp = Math.cos(phi);
        const sp = Math.sin(phi);
        const ep = project3D(
          wx + term.ux * cp + term.vx * sp,
          wy + term.uy * cp + term.vy * sp,
          wz + term.uz * cp + term.vz * sp,
          cam,
          cx,
          cy,
          sc,
        );
        if (st === 0) ctx.moveTo(ep.x, ep.y);
        else ctx.lineTo(ep.x, ep.y);
      }
      ctx.stroke();
    }

    wx += term.ux * c + term.vx * s;
    wy += term.uy * c + term.vy * s;
    wz += term.uz * c + term.vz * s;

    if (i < maxArmJoints) {
      armX.push(wx);
      armY.push(wy);
      armZ.push(wz);
    }
  }

  // Primary articulated 3D arm (heavy segments 0..6)
  const heavyEnd = Math.min(armX.length, 7);
  ctx.strokeStyle = '#dffcf8';
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = compact ? 1.15 : 1.45;
  ctx.beginPath();
  for (let i = 0; i < heavyEnd; i += 1) {
    const jp = project3D(armX[i]!, armY[i]!, armZ[i]!, cam, cx, cy, sc);
    if (i === 0) ctx.moveTo(jp.x, jp.y);
    else ctx.lineTo(jp.x, jp.y);
  }
  ctx.stroke();

  // Secondary articulated 3D arm (fine tail segments -> laser tip)
  const tipProj = project3D(wx, wy, wz, cam, cx, cy, sc);
  if (armX.length > heavyEnd) {
    ctx.strokeStyle = palette[2];
    ctx.globalAlpha = 0.48;
    ctx.lineWidth = compact ? 0.85 : 0.95;
    ctx.beginPath();
    const startIdx = Math.max(0, heavyEnd - 1);
    for (let i = startIdx; i < armX.length; i += 1) {
      const jp = project3D(armX[i]!, armY[i]!, armZ[i]!, cam, cx, cy, sc);
      if (i === startIdx) ctx.moveTo(jp.x, jp.y);
      else ctx.lineTo(jp.x, jp.y);
    }
    ctx.lineTo(tipProj.x, tipProj.y);
    ctx.stroke();
  }

  // Crisp joint pins along the primary astrolabe pivots
  const pinCount = Math.min(armX.length, compact ? 9 : 14);
  ctx.fillStyle = '#dffcf8';
  ctx.globalAlpha = 0.75;
  ctx.beginPath();
  for (let i = 0; i < pinCount; i += 1) {
    const jp = project3D(armX[i]!, armY[i]!, armZ[i]!, cam, cx, cy, sc);
    const r = i === 0 ? 2.4 : Math.max(1.2, 2.0 - i * 0.08);
    ctx.moveTo(jp.x + r, jp.y);
    ctx.arc(jp.x, jp.y, r, 0, TAU);
  }
  ctx.fill();

  // 4. Emit micro-sparks off the laser tip when actively writing (penUp === 0)
  const penActive = !skipPenUp || curve.penUp[headIdx] === 0;
  if (emitSparks && penActive && !compact) {
    const idx = sparks.cursor;
    sparks.cursor = (idx + 1) % SPARK_COUNT;
    const seedAngle = (phase * 73.1 + idx * 2.39996) % TAU;
    const speed = 0.14 + (idx % 5) * 0.035;
    sparks.x[idx] = wx;
    sparks.y[idx] = wy;
    sparks.z[idx] = wz;
    sparks.vx[idx] = Math.cos(seedAngle) * speed;
    sparks.vy[idx] = Math.sin(seedAngle) * speed - 0.08;
    sparks.vz[idx] = Math.sin(seedAngle * 1.7) * speed;
    sparks.life[idx] = 1.0;
  }

  // Render active 3D micro-sparks
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = palette[2];
  for (let i = 0; i < SPARK_COUNT; i += 1) {
    const life = sparks.life[i] ?? 0;
    if (life <= 0.02) continue;
    const sp = project3D(sparks.x[i]!, sparks.y[i]!, sparks.z[i]!, cam, cx, cy, sc);
    ctx.globalAlpha = life * 0.72;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, Math.max(0.8, life * 2.1), 0, TAU);
    ctx.fill();
  }

  // 5. Blazing laser tip glow + white-hot pinpoint
  ctx.fillStyle = palette[0];
  ctx.globalAlpha = penActive ? 0.28 : 0.12;
  ctx.beginPath();
  ctx.arc(tipProj.x, tipProj.y, compact ? 7.5 : 12, 0, TAU);
  ctx.fill();

  ctx.globalAlpha = penActive ? 0.58 : 0.25;
  ctx.beginPath();
  ctx.arc(tipProj.x, tipProj.y, compact ? 3.8 : 5.4, 0, TAU);
  ctx.fill();

  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = penActive ? 0.98 : 0.65;
  ctx.beginPath();
  ctx.arc(tipProj.x, tipProj.y, compact ? 2.0 : 2.6, 0, TAU);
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

  // Interactive 360° 3D camera state (free horizontal orbit + pitch + smooth wheel zoom)
  const camRef = useRef({
    userYaw: 0,
    userPitch: 0,
    velYaw: 0,
    velPitch: 0,
    hoverYaw: 0,
    hoverPitch: 0,
    zoom: 1.0,
    dragging: false,
    movedPx: 0,
    lastX: 0,
    lastY: 0,
  });
  const ringIdxRef = useRef(0);
  const ringsRef = useRef<ShockRing[]>(makeRings());
  const sparksRef = useRef<SparkPool>(makeSparks());

  const getEngine = () => (engineRef.current ??= createFourierEngine(42));
  const getCurrentCamera = (): Camera3D => {
    const c = camRef.current;
    const t = simClockRef.current;
    const driftY = reducedRef.current ? 0 : Math.sin(t * 0.36) * 0.24;
    const driftP = reducedRef.current ? 0 : Math.cos(t * 0.28) * 0.065;
    const yaw = BASE_YAW + c.userYaw + driftY + c.hoverYaw;
    const pitch = Math.max(-1.05, Math.min(1.05, BASE_PITCH + c.userPitch + driftP + c.hoverPitch));
    return { yaw, pitch, focal: FOCAL, zoom: c.zoom };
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
      spawnRing(Math.min(1.25, 0.72 + s * 0.28));
      camRef.current.velYaw += 0.42 * s;
      const e = getEngine().injectChaos(s);
      if (pausedRef.current) drawRef.current?.();
      return e;
    },
    resetCamera: () => {
      camRef.current.userYaw = 0;
      camRef.current.userPitch = 0;
      camRef.current.velYaw = 0;
      camRef.current.velPitch = 0;
      camRef.current.zoom = 1.0;
      getEngine().resetDraw(0);
      drawRef.current?.();
    },
    replayDraw: () => {
      getEngine().resetDraw(0);
      drawRef.current?.();
    },
    exportPng: (transparent = false) => {
      const cur = paramsRef.current;
      const cam = getCurrentCamera();
      const activeH = harmonicsRef.current ?? cur.harmonics ?? 144;
      exportLogoPng(cur.shape || 'MOX', cur.palette, `mox-${exportSlug(cur)}.png`, transparent, {
        yaw: cam.yaw,
        pitch: cam.pitch,
        zoom: cam.zoom,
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
    const xsBuf = new Float32Array(LOOP_SAMPLES);
    const ysBuf = new Float32Array(LOOP_SAMPLES);
    const zsBuf = new Float32Array(LOOP_SAMPLES);
    let cachedCurve: UnifiedFourierData | null = null;
    let cachedHarmonics = -1;

    const draw = (emitSparks = false) => {
      const { w, h, dpr } = sizeRef.current;
      if (w <= 0 || h <= 0) return;

      const cur = paramsRef.current;
      const isSlop = cur.mode === 'slop';
      const snap = engine.snapshot();
      const curve = snap.curve;
      const activeH = Math.max(
        1,
        Math.min(
          curve.terms.length || 1,
          Math.min(MAX_FOURIER_HARMONICS, Math.round(harmonicsRef.current ?? cur.harmonics ?? 144)),
        ),
      );
      const compact = h < 195;
      const cx = w * 0.5;
      const cy = h * 0.44;
      const sc = compact ? h * 0.41 : Math.min(h * 0.46, w * 0.34);
      const cam = getCurrentCamera();

      // Cache steady-state 3D reconstruction to keep 60/120fps buttery smooth
      const chaosPhase = snap.chaosEnergy * 0.55;
      if (chaosPhase > 0 || cachedCurve !== curve || cachedHarmonics !== activeH) {
        for (let i = 0; i < curve.sampleCount; i += 1) {
          const [fx, fy, fz] = evalFourierPoint3D(
            curve,
            i / curve.sampleCount,
            activeH,
            chaosPhase,
          );
          xsBuf[i] = fx;
          ysBuf[i] = fy;
          zsBuf[i] = fz;
        }
        if (chaosPhase === 0) {
          cachedCurve = curve;
          cachedHarmonics = activeH;
        } else {
          cachedCurve = null;
        }
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      drawStudioStage(ctx, isSlop, w, h, cx, cy, sc, compact, cam);

      drawUnifiedAstrolabe(
        ctx,
        curve,
        xsBuf,
        ysBuf,
        zsBuf,
        snap.phase,
        snap.drawProgress,
        activeH,
        snap.chaosEnergy,
        cur.palette,
        cam,
        cx,
        cy,
        sc,
        compact,
        sparksRef.current,
        emitSparks,
      );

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
    drawRef.current = () => draw(false);

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const c = camRef.current;
      const factor = e.deltaY > 0 ? 0.93 : 1.075;
      c.zoom = Math.max(0.7, Math.min(1.6, c.zoom * factor));
      if (pausedRef.current) draw(false);
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });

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
      cachedCurve = null;
      draw(false);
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
        reducedRef.current ? { ...base, speedScale: Math.min(base.speedScale, 0.25) } : base,
      );

      // Update 3D camera inertia (free 360° yaw orbit, bounded pitch)
      const c = camRef.current;
      if (!c.dragging) {
        c.userYaw += c.velYaw * dt;
        c.userPitch = Math.max(-1.05, Math.min(1.05, c.userPitch + c.velPitch * dt));
        const decay = Math.exp(-5.0 * dt);
        c.velYaw *= decay;
        c.velPitch *= decay;
      }

      // Advance 3D micro-sparks
      const sp = sparksRef.current;
      for (let i = 0; i < SPARK_COUNT; i += 1) {
        const life = sp.life[i] ?? 0;
        if (life <= 0) continue;
        sp.x[i] = sp.x[i]! + sp.vx[i]! * dt;
        sp.y[i] = sp.y[i]! + sp.vy[i]! * dt;
        sp.z[i] = sp.z[i]! + sp.vz[i]! * dt;
        sp.vy[i] = sp.vy[i]! + 0.55 * dt;
        sp.life[i] = Math.max(0, life - dt * 1.9);
      }

      for (const ring of ringsRef.current) {
        if (!ring.active) continue;
        ring.r += (ring.maxR - ring.r) * Math.min(1, dt * 6.5) + dt * 0.32;
        ring.alpha = Math.max(0, (1 - ring.r / ring.maxR) * 0.65);
        if (ring.r >= ring.maxR) ring.active = false;
      }

      draw(true);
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
      canvas.removeEventListener('wheel', onWheel);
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
      c.userYaw += dx * 0.0055;
      c.userPitch = Math.max(-1.05, Math.min(1.05, c.userPitch + dy * 0.0045));
      c.velYaw = dx * 0.03;
      c.velPitch = dy * 0.022;
      if (pausedRef.current) drawRef.current?.();
    } else if (!reducedRef.current) {
      const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
      const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
      c.hoverYaw = nx * 0.22;
      c.hoverPitch = -ny * 0.13;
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
      spawnRing(0.72);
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
      aria-label="Интерактивная 3D-астролябия Фурье — потяни для вращения на 360°, колёсико для зума"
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
