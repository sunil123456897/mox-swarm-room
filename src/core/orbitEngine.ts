import { sampleShapeTargets } from './glyphTargets';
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
  const targetPositions = new Float32Array(safeCount * 2);
  const speeds = new Float32Array(safeCount);
  const bands = new Uint8Array(safeCount);
  const glyphIds = new Uint8Array(safeCount);
  const phases = new Float32Array(safeCount);

  let aspect = 1.0,
    cachedShape = '',
    cachedAspect = -1,
    lastIsGlyph = false;
  let simTime = 0,
    kineticEnergy = 0,
    escapeRatio = 0;

  function syncTargets(shape: string): void {
    if (shape === cachedShape && aspect === cachedAspect) return;
    cachedShape = shape;
    cachedAspect = aspect;
    sampleShapeTargets(shape, safeCount, aspect, targetPositions, glyphIds);
  }

  const isEscaped = (x: number, y: number, glyphMode: boolean): boolean =>
    glyphMode
      ? Math.abs(x) > aspect * 0.82 || Math.abs(y) > 0.66
      : x * x + y * y > R_NOMINAL * R_NOMINAL;

  function recomputeStats(): void {
    let energySum = 0,
      escaped = 0;
    for (let i = 0; i < safeCount; i += 1) {
      const i2 = i * 2;
      const x = positions[i2] ?? 0,
        y = positions[i2 + 1] ?? 0;
      const vx = velocities[i2] ?? 0,
        vy = velocities[i2 + 1] ?? 0;
      const sSq = vx * vx + vy * vy;
      speeds[i] = Math.sqrt(sSq);
      energySum += 0.5 * sSq;
      if (isEscaped(x, y, lastIsGlyph)) escaped += 1;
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
    const isGlyph = params.mode === 'glyph';
    const isSlop = !isGlyph && (params.mode === 'slop' || containment < 0.45);
    const shapeKey = params.shape?.trim() ?? '';
    const hasShape = shapeKey.length > 0;
    lastIsGlyph = isGlyph;

    if (isGlyph) syncTargets(hasShape ? shapeKey : 'MOX');
    else if (isSlop && hasShape) syncTargets(shapeKey);

    const isTight = containment >= 0.85;
    const wallX = aspect * 0.98,
      wallY = 0.98,
      tightCap = R_NOMINAL * 0.97;
    const glyphCapX = aspect * 0.78,
      glyphCapY = 0.62;
    const stiffness = 15 + gravity * 9,
      glyphDrag = Math.sqrt(stiffness) * 1.55;
    const ptrActive = pointer.active && Number.isFinite(pointer.x) && Number.isFinite(pointer.y);
    const ptrStrength = clampFinite(pointer.strength, 0, 4, 1);
    const pvx = clampFinite(pointer.vx ?? 0, -6, 6, 0);
    const pvy = clampFinite(pointer.vy ?? 0, -6, 6, 0);
    const hasWake = pvx * pvx + pvy * pvy > 1e-4;

    let energySum = 0,
      escaped = 0;

    for (let i = 0; i < safeCount; i += 1) {
      const i2 = i * 2;
      let x = positions[i2] ?? 0,
        y = positions[i2 + 1] ?? 0;
      let vx = velocities[i2] ?? 0,
        vy = velocities[i2 + 1] ?? 0;

      const phase = phases[i] ?? 0,
        band = bands[i] ?? 1;
      const r = Math.hypot(x, y);
      const rx = r > 1e-4 ? x / r : Math.cos(phase);
      const ry = r > 1e-4 ? y / r : Math.sin(phase);
      const tx = -ry,
        ty = rx;
      let ax = 0,
        ay = 0;

      if (isGlyph) {
        const gx = (targetPositions[i2] ?? 0) + Math.cos(simTime * 2.4 + phase) * 0.008;
        const gy = (targetPositions[i2 + 1] ?? 0) + Math.sin(simTime * 2.1 + phase * 1.3) * 0.008;
        ax +=
          (gx - x) * stiffness -
          vx * glyphDrag +
          Math.sin(simTime * 4.5 + phase * 7) * jitter * 0.75;
        ay +=
          (gy - y) * stiffness -
          vy * glyphDrag +
          Math.cos(simTime * 3.9 + phase * 9) * jitter * 0.75;
      } else if (isSlop) {
        if (hasShape) {
          const pull = 1.4 + gravity * 1.6;
          ax +=
            ((targetPositions[i2] ?? 0) - x) * pull +
            tx * swirl * 0.32 +
            Math.sin(simTime * 7.3 + phase * 11 + i * 0.37) * jitter * 2.2;
          ay +=
            ((targetPositions[i2 + 1] ?? 0) - y) * pull +
            ty * swirl * 0.32 +
            Math.cos(simTime * 6.4 + phase * 13 + i * 0.53) * jitter * 2.2;
        } else {
          const pushOut = r < 0.94 ? (0.96 - r) * 1.65 * (1 - containment) : -(r - 0.94) * 0.45;
          const radialF = pushOut - gravity * 0.25 * r;
          ax +=
            rx * radialF +
            tx * swirl * 0.45 +
            Math.sin(simTime * 7.3 + phase * 11 + i * 0.37) * jitter * 2.1;
          ay +=
            ry * radialF +
            ty * swirl * 0.45 +
            Math.cos(simTime * 6.4 + phase * 13 + i * 0.53) * jitter * 2.1;
        }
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
        const dx = pointer.x - x,
          dy = pointer.y - y;
        const rawSq = dx * dx + dy * dy;
        const dSq = rawSq + 0.08;
        const invDist = 1 / Math.sqrt(dSq);
        const f = (pointer.polarity * ptrStrength * 2.4 * invDist) / (dSq + 0.14);
        ax += dx * f;
        ay += dy * f;
        if (hasWake && rawSq < 0.1156) {
          const wake = (1 - Math.sqrt(rawSq) / 0.34) * 6.5;
          ax += pvx * wake;
          ay += pvy * wake;
        }
        if (ptrStrength > 1.0) {
          const curl = ((ptrStrength - 1.0) * pointer.polarity * 1.45 * invDist) / (dSq + 0.18);
          ax += -dy * curl;
          ay += dx * curl;
        }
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
        if (isGlyph) {
          if (x > glyphCapX) {
            x = glyphCapX;
            vx = -Math.abs(vx) * 0.4;
          } else if (x < -glyphCapX) {
            x = -glyphCapX;
            vx = Math.abs(vx) * 0.4;
          }
          if (y > glyphCapY) {
            y = glyphCapY;
            vy = -Math.abs(vy) * 0.4;
          } else if (y < -glyphCapY) {
            y = -glyphCapY;
            vy = Math.abs(vy) * 0.4;
          }
        } else {
          const nr = Math.hypot(x, y);
          if (nr > tightCap) {
            const nrx = x / nr,
              nry = y / nr;
            x = nrx * tightCap;
            y = nry * tightCap;
            const vOut = vx * nrx + vy * nry;
            if (vOut > 0) {
              vx -= nrx * vOut * 1.4;
              vy -= nry * vOut * 1.4;
            }
          }
        }
      }

      const bounce = isSlop ? 0.72 : 0.5;
      if (x > wallX) {
        x = wallX;
        vx = -Math.abs(vx) * bounce;
      } else if (x < -wallX) {
        x = -wallX;
        vx = Math.abs(vx) * bounce;
      }
      if (y > wallY) {
        y = wallY;
        vy = -Math.abs(vy) * bounce;
      } else if (y < -wallY) {
        y = -wallY;
        vy = Math.abs(vy) * bounce;
      }

      positions[i2] = x;
      positions[i2 + 1] = y;
      velocities[i2] = vx;
      velocities[i2 + 1] = vy;
      const sSq = vx * vx + vy * vy;
      speeds[i] = Math.sqrt(sSq);
      energySum += 0.5 * sSq;
      if (isEscaped(x, y, isGlyph)) escaped += 1;
    }

    kineticEnergy = energySum / safeCount;
    escapeRatio = escaped / safeCount;
  }

  function applyImpulse(ox: number, oy: number, strength: number, global: boolean): number {
    const s = clampFinite(strength, 0, 3, 1);
    const cx = clampFinite(ox, -3, 3, 0),
      cy = clampFinite(oy, -3, 3, 0);
    for (let i = 0; i < safeCount; i += 1) {
      const i2 = i * 2;
      const dx = (positions[i2] ?? 0) - cx,
        dy = (positions[i2 + 1] ?? 0) - cy;
      const r = Math.hypot(dx, dy),
        phase = phases[i] ?? 0;
      const rx = r > 1e-4 ? dx / r : Math.cos(phase),
        ry = r > 1e-4 ? dy / r : Math.sin(phase);
      const att = global ? 1 : 1 / (1 + r * 0.75);
      const rk = (0.95 + rng() * 1.15) * s * att;
      const tk = (rng() - 0.5) * (global ? 1.8 : 0.35) * s * att;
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

  const injectChaos = (strength: number): number => applyImpulse(0, 0, strength, true);
  const pulseAt = (x: number, y: number, strength: number): number =>
    applyImpulse(x, y, strength, false);
  const snapshot = (): OrbitSnapshot => ({
    count: safeCount,
    positions,
    speeds,
    bands,
    glyphIds,
    kineticEnergy,
    escapeRatio,
  });
  return { setAspect, step, injectChaos, pulseAt, snapshot };
}
