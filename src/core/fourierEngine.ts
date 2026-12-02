import { buildShape3DPath } from './glyphTargets';
import type {
  Camera3D,
  FourierEngine,
  FourierStateSnapshot,
  FourierTerm3D,
  OrbitParams,
  ProjectedPt,
  UnifiedFourierData,
} from './types';

export const MAX_FOURIER_HARMONICS = 160;
export const LOOP_SAMPLES = 768;
const MAX_DFT_FREQ = 128;
const TAU = Math.PI * 2;
const BASE_CYCLES_PER_SEC = 0.165;
const INITIAL_DRAW_PROGRESS = 0.24;

const clampFinite = (v: number, min: number, max: number, fb: number): number =>
  Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fb;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Decomposes a real 3D Fourier harmonic a*cos(kt) + b*sin(kt) into two exact
 * counter-rotating TRUE 3D circles (U_+*cos + V_+*sin and U_-*cos + V_-*sin)
 * where |U| = |V| = radius and U ⊥ V, so every epicycle is a true 3D circle.
 */
function pushCounterRotatingCircles3D(
  terms: FourierTerm3D[],
  k: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
): void {
  const na = Math.hypot(ax, ay, az);
  const nb = Math.hypot(bx, by, bz);
  if (na < 1e-5 && nb < 1e-5) return;

  // Orthonormal plane basis (e1, e2) spanning (a, b)
  let e1x: number;
  let e1y: number;
  let e1z: number;
  let px: number;
  let py: number;
  let pz: number;
  if (na >= nb) {
    e1x = ax / na;
    e1y = ay / na;
    e1z = az / na;
    px = bx;
    py = by;
    pz = bz;
  } else {
    e1x = bx / nb;
    e1y = by / nb;
    e1z = bz / nb;
    px = ax;
    py = ay;
    pz = az;
  }

  const dotP = px * e1x + py * e1y + pz * e1z;
  let e2x = px - dotP * e1x;
  let e2y = py - dotP * e1y;
  let e2z = pz - dotP * e1z;
  let n2 = Math.hypot(e2x, e2y, e2z);

  if (n2 < 1e-4) {
    // Collinear 1D oscillation: pick a clean 3D tilted perpendicular plane so rings stay circular in 3D
    const tilt = 0.52 + k * 0.6180339;
    let rx = Math.sin(tilt) * 0.35;
    let ry = Math.cos(tilt);
    let rz = Math.sin(tilt) * 0.94;
    e2x = e1y * rz - e1z * ry;
    e2y = e1z * rx - e1x * rz;
    e2z = e1x * ry - e1y * rx;
    n2 = Math.hypot(e2x, e2y, e2z);
    if (n2 < 1e-4) {
      rx = 1;
      ry = 0;
      rz = 0;
      e2x = e1y * rz - e1z * ry;
      e2y = e1z * rx - e1x * rz;
      e2z = e1x * ry - e1y * rx;
      n2 = Math.hypot(e2x, e2y, e2z) || 1;
    }
  }
  e2x /= n2;
  e2y /= n2;
  e2z /= n2;

  const a1 = ax * e1x + ay * e1y + az * e1z;
  const a2 = ax * e2x + ay * e2y + az * e2z;
  const b1 = bx * e1x + by * e1y + bz * e1z;
  const b2 = bx * e2x + by * e2y + bz * e2z;

  // Forward circle (+k): U+ = p1*e1 + p2*e2, V+ = -p2*e1 + p1*e2
  const p1 = 0.5 * (a1 + b2);
  const p2 = 0.5 * (a2 - b1);
  const rPos = Math.hypot(p1, p2);
  if (rPos > 1e-5) {
    terms.push({
      freq: k,
      ux: p1 * e1x + p2 * e2x,
      uy: p1 * e1y + p2 * e2y,
      uz: p1 * e1z + p2 * e2z,
      vx: -p2 * e1x + p1 * e2x,
      vy: -p2 * e1y + p1 * e2y,
      vz: -p2 * e1z + p1 * e2z,
      radius: rPos,
    });
  }

  // Backward circle (-k): U- = q1*e1 + q2*e2, V- = q2*e1 - q1*e2
  const q1 = 0.5 * (a1 - b2);
  const q2 = 0.5 * (a2 + b1);
  const rNeg = Math.hypot(q1, q2);
  if (rNeg > 1e-5) {
    terms.push({
      freq: -k,
      ux: q1 * e1x + q2 * e2x,
      uy: q1 * e1y + q2 * e2y,
      uz: q1 * e1z + q2 * e2z,
      vx: q2 * e1x - q1 * e2x,
      vy: q2 * e1y - q1 * e2y,
      vz: q2 * e1z - q1 * e2z,
      radius: rNeg,
    });
  }
}

