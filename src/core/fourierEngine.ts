import { getShapePolylines } from './glyphTargets';
import type {
  Camera3D,
  FourierEngine,
  FourierStateSnapshot,
  FourierTerm,
  GlyphFourierData,
  OrbitParams,
  ProjectedPt,
} from './types';

export const MAX_FOURIER_HARMONICS = 40;
const MAX_FREQ = 20;
const LOOP_SAMPLES = 128;
const TAU = Math.PI * 2;
const BASE_CYCLES_PER_SEC = 0.22;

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

interface LoopSegment {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
  readonly len: number;
  readonly weightLen: number;
  readonly penUp: boolean;
}

function buildGlyphLoop(
  polylines: readonly (readonly (readonly [number, number])[])[],
  sampleCount: number,
): { xs: Float32Array; ys: Float32Array; penUp: Uint8Array } {
  const segs: LoopSegment[] = [];
  const pushSeg = (x0: number, y0: number, x1: number, y1: number, penUp: boolean) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    if (len <= 1e-6) return;
    // Bridges take less sample budget so visible strokes stay razor-sharp
    segs.push({ x0, y0, x1, y1, len, weightLen: penUp ? len * 0.28 : len, penUp });
  };

  if (polylines.length === 1) {
    const pts = polylines[0]!;
    for (let i = 0; i + 1 < pts.length; i += 1) {
      pushSeg(pts[i]![0], pts[i]![1], pts[i + 1]![0], pts[i + 1]![1], false);
    }
    const first = pts[0];
    const last = pts[pts.length - 1];
    const isClosed =
      first !== undefined &&
      last !== undefined &&
      Math.hypot(first[0] - last[0], first[1] - last[1]) < 1e-3;
    if (!isClosed) {
      for (let i = pts.length - 1; i > 0; i -= 1) {
        pushSeg(pts[i]![0], pts[i]![1], pts[i - 1]![0], pts[i - 1]![1], false);
      }
    }
  } else if (polylines.length > 1) {
    for (let s = 0; s < polylines.length; s += 1) {
      const pts = polylines[s]!;
      for (let i = 0; i + 1 < pts.length; i += 1) {
        pushSeg(pts[i]![0], pts[i]![1], pts[i + 1]![0], pts[i + 1]![1], false);
      }
      const nextPts = polylines[(s + 1) % polylines.length]!;
      const endPt = pts[pts.length - 1];
      const nextStart = nextPts[0];
      if (endPt && nextStart) {
        pushSeg(endPt[0], endPt[1], nextStart[0], nextStart[1], true);
      }
    }
  }

  const xs = new Float32Array(sampleCount);
  const ys = new Float32Array(sampleCount);
  const penUp = new Uint8Array(sampleCount);
  let totalWeight = 0;
  for (const s of segs) totalWeight += s.weightLen;
  if (segs.length === 0 || totalWeight <= 1e-6) return { xs, ys, penUp };

  let segIdx = 0;
  let acc = 0;
  for (let i = 0; i < sampleCount; i += 1) {
    const target = (i / sampleCount) * totalWeight;
    while (segIdx < segs.length - 1 && acc + segs[segIdx]!.weightLen < target) {
      acc += segs[segIdx]!.weightLen;
      segIdx += 1;
    }
    const seg = segs[segIdx]!;
    const t = seg.weightLen > 1e-6 ? Math.max(0, Math.min(1, (target - acc) / seg.weightLen)) : 0;
    xs[i] = seg.x0 + (seg.x1 - seg.x0) * t;
    ys[i] = seg.y0 + (seg.y1 - seg.y0) * t;
    penUp[i] = seg.penUp ? 1 : 0;
  }
  return { xs, ys, penUp };
}

