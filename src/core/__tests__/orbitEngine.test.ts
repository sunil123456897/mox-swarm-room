import { describe, expect, it } from 'vitest';
import { createOrbitEngine } from '../orbitEngine';
import { deriveBuildState } from '../simReducer';
import type { PointerField } from '../types';

const IDLE_POINTER: PointerField = { active: false, x: 0, y: 0, polarity: 1, strength: 0 };
const SLOP_ORBIT = deriveBuildState({ craft: 30, rigor: 30, chaos: 50 }, 0, null).orbit;
const STUDIO_ORBIT = deriveBuildState({ craft: 90, rigor: 90, chaos: 10 }, 5, 'studio_ship').orbit;

function meanDistanceTo(positions: Float32Array, tx: number, ty: number): number {
  const count = positions.length / 2;
  let sum = 0;
  for (let i = 0; i < count; i += 1) {
    sum += Math.hypot((positions[i * 2] ?? 0) - tx, (positions[i * 2 + 1] ?? 0) - ty);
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

  it('separates slop escapeRatio (> 0.15) from studio containment (=== 0) with live motion', () => {
    const slopEngine = createOrbitEngine(42, 84);
    const studioEngine = createOrbitEngine(42, 84);
    slopEngine.setAspect(1.4);
    studioEngine.setAspect(1.4);

    for (let i = 0; i < 120; i += 1) {
      slopEngine.step(1 / 60, SLOP_ORBIT, IDLE_POINTER);
      studioEngine.step(1 / 60, STUDIO_ORBIT, IDLE_POINTER);
    }

    const slopSnap = slopEngine.snapshot();
    const studioSnap = studioEngine.snapshot();
    const meanSpeed = studioSnap.speeds.reduce((sum, s) => sum + s, 0) / studioSnap.speeds.length;

    expect(slopSnap.escapeRatio).toBeGreaterThan(0.15);
    expect(studioSnap.escapeRatio).toBe(0);
    expect(meanSpeed).toBeGreaterThan(0.08);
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
});