function computeDft3D(
  xs: Float32Array,
  ys: Float32Array,
  zs: Float32Array,
): { cx: number; cy: number; cz: number; terms: readonly FourierTerm3D[] } {
  const n = xs.length;
  if (n === 0) return { cx: 0, cy: 0, cz: 0, terms: [] };

  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (let i = 0; i < n; i += 1) {
    cx += xs[i] ?? 0;
    cy += ys[i] ?? 0;
    cz += zs[i] ?? 0;
  }
  cx /= n;
  cy /= n;
  cz /= n;

  const maxK = Math.min(MAX_DFT_FREQ, Math.floor((n - 1) / 2));
  const scale = 2 / n;
  const terms: FourierTerm3D[] = [];

  for (let k = 1; k <= maxK; k += 1) {
    let ax = 0;
    let ay = 0;
    let az = 0;
    let bx = 0;
    let by = 0;
    let bz = 0;
    const stepAngle = (TAU * k) / n;
    for (let i = 0; i < n; i += 1) {
      const dx = (xs[i] ?? 0) - cx;
      const dy = (ys[i] ?? 0) - cy;
      const dz = (zs[i] ?? 0) - cz;
      const angle = stepAngle * i;
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      ax += dx * c;
      ay += dy * c;
      az += dz * c;
      bx += dx * s;
      by += dy * s;
      bz += dz * s;
    }
    pushCounterRotatingCircles3D(
      terms,
      k,
      ax * scale,
      ay * scale,
      az * scale,
      bx * scale,
      by * scale,
      bz * scale,
    );
  }

  terms.sort((a, b) => b.radius - a.radius);
  return { cx, cy, cz, terms: terms.slice(0, MAX_FOURIER_HARMONICS) };
}

export function computeShapeFourier3D(shape: string, aspect: number): UnifiedFourierData {
  const safeAspect = clampFinite(aspect, 0.5, 3.0, 1.5);
  const cleanShape = shape.trim().toUpperCase() || 'MOX';
  const path = buildShape3DPath(cleanShape, safeAspect, LOOP_SAMPLES);
  const { cx, cy, cz, terms } = computeDft3D(path.xs, path.ys, path.zs);
  return {
    shape: cleanShape,
    cx,
    cy,
    cz,
    sampleCount: path.count,
    sampleXs: path.xs,
    sampleYs: path.ys,
    sampleZs: path.zs,
    penUp: path.penUp,
    terms,
  };
}

export function evalFourierPoint3D(
  curve: UnifiedFourierData,
  tNorm: number,
  harmonics: number,
  chaosPhase = 0,
): readonly [number, number, number] {
  const limit = Math.max(1, Math.min(curve.terms.length, Math.round(harmonics)));
  const theta = tNorm * TAU;
  let x = curve.cx;
  let y = curve.cy;
  let z = curve.cz;

  for (let i = 0; i < limit; i += 1) {
    const term = curve.terms[i]!;
    const detune = chaosPhase !== 0 ? chaosPhase * ((i % 7) - 3) * 0.28 : 0;
    const angle = Math.abs(term.freq) * theta + detune;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    x += term.ux * c + term.vx * s;
    y += term.uy * c + term.vy * s;
    z += term.uz * c + term.vz * s;
  }
  return [x, y, z];
}

export function project3D(
  x: number,
  y: number,
  z: number,
  cam: Camera3D,
  cx: number,
  cy: number,
  sc: number,
): ProjectedPt {
  const cosY = Math.cos(cam.yaw);
  const sinY = Math.sin(cam.yaw);
  const cosP = Math.cos(cam.pitch);
  const sinP = Math.sin(cam.pitch);

  const x1 = x * cosY + z * sinY;
  const z1 = -x * sinY + z * cosY;
  const y2 = y * cosP - z1 * sinP;
  const z2 = y * sinP + z1 * cosP;

  const zoom = cam.zoom !== undefined && Number.isFinite(cam.zoom) ? cam.zoom : 1;
  const scale = (cam.focal / Math.max(0.65, cam.focal + z2)) * zoom;
  return {
    x: cx + x1 * scale * sc,
    y: cy + y2 * scale * sc,
    scale,
    z: z2,
  };
}

