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

export const MAX_FOURIER_HARMONICS = 512;
export const LOOP_SAMPLES = 768;
const MAX_DFT_FREQ = 256;
const TAU = Math.PI * 2;

export function computeLocalFaceDepth(
  zModel: number,
  halfZ: number,
  yaw: number,
  pitch: number,
): number {
  if (!Number.isFinite(halfZ) || halfZ <= 1e-4) return 0;
  const facing = Math.cos(yaw) * Math.cos(pitch);
  const sign = Math.abs(facing) < 1e-4 ? 0 : facing > 0 ? 1 : -1;
  return Math.max(0, Math.min(1, 0.5 + (0.5 * sign * zModel) / halfZ));
}

export function computeDepthModulation(
  z: number,
  zMin: number,
  zMax: number,
  alphaBack = 0.3,
  widthBack = 0.55,
): { readonly t: number; readonly alpha: number; readonly width: number } {
  const span = Math.max(1e-5, zMax - zMin);
  const t = Math.max(0, Math.min(1, (z - zMin) / span));
  const near = 1 - t;
  return {
    t,
    alpha: alphaBack + (1 - alphaBack) * Math.pow(near, 1.55),
    width: widthBack + (1 - widthBack) * near,
  };
}
const BASE_CYCLES_PER_SEC = 0.165;
const INITIAL_DRAW_PROGRESS = 0.24;
const MORPH_DURATION_SEC = 0.85;
const ALIGN_STEPS = 64;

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
 * where |U| = |V| = radius and U ⊥ V. Optional prevNormalCache prevents plane
 * flips during morphing through collinear states.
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
  prevNormalCache?: Float32Array,
): void {
  const na = Math.hypot(ax, ay, az);
  const nb = Math.hypot(bx, by, bz);
  if (na < 1e-5 && nb < 1e-5) return;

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

  const cacheOff = k * 3;
  if (n2 < 1e-4 && prevNormalCache && cacheOff + 2 < prevNormalCache.length) {
    const cx = prevNormalCache[cacheOff]!;
    const cy = prevNormalCache[cacheOff + 1]!;
    const cz = prevNormalCache[cacheOff + 2]!;
    const dotC = cx * e1x + cy * e1y + cz * e1z;
    e2x = cx - dotC * e1x;
    e2y = cy - dotC * e1y;
    e2z = cz - dotC * e1z;
    n2 = Math.hypot(e2x, e2y, e2z);
  }

  if (n2 < 1e-4) {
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

  if (prevNormalCache && cacheOff + 2 < prevNormalCache.length) {
    prevNormalCache[cacheOff] = e2x;
    prevNormalCache[cacheOff + 1] = e2y;
    prevNormalCache[cacheOff + 2] = e2z;
  }

  const a1 = ax * e1x + ay * e1y + az * e1z;
  const a2 = ax * e2x + ay * e2y + az * e2z;
  const b1 = bx * e1x + by * e1y + bz * e1z;
  const b2 = bx * e2x + by * e2y + bz * e2z;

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

function decomposeRawCoefficients(
  rawA: Float32Array,
  rawB: Float32Array,
  maxFreq: number,
  prevNormalCache?: Float32Array,
): FourierTerm3D[] {
  const terms: FourierTerm3D[] = [];
  for (let k = 1; k <= maxFreq; k += 1) {
    const off = k * 3;
    pushCounterRotatingCircles3D(
      terms,
      k,
      rawA[off] ?? 0,
      rawA[off + 1] ?? 0,
      rawA[off + 2] ?? 0,
      rawB[off] ?? 0,
      rawB[off + 1] ?? 0,
      rawB[off + 2] ?? 0,
      prevNormalCache,
    );
  }
  terms.sort((a, b) => b.radius - a.radius);
  return terms.length > MAX_FOURIER_HARMONICS ? terms.slice(0, MAX_FOURIER_HARMONICS) : terms;
}

function computeDft3D(
  xs: Float32Array,
  ys: Float32Array,
  zs: Float32Array,
): {
  cx: number;
  cy: number;
  cz: number;
  minY: number;
  maxY: number;
  halfZ: number;
  maxFreq: number;
  rawA: Float32Array;
  rawB: Float32Array;
  terms: readonly FourierTerm3D[];
} {
  const n = xs.length;
  const maxFreq = Math.min(MAX_DFT_FREQ, Math.floor((n - 1) / 2));
  const rawA = new Float32Array((maxFreq + 1) * 3);
  const rawB = new Float32Array((maxFreq + 1) * 3);
  if (n === 0) {
    return {
      cx: 0,
      cy: 0,
      cz: 0,
      minY: 0,
      maxY: 0,
      halfZ: 0,
      maxFreq: 0,
      rawA,
      rawB,
      terms: [],
    };
  }

  let cx = 0;
  let cy = 0;
  let cz = 0;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < n; i += 1) {
    const x = xs[i] ?? 0;
    const y = ys[i] ?? 0;
    const z = zs[i] ?? 0;
    cx += x;
    cy += y;
    cz += z;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  const halfZ =
    Number.isFinite(minZ) && Number.isFinite(maxZ) ? Math.max(0, 0.5 * (maxZ - minZ)) : 0;
  cx /= n;
  cy /= n;
  cz /= n;

  const dxArr = new Float32Array(n);
  const dyArr = new Float32Array(n);
  const dzArr = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    dxArr[i] = (xs[i] ?? 0) - cx;
    dyArr[i] = (ys[i] ?? 0) - cy;
    dzArr[i] = (zs[i] ?? 0) - cz;
  }

  // Trig-recurrence DFT (~5x faster than per-sample Math.cos/sin)
  const scale = 2 / n;
  for (let k = 1; k <= maxFreq; k += 1) {
    const stepAngle = (TAU * k) / n;
    const dc = Math.cos(stepAngle);
    const ds = Math.sin(stepAngle);
    let c = 1;
    let s = 0;
    let ax = 0;
    let ay = 0;
    let az = 0;
    let bx = 0;
    let by = 0;
    let bz = 0;

    for (let i = 0; i < n; i += 1) {
      const dx = dxArr[i]!;
      const dy = dyArr[i]!;
      const dz = dzArr[i]!;
      ax += dx * c;
      ay += dy * c;
      az += dz * c;
      bx += dx * s;
      by += dy * s;
      bz += dz * s;

      const nc = c * dc - s * ds;
      const ns = s * dc + c * ds;
      c = nc;
      s = ns;
      if ((i & 63) === 63) {
        const inv = 1 / Math.hypot(c, s);
        c *= inv;
        s *= inv;
      }
    }

    const off = k * 3;
    rawA[off] = ax * scale;
    rawA[off + 1] = ay * scale;
    rawA[off + 2] = az * scale;
    rawB[off] = bx * scale;
    rawB[off + 1] = by * scale;
    rawB[off + 2] = bz * scale;
  }

  const terms = decomposeRawCoefficients(rawA, rawB, maxFreq);
  return { cx, cy, cz, minY, maxY, halfZ, maxFreq, rawA, rawB, terms };
}

/**
 * Finds the cyclic phase shift Δ* in [0, 2π) that minimizes Parseval L2 distance
 * between rawA1/rawB1 and rotated rawA2/rawB2, cutting 3D morph travel by ~29%.
 */
function findOptimalPhaseShift(
  a1: Float32Array,
  b1: Float32Array,
  a2: Float32Array,
  b2: Float32Array,
  maxFreq: number,
): number {
  const kLimit = Math.min(maxFreq, 32);
  let bestDelta = 0;
  let bestScore = -Infinity;

  for (let s = 0; s < ALIGN_STEPS; s += 1) {
    const delta = (s / ALIGN_STEPS) * TAU;
    let dotSum = 0;
    for (let k = 1; k <= kLimit; k += 1) {
      const off = k * 3;
      const ck = Math.cos(k * delta);
      const sk = Math.sin(k * delta);
      const a1x = a1[off]!;
      const a1y = a1[off + 1]!;
      const a1z = a1[off + 2]!;
      const b1x = b1[off]!;
      const b1y = b1[off + 1]!;
      const b1z = b1[off + 2]!;
      const a2x = a2[off]!;
      const a2y = a2[off + 1]!;
      const a2z = a2[off + 2]!;
      const b2x = b2[off]!;
      const b2y = b2[off + 1]!;
      const b2z = b2[off + 2]!;

      // Maximize inner product <A1, A2*cos + B2*sin> + <B1, -A2*sin + B2*cos>
      const dotAA = a1x * a2x + a1y * a2y + a1z * a2z + b1x * b2x + b1y * b2y + b1z * b2z;
      const dotAB = a1x * b2x + a1y * b2y + a1z * b2z - (b1x * a2x + b1y * a2y + b1z * a2z);
      dotSum += dotAA * ck + dotAB * sk;
    }
    if (dotSum > bestScore) {
      bestScore = dotSum;
      bestDelta = delta;
    }
  }
  return bestDelta;
}

function rotateRawCoefficients(
  srcA: Float32Array,
  srcB: Float32Array,
  dstA: Float32Array,
  dstB: Float32Array,
  maxFreq: number,
  delta: number,
): void {
  for (let k = 1; k <= maxFreq; k += 1) {
    const off = k * 3;
    const ck = Math.cos(k * delta);
    const sk = Math.sin(k * delta);
    for (let d = 0; d < 3; d += 1) {
      const a = srcA[off + d] ?? 0;
      const b = srcB[off + d] ?? 0;
      dstA[off + d] = a * ck + b * sk;
      dstB[off + d] = -a * sk + b * ck;
    }
  }
}

export function computeShapeFourier3D(shape: string, aspect: number): UnifiedFourierData {
  const safeAspect = clampFinite(aspect, 0.5, 3.0, 1.5);
  const cleanShape = shape.trim().toUpperCase() || 'MOX';
  const path = buildShape3DPath(cleanShape, safeAspect, LOOP_SAMPLES);
  const { cx, cy, cz, minY, maxY, halfZ, maxFreq, rawA, rawB, terms } = computeDft3D(
    path.xs,
    path.ys,
    path.zs,
  );
  return {
    shape: cleanShape,
    cx,
    cy,
    cz,
    minY,
    maxY,
    halfZ,
    maxFreq,
    rawA,
    rawB,
    sampleCount: path.count,
    sampleXs: path.xs,
    sampleYs: path.ys,
    sampleZs: path.zs,
    penUp: path.penUp,
    faceTwin: path.faceTwin,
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

let evalScratchCap = MAX_DFT_FREQ + 1;
let evalAccUx = new Float64Array(evalScratchCap);
let evalAccUy = new Float64Array(evalScratchCap);
let evalAccUz = new Float64Array(evalScratchCap);
let evalAccVx = new Float64Array(evalScratchCap);
let evalAccVy = new Float64Array(evalScratchCap);
let evalAccVz = new Float64Array(evalScratchCap);
let evalActiveMark = new Uint8Array(evalScratchCap);
let evalActiveKs = new Int32Array(evalScratchCap);

function ensureEvalScratch(minCap: number): void {
  if (minCap <= evalScratchCap) return;
  const nextUx = new Float64Array(minCap);
  const nextUy = new Float64Array(minCap);
  const nextUz = new Float64Array(minCap);
  const nextVx = new Float64Array(minCap);
  const nextVy = new Float64Array(minCap);
  const nextVz = new Float64Array(minCap);
  const nextMark = new Uint8Array(minCap);
  const nextKs = new Int32Array(minCap);
  nextUx.set(evalAccUx);
  nextUy.set(evalAccUy);
  nextUz.set(evalAccUz);
  nextVx.set(evalAccVx);
  nextVy.set(evalAccVy);
  nextVz.set(evalAccVz);
  nextMark.set(evalActiveMark);
  nextKs.set(evalActiveKs);
  evalScratchCap = minCap;
  evalAccUx = nextUx;
  evalAccUy = nextUy;
  evalAccUz = nextUz;
  evalAccVx = nextVx;
  evalAccVy = nextVy;
  evalAccVz = nextVz;
  evalActiveMark = nextMark;
  evalActiveKs = nextKs;
}

/**
 * Zero-GC trig-recurrence curve reconstruction across all sampleCount points.
 * Collapses conjugate (+k/-k) pairs via exact angle-addition and exploits
 * half-period symmetry for even sample counts (~4x faster than per-term eval).
 */
export function evalFourierCurveBuffers3D(
  curve: UnifiedFourierData,
  harmonics: number,
  chaosPhase: number,
  xsOut: Float32Array,
  ysOut: Float32Array,
  zsOut: Float32Array,
): void {
  const n = Math.min(curve.sampleCount, xsOut.length, ysOut.length, zsOut.length);
  if (n <= 0) return;

  const limit = Math.max(1, Math.min(curve.terms.length, Math.round(harmonics)));
  const invN = TAU / n;

  let dcX = 0;
  let dcY = 0;
  let dcZ = 0;
  let activeCount = 0;

  for (let j = 0; j < limit; j += 1) {
    const term = curve.terms[j]!;
    const k = Math.abs(term.freq);
    const detune = chaosPhase !== 0 ? chaosPhase * ((j % 7) - 3) * 0.28 : 0;
    const cd = detune !== 0 ? Math.cos(detune) : 1;
    const sd = detune !== 0 ? Math.sin(detune) : 0;
    const ux = term.ux * cd + term.vx * sd;
    const uy = term.uy * cd + term.vy * sd;
    const uz = term.uz * cd + term.vz * sd;
    if (k === 0) {
      dcX += ux;
      dcY += uy;
      dcZ += uz;
      continue;
    }
    const vx = -term.ux * sd + term.vx * cd;
    const vy = -term.uy * sd + term.vy * cd;
    const vz = -term.uz * sd + term.vz * cd;
    if (k >= evalScratchCap) ensureEvalScratch(k + 1);
    if (evalActiveMark[k] === 0) {
      evalActiveMark[k] = 1;
      evalActiveKs[activeCount] = k;
      activeCount += 1;
    }
    evalAccUx[k] = evalAccUx[k]! + ux;
    evalAccUy[k] = evalAccUy[k]! + uy;
    evalAccUz[k] = evalAccUz[k]! + uz;
    evalAccVx[k] = evalAccVx[k]! + vx;
    evalAccVy[k] = evalAccVy[k]! + vy;
    evalAccVz[k] = evalAccVz[k]! + vz;
  }

  xsOut.fill(curve.cx + dcX, 0, n);
  ysOut.fill(curve.cy + dcY, 0, n);
  zsOut.fill(curve.cz + dcZ, 0, n);

  const isEvenN = (n & 1) === 0;
  const half = n >> 1;

  for (let a = 0; a < activeCount; a += 1) {
    const k = evalActiveKs[a]!;
    const ux = evalAccUx[k]!;
    const uy = evalAccUy[k]!;
    const uz = evalAccUz[k]!;
    const vx = evalAccVx[k]!;
    const vy = evalAccVy[k]!;
    const vz = evalAccVz[k]!;
    evalActiveMark[k] = 0;
    evalAccUx[k] = 0;
    evalAccUy[k] = 0;
    evalAccUz[k] = 0;
    evalAccVx[k] = 0;
    evalAccVy[k] = 0;
    evalAccVz[k] = 0;

    const stepAngle = k * invN;
    const dc = Math.cos(stepAngle);
    const ds = Math.sin(stepAngle);
    let c = 1;
    let s = 0;

    if (isEvenN) {
      if ((k & 1) === 0) {
        for (let i = 0; i < half; i += 1) {
          const dx = ux * c + vx * s;
          const dy = uy * c + vy * s;
          const dz = uz * c + vz * s;
          xsOut[i] = xsOut[i]! + dx;
          ysOut[i] = ysOut[i]! + dy;
          zsOut[i] = zsOut[i]! + dz;
          const j2 = i + half;
          xsOut[j2] = xsOut[j2]! + dx;
          ysOut[j2] = ysOut[j2]! + dy;
          zsOut[j2] = zsOut[j2]! + dz;
          const nc = c * dc - s * ds;
          s = s * dc + c * ds;
          c = nc;
          if ((i & 127) === 127) {
            const inv = 1.5 - 0.5 * (c * c + s * s);
            c *= inv;
            s *= inv;
          }
        }
      } else {
        for (let i = 0; i < half; i += 1) {
          const dx = ux * c + vx * s;
          const dy = uy * c + vy * s;
          const dz = uz * c + vz * s;
          xsOut[i] = xsOut[i]! + dx;
          ysOut[i] = ysOut[i]! + dy;
          zsOut[i] = zsOut[i]! + dz;
          const j2 = i + half;
          xsOut[j2] = xsOut[j2]! - dx;
          ysOut[j2] = ysOut[j2]! - dy;
          zsOut[j2] = zsOut[j2]! - dz;
          const nc = c * dc - s * ds;
          s = s * dc + c * ds;
          c = nc;
          if ((i & 127) === 127) {
            const inv = 1.5 - 0.5 * (c * c + s * s);
            c *= inv;
            s *= inv;
          }
        }
      }
    } else {
      for (let i = 0; i < n; i += 1) {
        xsOut[i] = xsOut[i]! + ux * c + vx * s;
        ysOut[i] = ysOut[i]! + uy * c + vy * s;
        zsOut[i] = zsOut[i]! + uz * c + vz * s;
        const nc = c * dc - s * ds;
        s = s * dc + c * ds;
        c = nc;
        if ((i & 127) === 127) {
          const inv = 1.5 - 0.5 * (c * c + s * s);
          c *= inv;
          s *= inv;
        }
      }
    }
  }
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

/**
 * Exact orthonormal inverse of project3D onto the camera-facing plane z2 = 0
 * passing through the world origin (used by 3D air-sculpt sketching).
 */
export function unprojectToCameraPlane(
  screen: readonly [number, number],
  cam: Camera3D,
  viewport: { readonly cx: number; readonly cy: number; readonly sc: number },
): readonly [number, number, number] {
  const zoom = cam.zoom !== undefined && Number.isFinite(cam.zoom) ? cam.zoom : 1;
  const denom = Math.max(1e-4, zoom * viewport.sc);
  const x1 = (screen[0] - viewport.cx) / denom;
  const y2 = (screen[1] - viewport.cy) / denom;

  const cosY = Math.cos(cam.yaw);
  const sinY = Math.sin(cam.yaw);
  const cosP = Math.cos(cam.pitch);
  const sinP = Math.sin(cam.pitch);

  const y = y2 * cosP;
  const z1 = -y2 * sinP;
  let x = x1 * cosY - z1 * sinY;
  let z = x1 * sinY + z1 * cosY;

  const r = Math.hypot(x, y, z);
  if (r > 2.5) {
    const k = 2.5 / r;
    x *= k;
    z *= k;
    return [x, y * k, z];
  }
  return [x, y, z];
}

export function createFourierEngine(seed = 42): FourierEngine {
  const rng = mulberry32(seed);
  const cache = new Map<string, UnifiedFourierData>();
  let aspect = 1.5;
  let phase = INITIAL_DRAW_PROGRESS;
  let drawProgress = INITIAL_DRAW_PROGRESS;
  let chaosEnergy = 0;
  let trauma = 0;
  let hitStopRemaining = 0;
  let harmonics = MAX_FOURIER_HARMONICS;
  let displayHarmonics = MAX_FOURIER_HARMONICS;
  let escapeRatio = 0;
  let currentShape = 'MOX';

  // Phase-aligned morph state (zero-GC preallocated typed arrays)
  const coeffLen = (MAX_DFT_FREQ + 1) * 3;
  const morphFromA = new Float32Array(coeffLen);
  const morphFromB = new Float32Array(coeffLen);
  const morphToA = new Float32Array(coeffLen);
  const morphToB = new Float32Array(coeffLen);
  const morphBlendA = new Float32Array(coeffLen);
  const morphBlendB = new Float32Array(coeffLen);
  const prevNormalCache = new Float32Array(coeffLen);
  let morphFromC: [number, number, number] = [0, 0, 0];
  let morphToC: [number, number, number] = [0, 0, 0];
  let morphFromBounds: [number, number] = [-0.4, 0.4];
  let morphToBounds: [number, number] = [-0.4, 0.4];
  let morphFromHalfZ = 0.155;
  let morphToHalfZ = 0.155;
  let morphProgress = 1;
  let morphCurve: UnifiedFourierData | null = null;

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

  function getActiveCurve(): UnifiedFourierData {
    if (morphProgress < 1 && morphCurve) return morphCurve;
    return getCurve(currentShape);
  }

  function rebuildMorphedCurve(target: UnifiedFourierData, s: number): UnifiedFourierData {
    const maxF = Math.min(MAX_DFT_FREQ, target.maxFreq);
    const inv = 1 - s;
    for (let i = 3; i < (maxF + 1) * 3; i += 1) {
      morphBlendA[i] = morphFromA[i]! * inv + morphToA[i]! * s;
      morphBlendB[i] = morphFromB[i]! * inv + morphToB[i]! * s;
    }
    const terms = decomposeRawCoefficients(morphBlendA, morphBlendB, maxF, prevNormalCache);
    return {
      shape: target.shape,
      cx: morphFromC[0] * inv + morphToC[0] * s,
      cy: morphFromC[1] * inv + morphToC[1] * s,
      cz: morphFromC[2] * inv + morphToC[2] * s,
      minY: morphFromBounds[0] * inv + morphToBounds[0] * s,
      maxY: morphFromBounds[1] * inv + morphToBounds[1] * s,
      halfZ: morphFromHalfZ * inv + morphToHalfZ * s,
      maxFreq: maxF,
      rawA: morphBlendA,
      rawB: morphBlendB,
      sampleCount: target.sampleCount,
      sampleXs: target.sampleXs,
      sampleYs: target.sampleYs,
      sampleZs: target.sampleZs,
      penUp: target.penUp,
      faceTwin: target.faceTwin,
      terms,
    };
  }

  function beginMorphTo(nextShape: string): void {
    const prev = getActiveCurve();
    const target = getCurve(nextShape);
    const maxF = Math.min(MAX_DFT_FREQ, prev.maxFreq, target.maxFreq);

    morphFromA.fill(0);
    morphFromB.fill(0);
    morphFromA.set(prev.rawA.subarray(0, Math.min(prev.rawA.length, coeffLen)));
    morphFromB.set(prev.rawB.subarray(0, Math.min(prev.rawB.length, coeffLen)));
    morphFromC = [prev.cx, prev.cy, prev.cz];
    morphFromBounds = [prev.minY, prev.maxY];
    morphFromHalfZ = prev.halfZ;

    const bestDelta = findOptimalPhaseShift(morphFromA, morphFromB, target.rawA, target.rawB, maxF);
    morphToA.fill(0);
    morphToB.fill(0);
    rotateRawCoefficients(target.rawA, target.rawB, morphToA, morphToB, maxF, bestDelta);
    morphToC = [target.cx, target.cy, target.cz];
    morphToBounds = [target.minY, target.maxY];
    morphToHalfZ = target.halfZ;
    prevNormalCache.fill(0);

    morphProgress = 0;
    drawProgress = 1;
    morphCurve = rebuildMorphedCurve(target, 0);
  }

  function setAspect(nextAspect: number): void {
    aspect = clampFinite(nextAspect, 0.5, 3.0, 1.5);
  }

  function resetDraw(initialProgress = 0): void {
    const p = clampFinite(initialProgress, 0, 1, 0);
    phase = p;
    drawProgress = p;
    morphProgress = 1;
    morphCurve = null;
  }

  function step(dtSec: number, params: OrbitParams): void {
    const dt = clampFinite(dtSec, 0, 0.05, 0) * clampFinite(params.speedScale, 0, 3, 1);
    const nextShape = params.shape?.trim().toUpperCase() || 'MOX';

    if (nextShape !== currentShape) {
      if (drawProgress > 0.18) {
        currentShape = nextShape;
        beginMorphTo(nextShape);
      } else {
        currentShape = nextShape;
        phase = 0;
        drawProgress = 0;
        morphProgress = 1;
        morphCurve = null;
      }
    }

    harmonics = Math.round(
      clampFinite(
        params.harmonics ?? MAX_FOURIER_HARMONICS,
        1,
        MAX_FOURIER_HARMONICS,
        MAX_FOURIER_HARMONICS,
      ),
    );
    if (dt <= 0) {
      displayHarmonics = harmonics;
    } else {
      displayHarmonics += (harmonics - displayHarmonics) * (1 - Math.exp(-8.5 * dt));
      if (Math.abs(harmonics - displayHarmonics) < 0.25) displayHarmonics = harmonics;
    }

    const isSlop = params.mode === 'slop' || params.containment < 0.45;
    const gravity = clampFinite(params.gravity, 0.2, 3, 1.4);
    const damping = clampFinite(params.damping, 0.8, 0.998, 0.935);

    if (dt > 0) {
      // Hit-stop freezes phase briefly on heavy chaos impact while trauma decays
      if (hitStopRemaining > 0) {
        hitStopRemaining = Math.max(0, hitStopRemaining - dt);
      } else {
        const active = getActiveCurve();
        const headIdx = Math.floor((((phase % 1) + 1) % 1) * active.sampleCount);
        const penJumpMult =
          morphProgress >= 1 && displayHarmonics >= 7 && active.penUp[headIdx] === 1 ? 2.2 : 1.0;
        const deltaPhase = dt * BASE_CYCLES_PER_SEC * penJumpMult;
        phase = (phase + deltaPhase) % 1;
        if (drawProgress < 1) {
          drawProgress = Math.min(1, drawProgress + deltaPhase);
        }
      }

      if (morphProgress < 1) {
        morphProgress = Math.min(1, morphProgress + dt / MORPH_DURATION_SEC);
        if (morphProgress >= 1) {
          morphCurve = null;
        } else {
          // Quintic smoothstep s = 6t^5 - 15t^4 + 10t^3
          const t = morphProgress;
          const s = t * t * t * (t * (t * 6 - 15) + 10);
          morphCurve = rebuildMorphedCurve(getCurve(currentShape), s);
        }
      }

      const dampRate = isSlop
        ? 1.15
        : 2.2 +
          clampFinite(params.containment, 0, 1, 0.9) * 1.8 +
          gravity * 0.45 +
          (1 - damping) * 12;
      chaosEnergy *= Math.exp(-dampRate * dt);
      if (chaosEnergy < 1e-4) chaosEnergy = 0;
      const jitterFloor = isSlop ? clampFinite(params.jitter, 0, 2, 0.5) * 0.42 : 0;
      if (chaosEnergy < jitterFloor) chaosEnergy = jitterFloor;

      trauma *= Math.exp(-3.2 * dt);
      if (trauma < 1e-4) trauma = 0;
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
    trauma = clampFinite(trauma + 0.65 * s, 0, 1.0, 0.65);
    hitStopRemaining = Math.max(hitStopRemaining, 0.05);
    return chaosEnergy;
  }

  function pulseAt(_x: number, _y: number, strength: number): number {
    const s = clampFinite(strength, 0, 3, 0.7);
    const kick = (0.35 + rng() * 0.25) * s;
    chaosEnergy = clampFinite(chaosEnergy + kick, 0, 3.2, 0.5);
    trauma = clampFinite(trauma + 0.32 * s, 0, 1.0, 0.32);
    return chaosEnergy;
  }

  function evalCurveBuffers(
    activeH: number,
    xsOut: Float32Array,
    ysOut: Float32Array,
    zsOut: Float32Array,
  ): void {
    const curve = getActiveCurve();
    evalFourierCurveBuffers3D(curve, activeH, chaosEnergy * 0.55, xsOut, ysOut, zsOut);
  }

  function snapshot(): FourierStateSnapshot {
    return {
      phase,
      drawProgress,
      morphProgress,
      isMorphing: morphProgress < 1,
      displayHarmonics,
      chaosEnergy,
      trauma,
      hitStopRemaining,
      harmonics,
      escapeRatio,
      curve: getActiveCurve(),
    };
  }

  return { setAspect, step, resetDraw, injectChaos, pulseAt, getCurve, evalCurveBuffers, snapshot };
}
