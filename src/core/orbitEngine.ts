import type { OrbitEngine, OrbitParams, OrbitSnapshot, PointerField } from './types';

const R_NOMINAL = 0.78;
const CORE_RADIUS = 0.14;
const MAX_SPEED = 4.2;
const BAND_RADII = [0.26, 0.48, 0.68] as const;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clampFinite = (v: number, min: number, max: number, fb: number): number =>
  Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fb;

export function createOrbitEngine(seed: number, count = 84): OrbitEngine {
  const safeCount = Math.max(1, Math.floor(count));
  const rng = mulberry32(seed);
  const positions = new Float32Array(safeCount * 2);
  const velocities = new Float32Array(safeCount * 2);
  const speeds = new Float32Array(safeCount);
  const bands = new Uint8Array(safeCount);
  const phases = new Float32Array(safeCount);

  let aspect = 1.0;
  let simTime = 0;
  let kineticEnergy = 0;
  let escapeRatio = 0;

  function recomputeStats(): void {
    let energySum = 0;
    let escaped = 0;
    for (let i = 0; i < safeCount; i += 1) {
      const i2 = i * 2;
      const x = positions[i2] ?? 0;
      const y = positions[i2 + 1] ?? 0;
      const vx = velocities[i2] ?? 0;
      const vy = velocities[i2 + 1] ?? 0;
      const sSq = vx * vx + vy * vy;
      speeds[i] = Math.sqrt(sSq);
      energySum += 0.5 * sSq;
      if (x * x + y * y > R_NOMINAL * R_NOMINAL) escaped += 1;
    }
    kineticEnergy = energySum / safeCount;
    escapeRatio = escaped / safeCount;
  }

  for (let i = 0; i < safeCount; i += 1) {
    const band = i % 3;
    bands[i] = band;
    phases[i] = rng() * Math.PI * 2;
    const angle = (i / safeCount) * Math.PI * 2 + (rng() - 0.5) * 0.28;
    const baseR = BAND_RADII[band] ?? 0.48;
    const r = clampFinite(baseR + (rng() - 0.5) * 0.1, 0.16, R_NOMINAL * 0.94, baseR);
    const speed = 0.32 + band * 0.08;
    const i2 = i * 2;
    positions[i2] = Math.cos(angle) * r;
    positions[i2 + 1] = Math.sin(angle) * r;
    velocities[i2] = -Math.sin(angle) * speed;
    velocities[i2 + 1] = Math.cos(angle) * speed;
  }
  recomputeStats();

  function setAspect(nextAspect: number): void {
    aspect = clampFinite(nextAspect, 0.5, 3.0, 1.0);
  }

  function step(dtSec: number, params: OrbitParams, pointer: PointerField): void {
    const dt = clampFinite(dtSec, 0, 0.05, 0) * clampFinite(params.speedScale, 0, 3, 1);
    if (dt <= 0) return;
    simTime += dt;

    const gravity = clampFinite(params.gravity, 0, 5, 1);
    const swirl = clampFinite(params.swirl, 0, 4, 0.7);
    const jitter = clampFinite(params.jitter, 0, 4, 0.1);
    const containment = clampFinite(params.containment, 0, 1, 0.8);
    const damp = Math.pow(clampFinite(params.damping, 0.5, 0.999, 0.96), dt * 60);
    const isSlop = containment < 0.45;
    const isTight = containment >= 0.85;
    const wallX = aspect * 0.98;
    const wallY = 0.98;
    const tightCap = R_NOMINAL * 0.97;
    const ptrActive = pointer.active && Number.isFinite(pointer.x) && Number.isFinite(pointer.y);
    const ptrStrength = clampFinite(pointer.strength, 0, 4, 1);

    let energySum = 0;
    let escaped = 0;

    for (let i = 0; i < safeCount; i += 1) {
      const i2 = i * 2;
      let x = positions[i2] ?? 0;
      let y = positions[i2 + 1] ?? 0;
      let vx = velocities[i2] ?? 0;
      let vy = velocities[i2 + 1] ?? 0;

      const phase = phases[i] ?? 0;
      const band = bands[i] ?? 1;
      const r = Math.hypot(x, y);
      const rx = r > 1e-4 ? x / r : Math.cos(phase);
      const ry = r > 1e-4 ? y / r : Math.sin(phase);
      const tx = -ry;
      const ty = rx;
      let ax = 0;
      let ay = 0;

      if (isSlop) {
        const pushOut = r < 0.94 ? (0.96 - r) * 1.65 * (1 - containment) : -(r - 0.94) * 0.45;
        const radialF = pushOut - gravity * 0.25 * r;
        ax += rx * radialF + tx * swirl * 0.45 + Math.sin(simTime * 7.3 + phase * 11 + i * 0.37) * jitter * 2.1;
        ay += ry * radialF + ty * swirl * 0.45 + Math.cos(simTime * 6.4 + phase * 13 + i * 0.53) * jitter * 2.1;
      } else {
        const targetR = BAND_RADII[band] ?? 0.48;
        let radialF = (targetR - r) * (3.0 + gravity * 2.5) * containment;
        if (r < CORE_RADIUS) radialF += (CORE_RADIUS - r) * 16.0;
        const vTan = vx * tx + vy * ty;
        const targetVTan = (0.28 + band * 0.08) * (0.55 + swirl * 0.8);
        const tanF = (targetVTan - vTan) * (2.6 + swirl * 1.4);
        ax += rx * radialF + tx * tanF + Math.sin(simTime * 4.5 + phase * 7) * jitter * 0.65;
        ay += ry * radialF + ty * tanF + Math.cos(simTime * 3.9 + phase * 9) * jitter * 0.65;
      }

      if (ptrActive) {
        const dx = pointer.x - x;
        const dy = pointer.y - y;
        const dSq = dx * dx + dy * dy + 0.08;
        const f = (pointer.polarity * ptrStrength * 2.4) / ((dSq + 0.14) * Math.sqrt(dSq));
        ax += dx * f;
        ay += dy * f;
      }

      vx = (vx + ax * dt) * damp;
      vy = (vy + ay * dt) * damp;
      const preSq = vx * vx + vy * vy;
      if (preSq > MAX_SPEED * MAX_SPEED) {
        const sc = MAX_SPEED / Math.sqrt(preSq);
        vx *= sc;
        vy *= sc;
      }

      x += vx * dt;
      y += vy * dt;

      if (isTight) {
        const nr = Math.hypot(x, y);
        if (nr > tightCap) {
          const nrx = x / nr;
          const nry = y / nr;
          x = nrx * tightCap;
          y = nry * tightCap;
          const vOut = vx * nrx + vy * nry;
          if (vOut > 0) {
            vx -= nrx * vOut * 1.4;
            vy -= nry * vOut * 1.4;
          }
        }
      }

      const bounce = isSlop ? 0.72 : 0.5;
      if (x > wallX) { x = wallX; vx = -Math.abs(vx) * bounce; }
      else if (x < -wallX) { x = -wallX; vx = Math.abs(vx) * bounce; }
      if (y > wallY) { y = wallY; vy = -Math.abs(vy) * bounce; }
      else if (y < -wallY) { y = -wallY; vy = Math.abs(vy) * bounce; }

      positions[i2] = x;
      positions[i2 + 1] = y;
      velocities[i2] = vx;
      velocities[i2 + 1] = vy;
      const sSq = vx * vx + vy * vy;
      speeds[i] = Math.sqrt(sSq);
      energySum += 0.5 * sSq;
      if (x * x + y * y > R_NOMINAL * R_NOMINAL) escaped += 1;
    }

    kineticEnergy = energySum / safeCount;
    escapeRatio = escaped / safeCount;
  }

  function injectChaos(strength: number): number {
    const s = clampFinite(strength, 0, 3, 1);
    for (let i = 0; i < safeCount; i += 1) {
      const i2 = i * 2;
      const x = positions[i2] ?? 0;
      const y = positions[i2 + 1] ?? 0;
      const r = Math.hypot(x, y);
      const phase = phases[i] ?? 0;
      const rx = r > 1e-4 ? x / r : Math.cos(phase);
      const ry = r > 1e-4 ? y / r : Math.sin(phase);
      const rk = (0.95 + rng() * 1.15) * s;
      const tk = (rng() - 0.5) * 1.8 * s;
      let vx = (velocities[i2] ?? 0) + rx * rk - ry * tk;
      let vy = (velocities[i2 + 1] ?? 0) + ry * rk + rx * tk;
      const sSq = vx * vx + vy * vy;
      if (sSq > MAX_SPEED * MAX_SPEED) {
        const sc = MAX_SPEED / Math.sqrt(sSq);
        vx *= sc;
        vy *= sc;
      }
      velocities[i2] = vx;
      velocities[i2 + 1] = vy;
    }
    recomputeStats();
    return kineticEnergy;
  }

  const snapshot = (): OrbitSnapshot => ({ count: safeCount, positions, speeds, bands, kineticEnergy, escapeRatio });
  return { setAspect, step, injectChaos, snapshot };
}