export function createFourierEngine(seed = 42): FourierEngine {
  const rng = mulberry32(seed);
  const cache = new Map<string, UnifiedFourierData>();
  let aspect = 1.5;
  let phase = INITIAL_DRAW_PROGRESS;
  let drawProgress = INITIAL_DRAW_PROGRESS;
  let chaosEnergy = 0;
  let harmonics = 144;
  let escapeRatio = 0;
  let currentShape = 'MOX';

  const getCurve = (shape: string): UnifiedFourierData => {
    const norm = shape.trim().toUpperCase() || 'MOX';
    const key = `${norm}|${aspect.toFixed(2)}`;
    const hit = cache.get(key);
    if (hit) return hit;
    const computed = computeShapeFourier3D(norm, aspect);
    if (cache.size > 24) cache.clear();
    cache.set(key, computed);
    return computed;
  };

  function setAspect(nextAspect: number): void {
    aspect = clampFinite(nextAspect, 0.5, 3.0, 1.5);
  }

  function resetDraw(initialProgress = 0): void {
    const p = clampFinite(initialProgress, 0, 1, 0);
    phase = p;
    drawProgress = p;
  }

  function step(dtSec: number, params: OrbitParams): void {
    const dt = clampFinite(dtSec, 0, 0.05, 0) * clampFinite(params.speedScale, 0, 3, 1);
    const nextShape = params.shape?.trim().toUpperCase() || 'MOX';
    if (nextShape !== currentShape) {
      currentShape = nextShape;
      // Draw newly chosen shape live from scratch so the user watches the 3D astrolabe paint it
      phase = 0;
      drawProgress = 0;
    }

    harmonics = Math.round(clampFinite(params.harmonics ?? 144, 1, MAX_FOURIER_HARMONICS, 144));
    const isSlop = params.mode === 'slop' || params.containment < 0.45;

    if (dt > 0) {
      const deltaPhase = dt * BASE_CYCLES_PER_SEC;
      phase = (phase + deltaPhase) % 1;
      if (drawProgress < 1) {
        drawProgress = Math.min(1, drawProgress + deltaPhase);
      }

      const dampRate = isSlop ? 1.15 : 2.8 + clampFinite(params.containment, 0, 1, 0.9) * 2.2;
      chaosEnergy *= Math.exp(-dampRate * dt);
      if (chaosEnergy < 1e-4) chaosEnergy = 0;
      const jitterFloor = isSlop ? clampFinite(params.jitter, 0, 2, 0.5) * 0.42 : 0;
      if (chaosEnergy < jitterFloor) chaosEnergy = jitterFloor;
    }

    escapeRatio = isSlop
      ? clampFinite(0.24 + (1 - params.containment) * 0.45 + chaosEnergy * 0.18, 0, 1, 0.35)
      : chaosEnergy > 0.45
        ? clampFinite((chaosEnergy - 0.45) * 0.35, 0, 1, 0)
        : 0;
  }

  function injectChaos(strength: number): number {
    const s = clampFinite(strength, 0, 3, 1);
    const kick = (0.72 + rng() * 0.48) * s;
    chaosEnergy = clampFinite(chaosEnergy + kick, 0, 3.2, 1.0);
    return chaosEnergy;
  }

  function pulseAt(_x: number, _y: number, strength: number): number {
    const s = clampFinite(strength, 0, 3, 0.7);
    const kick = (0.35 + rng() * 0.25) * s;
    chaosEnergy = clampFinite(chaosEnergy + kick, 0, 3.2, 0.5);
    return chaosEnergy;
  }

  function snapshot(): FourierStateSnapshot {
    return {
      phase,
      drawProgress,
      chaosEnergy,
      harmonics,
      escapeRatio,
      curve: getCurve(currentShape),
    };
  }

  return { setAspect, step, resetDraw, injectChaos, pulseAt, getCurve, snapshot };
}
