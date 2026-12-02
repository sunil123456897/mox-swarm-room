import { describe, expect, it } from 'vitest';
import { buildLogoSvgMarkup } from '../../lib/exportLogo';
import {
  computeShapeFourier3D,
  createFourierEngine,
  evalFourierPoint3D,
  MAX_FOURIER_HARMONICS,
  project3D,
} from '../fourierEngine';
import { normalizeLogoText } from '../glyphTargets';
import { deriveBuildState, INITIAL_METRICS } from '../simReducer';
import type { Camera3D } from '../types';

const SLOP_ORBIT = deriveBuildState(INITIAL_METRICS, 0, null, [], {
  themeOverride: 'slop',
  shapeOverride: 'MOX_BROKEN',
}).orbit;
const STUDIO_ORBIT = deriveBuildState({ craft: 90, rigor: 90, chaos: 10 }, 5, 'studio_ship').orbit;
const CLAUDE_ORBIT = deriveBuildState({ craft: 52, rigor: 30, chaos: 40 }, 1, null, [], {
  shapeOverride: 'CIRCLE',
}).orbit;

describe('fourierEngine 3D real-vector astrolabe', () => {
  it('is strictly deterministic for the same seed and progresses live draw from 0.24 -> 1.0', () => {
    const a = createFourierEngine(1337);
    const b = createFourierEngine(1337);
    a.setAspect(1.6);
    b.setAspect(1.6);

    expect(a.snapshot().drawProgress).toBeGreaterThan(0.15);
    expect(a.snapshot().drawProgress).toBeLessThan(0.5);

    for (let i = 0; i < 40; i += 1) {
      a.step(1 / 60, STUDIO_ORBIT);
      b.step(1 / 60, STUDIO_ORBIT);
    }
    expect(a.injectChaos(0.9)).toBe(b.injectChaos(0.9));
    expect(a.snapshot().phase).toBe(b.snapshot().phase);
    expect(a.snapshot().drawProgress).toBe(b.snapshot().drawProgress);
    expect(a.snapshot().chaosEnergy).toBe(b.snapshot().chaosEnergy);

    a.resetDraw();
    expect(a.snapshot().drawProgress).toBe(0);
    expect(a.snapshot().phase).toBe(0);
  });

  it('resets drawProgress to 0 when shape changes so the new object draws live from scratch', () => {
    const engine = createFourierEngine(42);
    for (let i = 0; i < 120; i += 1) engine.step(1 / 60, STUDIO_ORBIT);
    expect(engine.snapshot().drawProgress).toBeGreaterThan(0.5);

    engine.step(0, { ...STUDIO_ORBIT, shape: 'CAR' });
    expect(engine.snapshot().drawProgress).toBe(0);
    expect(engine.snapshot().curve.shape).toBe('CAR');
  });

  it('stays finite and non-NaN even on huge dtSec = 10.0, NaN, and negative dt', () => {
    const engine = createFourierEngine(42);
    engine.setAspect(1.5);
    for (let i = 0; i < 25; i += 1) engine.step(10.0, SLOP_ORBIT);
    engine.step(Number.NaN, STUDIO_ORBIT);
    engine.step(-5.0, STUDIO_ORBIT);

    const snap = engine.snapshot();
    expect(Number.isFinite(snap.phase)).toBe(true);
    expect(Number.isFinite(snap.drawProgress)).toBe(true);
    expect(Number.isFinite(snap.chaosEnergy)).toBe(true);
    expect(Number.isFinite(snap.escapeRatio)).toBe(true);
    expect(snap.curve.terms.length).toBeGreaterThan(0);
  });

  it('decomposes every term into a true 3D circle (|U|=|V|=R, U⊥V) and collapses CIRCLE at N=1', () => {
    expect(CLAUDE_ORBIT.harmonics).toBe(1);
    const moxCurve = computeShapeFourier3D('MOX', 1.5);
    for (const t of moxCurve.terms.slice(0, 24)) {
      const lu = Math.hypot(t.ux, t.uy, t.uz);
      const lv = Math.hypot(t.vx, t.vy, t.vz);
      const dot = t.ux * t.vx + t.uy * t.vy + t.uz * t.vz;
      expect(Math.abs(lu - t.radius)).toBeLessThan(1e-5);
      expect(Math.abs(lv - t.radius)).toBeLessThan(1e-5);
      expect(Math.abs(dot)).toBeLessThan(1e-5);
    }

    const curve = computeShapeFourier3D('CIRCLE', 1.5);
    expect(curve.terms.length).toBeGreaterThanOrEqual(1);

    let maxErr = 0;
    let zMin = Infinity;
    let zMax = -Infinity;
    for (let i = 0; i < curve.sampleCount; i += 1) {
      const [fx, fy, fz] = evalFourierPoint3D(curve, i / curve.sampleCount, 1, 0);
      const err = Math.hypot(
        fx - (curve.sampleXs[i] ?? 0),
        fy - (curve.sampleYs[i] ?? 0),
        fz - (curve.sampleZs[i] ?? 0),
      );
      if (err > maxErr) maxErr = err;
      if (fz < zMin) zMin = fz;
      if (fz > zMax) zMax = fz;
    }
    expect(maxErr).toBeLessThan(1e-4);
    expect(zMax - zMin).toBeGreaterThan(0.2);
  });

  it('reconstructs bold 3D MOX, Cyrillic ИВАН, 404, and 3D sports CAR accurately at 160 circles with real Z depth', () => {
    expect(normalizeLogoText('  иван!!  ')).toBe('ИВАН');
    expect(normalizeLogoText('!!!')).toBe('MOX');
    expect(normalizeLogoText('ABCDEFGHIJ')).toBe('ABCDEFGH');

    for (const shape of ['MOX', 'ИВАН', '404', 'CAR'] as const) {
      const curve = computeShapeFourier3D(shape, 1.5);
      expect(curve.terms.length).toBeGreaterThan(40);
      let errSum = 0;
      let count = 0;
      let zMin = Infinity;
      let zMax = -Infinity;

      for (let i = 0; i < curve.sampleCount; i += 1) {
        if (curve.penUp[i] === 1) continue;
        const [fx, fy, fz] = evalFourierPoint3D(
          curve,
          i / curve.sampleCount,
          MAX_FOURIER_HARMONICS,
          0,
        );
        errSum += Math.hypot(
          fx - (curve.sampleXs[i] ?? 0),
          fy - (curve.sampleYs[i] ?? 0),
          fz - (curve.sampleZs[i] ?? 0),
        );
        if (fz < zMin) zMin = fz;
        if (fz > zMax) zMax = fz;
        count += 1;
      }

      expect(count).toBeGreaterThan(80);
      expect(errSum / count).toBeLessThan(0.055);
      expect(zMax - zMin).toBeGreaterThan(0.22);
    }
  });

  it('separates slop escapeRatio (> 0.15) from studio containment (=== 0) and damps chaos', () => {
    const slopEng = createFourierEngine(42);
    const studioEng = createFourierEngine(42);
    for (let i = 0; i < 60; i += 1) {
      slopEng.step(1 / 60, SLOP_ORBIT);
      studioEng.step(1 / 60, STUDIO_ORBIT);
    }
    expect(slopEng.snapshot().escapeRatio).toBeGreaterThan(0.15);
    expect(studioEng.snapshot().escapeRatio).toBe(0);

    const spiked = studioEng.injectChaos(1.4);
    expect(spiked).toBeGreaterThan(0.8);
    for (let i = 0; i < 120; i += 1) studioEng.step(1 / 60, STUDIO_ORBIT);
    expect(studioEng.snapshot().chaosEnergy).toBeLessThan(spiked * 0.15);
    expect(studioEng.snapshot().escapeRatio).toBe(0);
  });

  it('projects 3D points cleanly across camera rotations and zoom without NaN or collapse', () => {
    const cam: Camera3D = { yaw: 0.45, pitch: -0.25, focal: 3.6, zoom: 1.25 };
    const front = project3D(0.5, 0.2, 0.15, cam, 400, 300, 260);
    const back = project3D(0.5, 0.2, -0.15, cam, 400, 300, 260);
    expect(Number.isFinite(front.x)).toBe(true);
    expect(Number.isFinite(front.y)).toBe(true);
    expect(Math.hypot(front.x - back.x, front.y - back.y)).toBeGreaterThan(10);
  });

  it('builds deterministic editable Figma SVG markup with bold MOX paths and per-letter groups', () => {
    const palette: readonly [string, string, string] = ['#80e3d7', '#5fd6c7', '#c8f7f1'];
    const moxSvg = buildLogoSvgMarkup('MOX', palette, 1200, 675);
    const moxSvgRepeat = buildLogoSvgMarkup('MOX', palette, 1200, 675);

    expect(moxSvg).toBe(moxSvgRepeat);
    expect(moxSvg).toContain('<g id="glyph-0" data-char="M"');
    expect(moxSvg).toContain('<g id="glyph-1" data-char="O"');
    expect(moxSvg).toContain('<g id="glyph-2" data-char="X"');
    expect(moxSvg).toContain('<path d="M ');
    expect(moxSvg).toContain('#80e3d7');

    const ivanSvg = buildLogoSvgMarkup('ИВАН', palette, 1200, 675);
    expect(ivanSvg).toContain('<g id="glyph-0" data-char="И"');
    expect(ivanSvg).toContain('<g id="glyph-3" data-char="Н"');

    const circleSvg = buildLogoSvgMarkup('CIRCLE', palette, 800, 600);
    expect(circleSvg).toContain('<g id="glyph-0" data-char="CIRCLE"');
  });
});
