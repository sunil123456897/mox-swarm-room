import { describe, expect, it } from 'vitest';
import {
  computeShapeFourier3D,
  evalFourierCurveBuffers3D,
  LOOP_SAMPLES,
  MAX_FOURIER_HARMONICS,
} from '../fourierEngine';
import { buildShape3DPath, type Shape3DPath } from '../glyphTargets';

interface FidelityMetrics {
  readonly rmsPct: number;
  readonly maxPct: number;
  readonly sampleCount: number;
}

function measureShapeFidelity(shape: string, harmonics: number): FidelityMetrics {
  const path: Shape3DPath = buildShape3DPath(shape, 1.5, LOOP_SAMPLES);
  const curve = computeShapeFourier3D(shape, 1.5);
  const bx = new Float32Array(LOOP_SAMPLES);
  const by = new Float32Array(LOOP_SAMPLES);
  const bz = new Float32Array(LOOP_SAMPLES);
  evalFourierCurveBuffers3D(curve, harmonics, 0, bx, by, bz);

  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < path.count; i += 1) {
    const y = path.ys[i]!;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const height = Math.max(1e-6, maxY - minY);

  let sqSum = 0;
  let maxErr = 0;
  let count = 0;
  for (let i = 0; i < path.count; i += 1) {
    if (path.penUp[i] === 1) continue;
    const d = Math.hypot(bx[i]! - path.xs[i]!, by[i]! - path.ys[i]!, bz[i]! - path.zs[i]!);
    sqSum += d * d;
    if (d > maxErr) maxErr = d;
    count += 1;
  }

  return {
    rmsPct: (100 * Math.sqrt(sqSum / Math.max(1, count))) / height,
    maxPct: (100 * maxErr) / height,
    sampleCount: count,
  };
}

describe('Fourier full-band fidelity & eval performance', () => {
  it('keeps MOX and CAR full-band reconstruction error within strict height-normalized bounds', () => {
    expect(MAX_FOURIER_HARMONICS).toBe(512);
    expect(LOOP_SAMPLES).toBe(768);

    const moxMax = measureShapeFidelity('MOX', MAX_FOURIER_HARMONICS);
    const carMax = measureShapeFidelity('CAR', MAX_FOURIER_HARMONICS);
    console.info(
      `[fidelity] MOX@512 rms=${moxMax.rmsPct.toFixed(4)}% max=${moxMax.maxPct.toFixed(4)}% | CAR@512 rms=${carMax.rmsPct.toFixed(4)}% max=${carMax.maxPct.toFixed(4)}%`,
    );

    expect(moxMax.sampleCount).toBeGreaterThan(200);
    expect(moxMax.rmsPct).toBeLessThanOrEqual(0.25);
    expect(moxMax.maxPct).toBeLessThanOrEqual(1.0);

    expect(carMax.sampleCount).toBeGreaterThan(200);
    expect(carMax.rmsPct).toBeLessThanOrEqual(0.15);
    expect(carMax.maxPct).toBeLessThanOrEqual(0.6);
  });

  it('strictly improves contour accuracy from N=144 to N=512 (slider monotonicity)', () => {
    for (const shape of ['MOX', 'CAR'] as const) {
      const m144 = measureShapeFidelity(shape, 144);
      const m512 = measureShapeFidelity(shape, MAX_FOURIER_HARMONICS);
      console.info(
        `[monotonicity] ${shape} N=144 rms=${m144.rmsPct.toFixed(4)}% max=${m144.maxPct.toFixed(4)}% -> N=512 rms=${m512.rmsPct.toFixed(4)}% max=${m512.maxPct.toFixed(4)}%`,
      );
      expect(m144.rmsPct).toBeGreaterThan(m512.rmsPct);
      expect(m144.maxPct).toBeGreaterThan(m512.maxPct);
    }
  });

  it('evaluates full 512-harmonic 3D buffer within 2ms median budget', () => {
    const curve = computeShapeFourier3D('MOX', 1.5);
    expect(curve.terms.length).toBeGreaterThanOrEqual(500);
    expect(curve.terms.length).toBeLessThanOrEqual(MAX_FOURIER_HARMONICS);

    // Ensure the benchmark exercises the full MAX_FOURIER_HARMONICS (512) loop bound
    const fullTerms =
      curve.terms.length >= MAX_FOURIER_HARMONICS
        ? curve.terms.slice(0, MAX_FOURIER_HARMONICS)
        : [...curve.terms, ...curve.terms].slice(0, MAX_FOURIER_HARMONICS);
    const benchCurve = { ...curve, terms: fullTerms };
    const bx = new Float32Array(LOOP_SAMPLES);
    const by = new Float32Array(LOOP_SAMPLES);
    const bz = new Float32Array(LOOP_SAMPLES);

    for (let i = 0; i < 50; i += 1) {
      evalFourierCurveBuffers3D(benchCurve, MAX_FOURIER_HARMONICS, 0, bx, by, bz);
    }

    const runs = 300;
    const timings: number[] = [];
    for (let i = 0; i < runs; i += 1) {
      const t0 = performance.now();
      evalFourierCurveBuffers3D(benchCurve, MAX_FOURIER_HARMONICS, 0.3, bx, by, bz);
      timings.push(performance.now() - t0);
    }
    timings.sort((a, b) => a - b);
    const medianMs = timings[Math.floor(runs / 2)]!;
    const p95Ms = timings[Math.floor(runs * 0.95)]!;
    console.info(
      `[perf] eval@512 (moxTerms=${curve.terms.length}, benchTerms=${benchCurve.terms.length}) median=${medianMs.toFixed(3)}ms p95=${p95Ms.toFixed(3)}ms`,
    );

    expect(benchCurve.terms.length).toBe(MAX_FOURIER_HARMONICS);
    expect(medianMs).toBeLessThanOrEqual(2.0);
  });
});
