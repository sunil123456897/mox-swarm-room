import { describe, expect, it } from 'vitest';
import { buildLogoSvgMarkup } from '../../lib/exportLogo';
import {
  computeShapeFourier,
  createFourierEngine,
  evalFourierPoint,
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

describe('fourierEngine & 3D epicycles', () => {
  it('is strictly deterministic for the same seed', () => {
    const a = createFourierEngine(1337);
    const b = createFourierEngine(1337);
    a.setAspect(1.6);
    b.setAspect(1.6);

    for (let i = 0; i < 40; i += 1) {
      a.step(1 / 60, STUDIO_ORBIT);
      b.step(1 / 60, STUDIO_ORBIT);
    }
    expect(a.injectChaos(0.9)).toBe(b.injectChaos(0.9));
    expect(a.snapshot().phase).toBe(b.snapshot().phase);
    expect(a.snapshot().chaosEnergy).toBe(b.snapshot().chaosEnergy);
  });

  it('stays finite and non-NaN even on huge dtSec = 10.0, NaN, and negative dt', () => {
    const engine = createFourierEngine(42);
    engine.setAspect(1.5);
    for (let i = 0; i < 25; i += 1) engine.step(10.0, SLOP_ORBIT);
    engine.step(Number.NaN, STUDIO_ORBIT);
    engine.step(-5.0, STUDIO_ORBIT);

    const snap = engine.snapshot();
    expect(Number.isFinite(snap.phase)).toBe(true);
    expect(Number.isFinite(snap.chaosEnergy)).toBe(true);
    expect(Number.isFinite(snap.escapeRatio)).toBe(true);
    expect(snap.glyphs.length).toBeGreaterThan(0);
  });

  it('collapses any glyph into an exact circle of constant radius at harmonics = 1', () => {
    expect(CLAUDE_ORBIT.harmonics).toBe(1);
    const glyphs = computeShapeFourier('MOX', 1.5);
    expect(glyphs).toHaveLength(3);

    for (const g of glyphs) {
      const radii: number[] = [];
      for (let i = 0; i < 32; i += 1) {
        const [x, y] = evalFourierPoint(g, i / 32, 1, 0);
        radii.push(Math.hypot(x - g.cx, y - g.cy));
      }
      const r0 = radii[0]!;
      expect(r0).toBeGreaterThan(0.05);
      for (const r of radii) {
        expect(Math.abs(r - r0)).toBeLessThan(1e-5);
      }
    }
  });

  it('reconstructs MOX and Cyrillic custom words accurately at 36 harmonics', () => {
    expect(normalizeLogoText('  иван!!  ')).toBe('ИВАН');
    expect(normalizeLogoText('!!!')).toBe('MOX');
    expect(normalizeLogoText('ABCDEFGHIJ')).toBe('ABCDEFGH');

    for (const shape of ['MOX', 'ИВАН', '404', 'CIRCLE'] as const) {
      const glyphs = computeShapeFourier(shape, 1.5);
      expect(glyphs.length).toBeGreaterThan(0);
      let errSum = 0;
      let count = 0;
      for (const g of glyphs) {
        for (let i = 0; i < g.sampleCount; i += 1) {
          if (g.penUp[i] === 1) continue;
          const [fx, fy] = evalFourierPoint(g, i / g.sampleCount, 36, 0);
          errSum += Math.hypot(fx - (g.sampleXs[i] ?? 0), fy - (g.sampleYs[i] ?? 0));
          count += 1;
        }
      }
      expect(count).toBeGreaterThan(0);
      expect(errSum / count).toBeLessThan(0.045);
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

  it('projects 3D points cleanly across camera rotations without NaN or collapse', () => {
    const cam: Camera3D = { yaw: 0.45, pitch: -0.25, focal: 3.4 };
    const front = project3D(0.5, 0.2, 0.14, cam, 400, 300, 260);
    const back = project3D(0.5, 0.2, -0.14, cam, 400, 300, 260);
    expect(Number.isFinite(front.x)).toBe(true);
    expect(Number.isFinite(front.y)).toBe(true);
    expect(Math.hypot(front.x - back.x, front.y - back.y)).toBeGreaterThan(10);
  });

  it('builds deterministic editable Figma SVG markup with per-letter groups and path strokes', () => {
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