function computeGlyphDft(
  xs: Float32Array,
  ys: Float32Array,
): { cx: number; cy: number; terms: readonly FourierTerm[] } {
  const n = xs.length;
  if (n === 0) return { cx: 0, cy: 0, terms: [] };

  let cx = 0;
  let cy = 0;
  for (let i = 0; i < n; i += 1) {
    cx += xs[i] ?? 0;
    cy += ys[i] ?? 0;
  }
  cx /= n;
  cy /= n;

  const terms: FourierTerm[] = [];
  for (let k = -MAX_FREQ; k <= MAX_FREQ; k += 1) {
    if (k === 0) continue;
    let re = 0;
    let im = 0;
    for (let i = 0; i < n; i += 1) {
      const dx = (xs[i] ?? 0) - cx;
      const dy = (ys[i] ?? 0) - cy;
      const angle = (-TAU * k * i) / n;
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      re += dx * c - dy * s;
      im += dx * s + dy * c;
    }
    re /= n;
    im /= n;
    const amp = Math.hypot(re, im);
    if (amp > 1e-5) {
      terms.push({ freq: k, re, im, amp, phase: Math.atan2(im, re) });
    }
  }

  terms.sort((a, b) => b.amp - a.amp);
  return { cx, cy, terms };
}

export function computeShapeFourier(shape: string, aspect: number): readonly GlyphFourierData[] {
  const safeAspect = clampFinite(aspect, 0.5, 3.0, 1.0);
  const glyphs = getShapePolylines(shape, safeAspect);
  return glyphs.map((g) => {
    const { xs, ys, penUp } = buildGlyphLoop(g.polylines, LOOP_SAMPLES);
    const { cx, cy, terms } = computeGlyphDft(xs, ys);
    return {
      glyphIndex: g.glyphIndex,
      char: g.char,
      cx,
      cy,
      sampleCount: LOOP_SAMPLES,
      sampleXs: xs,
      sampleYs: ys,
      penUp,
      terms,
    };
  });
}

export function evalFourierPoint(
  glyph: GlyphFourierData,
  tNorm: number,
  harmonics: number,
  chaosPhase = 0,
): readonly [number, number] {
  const limit = Math.max(1, Math.min(glyph.terms.length, Math.round(harmonics)));
  const theta = tNorm * TAU;
  let x = glyph.cx;
  let y = glyph.cy;
  for (let i = 0; i < limit; i += 1) {
    const term = glyph.terms[i]!;
    const detune = chaosPhase !== 0 ? chaosPhase * ((i % 5) - 2) * 0.42 : 0;
    const a = term.freq * theta + term.phase + detune;
    x += term.amp * Math.cos(a);
    y += term.amp * Math.sin(a);
  }
  return [x, y];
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

  const scale = cam.focal / Math.max(0.65, cam.focal + z2);
  return {
    x: cx + x1 * scale * sc,
    y: cy + y2 * scale * sc,
    scale,
    z: z2,
  };
}

export function createFourierEngine(seed = 42): FourierEngine {
  const rng = mulberry32(seed);
  const cache = new Map<string, readonly GlyphFourierData[]>();
  let aspect = 1.5;
  let phase = 0.18;
  let chaosEnergy = 0;
  let harmonics = 36;
  let escapeRatio = 0;
  let currentShape = 'MOX';

  const getGlyphs = (shape: string): readonly GlyphFourierData[] => {
    const key = `${shape.trim().toUpperCase() || 'MOX'}|${aspect.toFixed(2)}`;
    const hit = cache.get(key);
    if (hit) return hit;
    const computed = computeShapeFourier(shape, aspect);
    if (cache.size > 24) cache.clear();
    cache.set(key, computed);
    return computed;
  };

  function setAspect(nextAspect: number): void {
    aspect = clampFinite(nextAspect, 0.5, 3.0, 1.5);
  }

  function step(dtSec: number, params: OrbitParams): void {
    const dt = clampFinite(dtSec, 0, 0.05, 0) * clampFinite(params.speedScale, 0, 3, 1);
    currentShape = params.shape?.trim() || 'MOX';
    harmonics = Math.round(clampFinite(params.harmonics ?? 36, 1, MAX_FOURIER_HARMONICS, 36));
    const isSlop = params.mode === 'slop' || params.containment < 0.45;

    if (dt > 0) {
      phase = (phase + dt * BASE_CYCLES_PER_SEC) % 1;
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
      chaosEnergy,
      harmonics,
      escapeRatio,
      glyphs: getGlyphs(currentShape),
    };
  }

  return { setAspect, step, injectChaos, pulseAt, getGlyphs, snapshot };
}
