import { describe, expect, it } from 'vitest';
import { buildLogoSvgMarkup } from '../../lib/exportLogo';
import { getShapePolylines, normalizeLogoText, sampleShapeTargets } from '../glyphTargets';
import { createOrbitEngine } from '../orbitEngine';
import { INITIAL_METRICS, deriveBuildState } from '../simReducer';
import type { OrbitParams, PointerField } from '../types';

const IDLE_POINTER: PointerField = { active: false, x: 0, y: 0, polarity: 1, strength: 0 };
const SLOP_ORBIT = deriveBuildState(INITIAL_METRICS, 0, null, [], {
  themeOverride: 'slop',
  shapeOverride: 'MOX_BROKEN',
}).orbit;
const STUDIO_ORBIT = deriveBuildState({ craft: 90, rigor: 90, chaos: 10 }, 5, 'studio_ship').orbit;
const RESONANCE_ORBIT: OrbitParams = {
  mode: 'resonance',
  gravity: 1.48,
  swirl: 0.94,
  damping: 0.945,
  jitter: 0.025,
  containment: 0.97,
  palette: ['#80e3d7', '#5fd6c7', '#c8f7f1'],
  speedScale: 1.0,
};

function meanDistanceTo(positions: Float32Array, tx: number, ty: number): number {
  const count = positions.length / 2;
  let sum = 0;
  for (let i = 0; i < count; i += 1) {
    sum += Math.hypot((positions[i * 2] ?? 0) - tx, (positions[i * 2 + 1] ?? 0) - ty);
  }
  return sum / count;
}

function meanTargetError(positions: Float32Array, targets: Float32Array): number {
  const count = positions.length / 2;
  let sum = 0;
  for (let i = 0; i < count; i += 1) {
    sum += Math.hypot(
      (positions[i * 2] ?? 0) - (targets[i * 2] ?? 0),
      (positions[i * 2 + 1] ?? 0) - (targets[i * 2 + 1] ?? 0),
    );
  }
  return sum / count;
}

