import { describe, expect, it } from 'vitest';
import { buildLogoSvgMarkup } from '../../lib/exportLogo';
import { splitLocalSubpaths } from '../../lib/svgImport';
import {
  computeDepthModulation,
  computeLocalFaceDepth,
  computeShapeFourier3D,
  createFourierEngine,
  evalFourierCurveBuffers3D,
  evalFourierPoint3D,
  LOOP_SAMPLES,
  MAX_FOURIER_HARMONICS,
  project3D,
  unprojectToCameraPlane,
} from '../fourierEngine';
import {
  clearCustomShapes,
  buildShape3DPath,
  getCustomShapeMeta,
  getShapePolylines,
  isCustomShapeKey,
  normalizeLogoText,
  registerCustomShape,
} from '../glyphTargets';
import {
  collectReconstructedGlassWalls,
  computeGlassWallFade,
  createGlassWallWorkspace,
} from '../../lib/glassExtrusion';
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

describe('fourierEngine 3D circular astrolabe & phase-aligned morph', () => {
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
    expect(a.snapshot().trauma).toBeGreaterThan(0.4);
    expect(a.snapshot().hitStopRemaining).toBeGreaterThan(0);

    a.resetDraw();
    expect(a.snapshot().drawProgress).toBe(0);
    expect(a.snapshot().phase).toBe(0);
  });

  it('morphs smoothly between MOX and CAR preserving true 3D circle invariants (|U|=|V|=R, U⊥V) mid-morph', () => {
    const engine = createFourierEngine(42);
    for (let i = 0; i < 60; i += 1) engine.step(1 / 60, STUDIO_ORBIT);
    expect(engine.snapshot().drawProgress).toBeGreaterThan(0.35);

    engine.step(0, { ...STUDIO_ORBIT, shape: 'CAR' });
    const startSnap = engine.snapshot();
    expect(startSnap.isMorphing).toBe(true);
    expect(startSnap.morphProgress).toBe(0);
    expect(startSnap.drawProgress).toBe(1);
    expect(startSnap.curve.shape).toBe('CAR');

    // Step to mid-morph (~0.42s) and verify every 3D epicycle stays a pure circle
    for (let i = 0; i < 25; i += 1) engine.step(1 / 60, { ...STUDIO_ORBIT, shape: 'CAR' });
    const midSnap = engine.snapshot();
    expect(midSnap.isMorphing).toBe(true);
    expect(midSnap.morphProgress).toBeGreaterThan(0.35);
    expect(midSnap.morphProgress).toBeLessThan(0.7);
    for (const t of midSnap.curve.terms.slice(0, 32)) {
      const lu = Math.hypot(t.ux, t.uy, t.uz);
      const lv = Math.hypot(t.vx, t.vy, t.vz);
      const dot = t.ux * t.vx + t.uy * t.vy + t.uz * t.vz;
      expect(Math.abs(lu - t.radius)).toBeLessThan(1e-5);
      expect(Math.abs(lv - t.radius)).toBeLessThan(1e-5);
      expect(Math.abs(dot)).toBeLessThan(1e-5);
    }

    // Complete morph cleanly
    for (let i = 0; i < 40; i += 1) engine.step(1 / 60, { ...STUDIO_ORBIT, shape: 'CAR' });
    expect(engine.snapshot().isMorphing).toBe(false);
    expect(engine.snapshot().morphProgress).toBe(1);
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
    expect(Number.isFinite(snap.morphProgress)).toBe(true);
    expect(Number.isFinite(snap.displayHarmonics)).toBe(true);
    expect(Number.isFinite(snap.chaosEnergy)).toBe(true);
    expect(Number.isFinite(snap.trauma)).toBe(true);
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

  it('reconstructs sculpted 3D MOX, Cyrillic ИВАН, 404, and GT3 CAR accurately with real Z depth and recurrence parity', () => {
    expect(normalizeLogoText('  иван!!  ')).toBe('ИВАН');
    expect(normalizeLogoText('!!!')).toBe('MOX');
    expect(normalizeLogoText('ABCDEFGHIJ')).toBe('ABCDEFGH');

    const xsBuf = new Float32Array(LOOP_SAMPLES);
    const ysBuf = new Float32Array(LOOP_SAMPLES);
    const zsBuf = new Float32Array(LOOP_SAMPLES);

    for (const shape of ['MOX', 'ИВАН', '404', 'CAR'] as const) {
      const curve = computeShapeFourier3D(shape, 1.5);
      expect(curve.terms.length).toBeGreaterThan(40);
      expect(curve.maxY).toBeGreaterThan(curve.minY);

      evalFourierCurveBuffers3D(curve, MAX_FOURIER_HARMONICS, 0.35, xsBuf, ysBuf, zsBuf);
      // Verify recurrence buffer matches exact trig evaluator within 1e-4
      for (let i = 0; i < curve.sampleCount; i += 16) {
        const [ex, ey, ez] = evalFourierPoint3D(
          curve,
          i / curve.sampleCount,
          MAX_FOURIER_HARMONICS,
          0.35,
        );
        expect(Math.hypot(xsBuf[i]! - ex, ysBuf[i]! - ey, zsBuf[i]! - ez)).toBeLessThan(1e-4);
      }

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
      expect(errSum / count).toBeLessThan(0.035);
      expect(zMax - zMin).toBeGreaterThan(0.24);
    }
  });

  it('separates slop escapeRatio (> 0.15) from studio containment (=== 0) and damps chaos & trauma', () => {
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
    expect(studioEng.snapshot().trauma).toBeGreaterThan(0.5);
    for (let i = 0; i < 120; i += 1) studioEng.step(1 / 60, STUDIO_ORBIT);
    expect(studioEng.snapshot().chaosEnergy).toBeLessThan(spiked * 0.15);
    expect(studioEng.snapshot().trauma).toBeLessThan(0.02);
    expect(studioEng.snapshot().hitStopRemaining).toBe(0);
    expect(studioEng.snapshot().escapeRatio).toBe(0);
  });

  it('projects 3D points cleanly across camera rotations and zoom without NaN or collapse', () => {
    const cam: Camera3D = { yaw: 0.45, pitch: -0.25, focal: 3.6, zoom: 1.25 };
    const front = project3D(0.5, 0.2, -0.155, cam, 400, 300, 260);
    const back = project3D(0.5, 0.2, 0.155, cam, 400, 300, 260);
    expect(Number.isFinite(front.x)).toBe(true);
    expect(Number.isFinite(front.y)).toBe(true);
    expect(front.scale).toBeGreaterThan(back.scale);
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

  it('round-trips unprojectToCameraPlane -> project3D within 1e-5 across tilted cameras', () => {
    const vp = { cx: 520, cy: 360, sc: 280 };
    for (const cam of [
      { yaw: -0.34, pitch: 0.2, focal: 3.6, zoom: 1.02 },
      { yaw: 1.15, pitch: -0.42, focal: 3.6, zoom: 1.35 },
      { yaw: -2.1, pitch: 0.65, focal: 3.6, zoom: 0.8 },
    ] as const) {
      for (const [sx, sy] of [
        [520, 360],
        [680, 290],
        [340, 445],
      ] as const) {
        const [wx, wy, wz] = unprojectToCameraPlane([sx, sy], cam, vp);
        const p = project3D(wx, wy, wz, cam, vp.cx, vp.cy, vp.sc);
        expect(Math.abs(p.x - sx)).toBeLessThan(1e-5);
        expect(Math.abs(p.y - sy)).toBeLessThan(1e-5);
        expect(Math.abs(p.z)).toBeLessThan(1e-5);
      }
    }
  });

  it('registers custom 2D SVG, planar single-view sketch, and true 3D multi-angle air-sculpt cleanly', () => {
    clearCustomShapes();
    try {
      // Degenerate rejection
      expect(registerCustomShape({ label: 'BAD', kind: '2d', polylines: [[[0, 0]]] })).toBeNull();

      // 2D SVG square -> planar extrusion + clean SVG export without <circle> dot spam
      const h2d = registerCustomShape({
        label: 'figma logo!',
        kind: '2d',
        polylines: [
          [
            [0, 0],
            [100, 0],
            [100, 100],
            [0, 100],
            [0, 0],
          ],
        ],
      });
      expect(h2d).not.toBeNull();
      expect(isCustomShapeKey(h2d!.key)).toBe(true);
      expect(h2d!.isPlanar).toBe(true);
      expect(getCustomShapeMeta(h2d!.key)?.label).toBe('FIGMA LO');

      const c2d = computeShapeFourier3D(h2d!.key, 1.5);
      expect(c2d.terms.length).toBeGreaterThan(20);
      const svgOut = buildLogoSvgMarkup(h2d!.key, ['#80e3d7', '#5fd6c7', '#c8f7f1'], 1200, 675);
      expect(svgOut).toContain('<path d="M ');
      expect(svgOut).not.toContain('<circle ');

      // Planar single-view tilted sketch -> recognized as planar via camera normal -> extruded in Z
      const hPlanar = registerCustomShape({
        label: 'SKETCH',
        kind: '3d',
        strokes: [
          {
            camYaw: -0.34,
            camPitch: 0.2,
            points: [
              [-0.4, -0.3, -0.14],
              [0.4, -0.3, 0.14],
              [0.4, 0.3, 0.2],
            ],
          },
        ],
      });
      expect(hPlanar?.isPlanar).toBe(true);

      // Multi-angle 3D air-sculpt -> stays true 3D (!isPlanar) with real Z span
      const h3d = registerCustomShape({
        label: 'AIR',
        kind: '3d',
        strokes: [
          {
            camYaw: 0,
            camPitch: 0,
            points: [
              [-0.5, -0.4, 0],
              [0.5, 0.4, 0],
            ],
          },
          {
            camYaw: Math.PI * 0.5,
            camPitch: 0,
            points: [
              [0, -0.4, -0.5],
              [0, 0.4, 0.5],
            ],
          },
        ],
      });
      expect(h3d?.isPlanar).toBe(false);
      const c3d = computeShapeFourier3D(h3d!.key, 1.5);
      let zMin = Infinity;
      let zMax = -Infinity;
      for (let i = 0; i < c3d.sampleCount; i += 1) {
        const z = c3d.sampleZs[i]!;
        if (z < zMin) zMin = z;
        if (z > zMax) zMax = z;
      }
      expect(zMax - zMin).toBeGreaterThan(0.3);
    } finally {
      clearCustomShapes();
    }
  });

  it('splits local SVG subpaths on moveTo jumps and snap-closes near-closed loops', () => {
    const loopA: [number, number][] = [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
      [0, 1],
    ];
    const loopB: [number, number][] = [
      [50, 50],
      [60, 50],
      [60, 60],
    ];
    const split = splitLocalSubpaths([...loopA, ...loopB], 10);
    expect(split).toHaveLength(2);
    // loopA closes back to [0, 0]
    expect(split[0]![0]).toEqual([0, 0]);
    expect(split[0]![split[0]!.length - 1]).toEqual([0, 0]);
    expect(split[1]).toHaveLength(3);
  });

  it('modulates depth monotonically from front (alpha=1, width=1) to back (0.3, 0.55) and separates MOX glyph bboxes', () => {
    const front = computeDepthModulation(-0.4, -0.4, 0.4, 0.3, 0.55);
    const mid = computeDepthModulation(0, -0.4, 0.4, 0.3, 0.55);
    const back = computeDepthModulation(0.4, -0.4, 0.4, 0.3, 0.55);
    expect(front.t).toBeCloseTo(0, 6);
    expect(front.alpha).toBeCloseTo(1.0, 6);
    expect(front.width).toBeCloseTo(1.0, 6);

    expect(back.t).toBeCloseTo(1.0, 6);
    expect(back.alpha).toBeCloseTo(0.3, 6);
    expect(back.width).toBeCloseTo(0.55, 6);

    expect(mid.alpha).toBeGreaterThan(back.alpha);
    expect(mid.alpha).toBeLessThan(front.alpha);
    expect(mid.width).toBeGreaterThan(back.width);
    expect(mid.width).toBeLessThan(front.width);

    // Clamping + degenerate span safety
    expect(computeDepthModulation(-99, -0.4, 0.4).alpha).toBeCloseTo(1.0, 6);
    expect(computeDepthModulation(99, -0.4, 0.4).alpha).toBeCloseTo(0.3, 6);
    expect(Number.isFinite(computeDepthModulation(0, 0, 0).alpha)).toBe(true);

    // Local face depth helper: invariant to X across M..X, >= 0.9 separation at yaw = ±0.6
    const mox = computeShapeFourier3D('MOX', 1.5);
    const car = computeShapeFourier3D('CAR', 1.5);
    expect(mox.halfZ).toBeCloseTo(0.155, 4);
    expect(car.halfZ).toBeGreaterThan(0.2);

    for (const yaw of [-0.6, 0.6] as const) {
      const tFront = computeLocalFaceDepth(-0.155, mox.halfZ, yaw, 0.2);
      const tBack = computeLocalFaceDepth(0.155, mox.halfZ, yaw, 0.2);
      expect(tFront).toBeCloseTo(0, 6);
      expect(tBack).toBeCloseTo(1, 6);
      expect(tBack - tFront).toBeGreaterThanOrEqual(0.9);

      // Even though global camera-space Z differs between x=-0.8 (M) and x=+0.8 (X),
      // local face depth depends strictly on model Z and facing sign, so M front == X front
      const pM = project3D(-0.8, 0, -0.155, { yaw, pitch: 0.2, focal: 3.6, zoom: 1 }, 0, 0, 1);
      const pX = project3D(0.8, 0, -0.155, { yaw, pitch: 0.2, focal: 3.6, zoom: 1 }, 0, 0, 1);
      expect(Math.abs(pM.z - pX.z)).toBeGreaterThan(0.5);
      expect(computeLocalFaceDepth(-0.155, mox.halfZ, yaw, 0.2)).toBe(tFront);
    }

    // 180-deg back view flips which face glows
    expect(computeLocalFaceDepth(0.155, mox.halfZ, Math.PI, 0)).toBeCloseTo(0, 6);
    expect(computeLocalFaceDepth(-0.155, mox.halfZ, Math.PI, 0)).toBeCloseTo(1, 6);
    expect(computeLocalFaceDepth(0, 0, 0.6, 0.2)).toBe(0);

    // MOX yields 3 disjoint glyph polylines (M, O, X)
    const glyphs = getShapePolylines('MOX', 1.2);
    expect(glyphs.map((g) => g.char)).toEqual(['M', 'O', 'X']);
    const xRanges = glyphs.map((g) => {
      let minX = Infinity;
      let maxX = -Infinity;
      for (const poly of g.polylines) {
        for (const [px] of poly) {
          if (px < minX) minX = px;
          if (px > maxX) maxX = px;
        }
      }
      return [minX, maxX] as const;
    });
    expect(xRanges[0]![1]).toBeLessThan(xRanges[1]![0]);
    expect(xRanges[1]![1]).toBeLessThan(xRanges[2]![0]);
  });

  it('populates symmetric faceTwin for planar MOX / ИВАН and leaves CAR, CIRCLE & 3D air-sculpt unpaired (-1)', () => {
    const moxPath = buildShape3DPath('MOX', 1.5, 768);
    expect(moxPath.faceTwin.length).toBe(768);

    let paired = 0;
    let maxMirrorErr = 0;
    for (let i = 0; i < moxPath.count; i += 1) {
      const j = moxPath.faceTwin[i]!;
      if (j < 0) continue;
      expect(moxPath.penUp[i]).toBe(0);
      expect(moxPath.penUp[j]).toBe(0);
      const errXY = Math.hypot(moxPath.xs[i]! - moxPath.xs[j]!, moxPath.ys[i]! - moxPath.ys[j]!);
      if (errXY > maxMirrorErr) maxMirrorErr = errXY;
      expect(Math.abs(moxPath.zs[i]! + moxPath.zs[j]!)).toBeLessThan(1e-4);
      paired += 1;
    }
    expect(paired).toBeGreaterThan(400);
    expect(maxMirrorErr).toBeLessThan(0.05);

    // Open-stroke Cyrillic ribbon yields paired twins too without spanning Z-struts
    const ivanPath = buildShape3DPath('ИВАН', 1.5, 768);
    let ivanPaired = 0;
    for (let i = 0; i < ivanPath.count; i += 1) {
      const j = ivanPath.faceTwin[i]!;
      if (j < 0) continue;
      expect(Math.abs(ivanPath.zs[i]! + ivanPath.zs[j]!)).toBeLessThan(1e-4);
      ivanPaired += 1;
    }
    expect(ivanPaired).toBeGreaterThan(250);

    // Unpaired non-planar shapes strictly have all faceTwin = -1
    for (const shape of ['CAR', 'CIRCLE'] as const) {
      const p = buildShape3DPath(shape, 1.5, 768);
      for (let i = 0; i < p.count; i += 1) {
        expect(p.faceTwin[i]).toBe(-1);
      }
    }

    // Fading & wall collection invariants: N <= 48 -> 0, mid-morph -> 0, high chaos -> 0, CAR -> 0 quads
    expect(computeGlassWallFade(48, false, 1, 0, true)).toBe(0);
    expect(computeGlassWallFade(512, true, 0.5, 0, true)).toBe(0);
    expect(computeGlassWallFade(512, false, 1, 0.5, true)).toBe(0);
    expect(computeGlassWallFade(512, false, 1, 0, true)).toBe(1);

    const moxCurve = computeShapeFourier3D('MOX', 1.5);
    const carCurve = computeShapeFourier3D('CAR', 1.5);
    const ws = createGlassWallWorkspace(LOOP_SAMPLES);
    const xs = new Float32Array(LOOP_SAMPLES);
    const ys = new Float32Array(LOOP_SAMPLES);
    const zs = new Float32Array(LOOP_SAMPLES);
    const px = new Float32Array(LOOP_SAMPLES);
    const py = new Float32Array(LOOP_SAMPLES);
    const pz = new Float32Array(LOOP_SAMPLES);
    const cam: Camera3D = { yaw: -0.34, pitch: 0.2, focal: 3.6, zoom: 1.02 };

    evalFourierCurveBuffers3D(moxCurve, MAX_FOURIER_HARMONICS, 0, xs, ys, zs);
    for (let i = 0; i < LOOP_SAMPLES; i += 1) {
      const p = project3D(xs[i]!, ys[i]!, zs[i]!, cam, 500, 400, 300);
      px[i] = p.x;
      py[i] = p.y;
      pz[i] = p.z;
    }
    collectReconstructedGlassWalls(ws, px, py, pz, xs, ys, moxCurve);
    expect(ws.quadCount).toBeGreaterThan(80);
    expect(ws.ribCount).toBeGreaterThan(10);

    evalFourierCurveBuffers3D(carCurve, MAX_FOURIER_HARMONICS, 0, xs, ys, zs);
    collectReconstructedGlassWalls(ws, px, py, pz, xs, ys, carCurve);
    expect(ws.quadCount).toBe(0);
    expect(ws.ribCount).toBe(0);
  });
});