describe('orbitEngine', () => {
  it('is strictly deterministic for the same seed', () => {
    const a = createOrbitEngine(1337, 64);
    const b = createOrbitEngine(1337, 64);
    a.setAspect(1.6);
    b.setAspect(1.6);

    for (let i = 0; i < 40; i += 1) {
      a.step(1 / 60, STUDIO_ORBIT, IDLE_POINTER);
      b.step(1 / 60, STUDIO_ORBIT, IDLE_POINTER);
    }
    expect(a.injectChaos(0.9)).toBe(b.injectChaos(0.9));
    expect(Array.from(a.snapshot().positions)).toEqual(Array.from(b.snapshot().positions));
    expect(Array.from(a.snapshot().speeds)).toEqual(Array.from(b.snapshot().speeds));
  });

  it('stays finite and non-NaN even on huge dtSec = 10.0', () => {
    const engine = createOrbitEngine(42, 84);
    engine.setAspect(1.5);
    for (let i = 0; i < 25; i += 1) engine.step(10.0, SLOP_ORBIT, IDLE_POINTER);
    engine.step(Number.NaN, STUDIO_ORBIT, IDLE_POINTER);
    engine.step(-5.0, STUDIO_ORBIT, IDLE_POINTER);

    const snap = engine.snapshot();
    expect(Number.isFinite(snap.kineticEnergy)).toBe(true);
    expect(Number.isFinite(snap.escapeRatio)).toBe(true);
    for (const v of snap.positions) expect(Number.isFinite(v)).toBe(true);
    for (const s of snap.speeds) expect(Number.isFinite(s)).toBe(true);
  });

  it('separates slop escapeRatio (> 0.15) from studio and resonance containment (=== 0) with live motion', () => {
    const slopEngine = createOrbitEngine(42, 84);
    const studioEngine = createOrbitEngine(42, 84);
    const resEngine = createOrbitEngine(42, 84);
    slopEngine.setAspect(1.4);
    studioEngine.setAspect(1.4);
    resEngine.setAspect(1.4);

    for (let i = 0; i < 120; i += 1) {
      slopEngine.step(1 / 60, SLOP_ORBIT, IDLE_POINTER);
      studioEngine.step(1 / 60, STUDIO_ORBIT, IDLE_POINTER);
      resEngine.step(1 / 60, RESONANCE_ORBIT, IDLE_POINTER);
    }

    const slopSnap = slopEngine.snapshot();
    const studioSnap = studioEngine.snapshot();
    const resSnap = resEngine.snapshot();
    const studioMeanSpeed =
      studioSnap.speeds.reduce((sum, s) => sum + s, 0) / studioSnap.speeds.length;
    const resMeanSpeed = resSnap.speeds.reduce((sum, s) => sum + s, 0) / resSnap.speeds.length;

    expect(slopSnap.escapeRatio).toBeGreaterThan(0.15);
    expect(studioSnap.escapeRatio).toBe(0);
    expect(studioMeanSpeed).toBeGreaterThan(0.005);
    expect(resSnap.escapeRatio).toBe(0);
    expect(resMeanSpeed).toBeGreaterThan(0.08);
  });

  it('pulls particles closer on polarity +1 and repels on polarity -1', () => {
    const pullEngine = createOrbitEngine(77, 84);
    const repelEngine = createOrbitEngine(77, 84);
    const tx = 0.25;
    const ty = -0.15;
    const pullPtr: PointerField = { active: true, x: tx, y: ty, polarity: 1, strength: 1.5 };
    const repelPtr: PointerField = { active: true, x: tx, y: ty, polarity: -1, strength: 1.5 };

    for (let i = 0; i < 45; i += 1) {
      pullEngine.step(1 / 60, STUDIO_ORBIT, pullPtr);
      repelEngine.step(1 / 60, STUDIO_ORBIT, repelPtr);
    }

    expect(meanDistanceTo(pullEngine.snapshot().positions, tx, ty)).toBeLessThan(
      meanDistanceTo(repelEngine.snapshot().positions, tx, ty) - 0.08,
    );
  });

  it('spikes kinetic energy on injectChaos and decays under studio damping', () => {
    const engine = createOrbitEngine(99, 84);
    for (let i = 0; i < 60; i += 1) engine.step(1 / 60, STUDIO_ORBIT, IDLE_POINTER);
    const baseline = engine.snapshot().kineticEnergy;
    const spiked = engine.injectChaos(1.2);
    expect(spiked).toBeGreaterThan(baseline * 2.0);

    for (let i = 0; i < 120; i += 1) engine.step(1 / 60, STUDIO_ORBIT, IDLE_POINTER);
    expect(engine.snapshot().kineticEnergy).toBeLessThan(spiked * 0.5);
    expect(engine.snapshot().escapeRatio).toBe(0);
  });

  it('converges particles tightly onto the MOX glyph targets in glyph mode', () => {
    const count = 96;
    const aspect = 1.45;
    const engine = createOrbitEngine(42, count);
    engine.setAspect(aspect);
    for (let i = 0; i < 150; i += 1) engine.step(1 / 60, STUDIO_ORBIT, IDLE_POINTER);

    const expected = new Float32Array(count * 2);
    sampleShapeTargets('MOX', count, aspect, expected);
    const err = meanTargetError(engine.snapshot().positions, expected);

    expect(err).toBeLessThan(0.03);
    expect(engine.snapshot().escapeRatio).toBe(0);
  });

  it('morphs cleanly across CIRCLE, 404, and Cyrillic custom words like ИВАН', () => {
    const count = 96;
    const aspect = 1.5;
    const engine = createOrbitEngine(7, count);
    engine.setAspect(aspect);
    const expected = new Float32Array(count * 2);

    expect(normalizeLogoText('  иван!!  ')).toBe('ИВАН');
    expect(normalizeLogoText('!!!')).toBe('MOX');
    expect(normalizeLogoText('ABCDEFGHIJ')).toBe('ABCDEFGH');

    for (const shape of ['CIRCLE', '404', 'ИВАН'] as const) {
      const params: OrbitParams = { ...STUDIO_ORBIT, shape };
      for (let i = 0; i < 150; i += 1) engine.step(1 / 60, params, IDLE_POINTER);
      sampleShapeTargets(shape, count, aspect, expected);
      for (const v of expected) expect(Number.isFinite(v)).toBe(true);
      expect(meanTargetError(engine.snapshot().positions, expected)).toBeLessThan(0.035);
    }
  });

  it('explodes MOX letters on injectChaos and snaps back cleanly onto targets', () => {
    const count = 96;
    const aspect = 1.4;
    const engine = createOrbitEngine(55, count);
    engine.setAspect(aspect);
    const expected = new Float32Array(count * 2);
    sampleShapeTargets('MOX', count, aspect, expected);

    for (let i = 0; i < 120; i += 1) engine.step(1 / 60, STUDIO_ORBIT, IDLE_POINTER);
    const settledErr = meanTargetError(engine.snapshot().positions, expected);
    expect(settledErr).toBeLessThan(0.03);

    engine.injectChaos(1.6);
    for (let i = 0; i < 12; i += 1) engine.step(1 / 60, STUDIO_ORBIT, IDLE_POINTER);
    const explodedErr = meanTargetError(engine.snapshot().positions, expected);
    expect(explodedErr).toBeGreaterThan(settledErr * 4);

    for (let i = 0; i < 150; i += 1) engine.step(1 / 60, STUDIO_ORBIT, IDLE_POINTER);
    expect(meanTargetError(engine.snapshot().positions, expected)).toBeLessThan(0.035);
    expect(engine.snapshot().escapeRatio).toBe(0);
  });

  it('populates per-letter glyphIds for MOX (0,1,2), IVAN (0,1,2,3), and CIRCLE (0) sorted left-to-right', () => {
    const count = 104;
    const engine = createOrbitEngine(42, count);
    engine.setAspect(1.5);

    engine.step(1 / 60, { ...STUDIO_ORBIT, shape: 'MOX' }, IDLE_POINTER);
    const moxIds = new Set(engine.snapshot().glyphIds);
    expect([...moxIds].sort((a, b) => a - b)).toEqual([0, 1, 2]);

    engine.step(1 / 60, { ...STUDIO_ORBIT, shape: 'IVAN' }, IDLE_POINTER);
    const ivanIds = new Set(engine.snapshot().glyphIds);
    expect([...ivanIds].sort((a, b) => a - b)).toEqual([0, 1, 2, 3]);

    engine.step(1 / 60, { ...STUDIO_ORBIT, shape: 'CIRCLE' }, IDLE_POINTER);
    const circleIds = new Set(engine.snapshot().glyphIds);
    expect([...circleIds]).toEqual([0]);

    const targets = new Float32Array(count * 2);
    const gids = new Uint8Array(count);
    sampleShapeTargets('MOX', count, 1.5, targets, gids);
    for (let i = 1; i < count; i += 1) {
      expect(targets[i * 2]!).toBeGreaterThanOrEqual(targets[(i - 1) * 2]! - 1e-5);
    }
  });

  it('raises kineticEnergy on pulseAt(x, y, strength) and keeps coordinates finite', () => {
    const engine = createOrbitEngine(77, 96);
    engine.setAspect(1.4);
    for (let i = 0; i < 90; i += 1) engine.step(1 / 60, STUDIO_ORBIT, IDLE_POINTER);
    const baseline = engine.snapshot().kineticEnergy;

    const pulsed = engine.pulseAt(0.25, -0.1, 1.1);
    expect(Number.isFinite(pulsed)).toBe(true);
    expect(pulsed).toBeGreaterThan(baseline * 2.0);
    expect(engine.snapshot().kineticEnergy).toBe(pulsed);
  });

  it('builds deterministic editable vector SVG markup for MOX, ИВАН, and CIRCLE', () => {
    const moxSvg1 = buildLogoSvgMarkup('MOX', STUDIO_ORBIT.palette, 1200, 675);
    const moxSvg2 = buildLogoSvgMarkup('MOX', STUDIO_ORBIT.palette, 1200, 675);
    expect(moxSvg1).toBe(moxSvg2);
    expect(moxSvg1).toContain('<g id="glyph-0" data-char="M"');
    expect(moxSvg1).toContain('<g id="glyph-1" data-char="O"');
    expect(moxSvg1).toContain('<g id="glyph-2" data-char="X"');
    expect(moxSvg1).toContain('<path d="M');
    expect(moxSvg1).toContain('#80e3d7');

    const ivanSvg = buildLogoSvgMarkup('ИВАН', STUDIO_ORBIT.palette, 1200, 675);
    expect(ivanSvg).toContain('<g id="glyph-0" data-char="И"');
    expect(ivanSvg).toContain('<g id="glyph-1" data-char="В"');
    expect(ivanSvg).toContain('<g id="glyph-2" data-char="А"');
    expect(ivanSvg).toContain('<g id="glyph-3" data-char="Н"');
    expect(ivanSvg).not.toContain('<g id="glyph-4"');

    const circlePolys = getShapePolylines('CIRCLE', 16 / 9);
    expect(circlePolys).toHaveLength(1);
    expect(circlePolys[0]?.char).toBe('CIRCLE');
    const ring = circlePolys[0]?.polylines[0];
    expect(ring?.length).toBe(49);
    expect(ring?.[0]).toEqual(ring?.[ring.length - 1]);

    const circleSvg = buildLogoSvgMarkup('CIRCLE', STUDIO_ORBIT.palette, 1200, 675);
    expect(circleSvg).toContain('<g id="glyph-0" data-char="CIRCLE"');
    expect(circleSvg).not.toContain('<g id="glyph-1"');

    const brokenPolys = getShapePolylines('MOX_BROKEN', 16 / 9);
    expect(brokenPolys.map((g) => g.char)).toEqual(['M', 'O', 'X']);
  });
});
