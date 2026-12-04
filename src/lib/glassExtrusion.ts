import { project3D } from '../core/fourierEngine';
import type { GlyphPolyline } from '../core/glyphTargets';
import type { Camera3D, UnifiedFourierData } from '../core/types';

export const GLASS_WALL_MIN_N = 48;

export interface GlassWallWorkspace {
  readonly quadCoords: Float32Array;
  readonly ribCoords: Float32Array;
  quadCount: number;
  ribCount: number;
}

const WALL_BANDS = [
  { frac: 1.0, alpha: 0.02, colorIdx: 1 },
  { frac: 0.72, alpha: 0.02, colorIdx: 1 },
  { frac: 0.45, alpha: 0.024, colorIdx: 0 },
  { frac: 0.2, alpha: 0.024, colorIdx: 0 },
] as const;

export function createGlassWallWorkspace(maxSamples = 1024): GlassWallWorkspace {
  return {
    quadCoords: new Float32Array(maxSamples * 8),
    ribCoords: new Float32Array(maxSamples * 4),
    quadCount: 0,
    ribCount: 0,
  };
}

export function computeGlassWallFade(
  harmonics: number,
  isMorphing: boolean,
  morphProgress: number,
  chaosEnergy: number,
  active: boolean,
): number {
  if (!active) return 0;
  const nFade = Math.max(0, Math.min(1, (harmonics - GLASS_WALL_MIN_N) / 48));
  const morphFade = isMorphing ? Math.pow(Math.max(0, (morphProgress - 0.88) / 0.12), 2) : 1;
  const chaosFade = Math.max(0, 1 - chaosEnergy / 0.35);
  return nFade * morphFade * chaosFade;
}

export function collectReconstructedGlassWalls(
  ws: GlassWallWorkspace,
  pxBuf: Float32Array,
  pyBuf: Float32Array,
  pzBuf: Float32Array,
  xsBuf: Float32Array,
  ysBuf: Float32Array,
  curve: UnifiedFourierData,
): void {
  ws.quadCount = 0;
  ws.ribCount = 0;

  if (curve.shape === 'MOX_BROKEN') return;
  const n = curve.sampleCount;
  const twin = curve.faceTwin;
  if (!twin || twin.length < n) return;

  const maxQuads = ws.quadCoords.length >>> 3;
  const maxRibs = ws.ribCoords.length >>> 2;
  const quads = ws.quadCoords;
  const ribs = ws.ribCoords;

  const isFrontSample = (idx: number): boolean => {
    if (curve.penUp[idx] === 1) return false;
    const ti = twin[idx]!;
    return ti >= 0 && curve.sampleZs[idx]! < curve.sampleZs[ti]!;
  };

  const canJoin = (a: number, b: number): boolean => {
    const ja = twin[a]!;
    const jb = twin[b]!;
    const dfx = xsBuf[b]! - xsBuf[a]!;
    const dfy = ysBuf[b]! - ysBuf[a]!;
    const dbx = xsBuf[jb]! - xsBuf[ja]!;
    const dby = ysBuf[jb]! - ysBuf[ja]!;
    return dfx * dfx + dfy * dfy <= 0.04 && dbx * dbx + dby * dby <= 0.04;
  };

  // Smoothed chord cosine across span samples around i (filters 1-sample Gibbs ripple)
  const chordCos = (idx: number, span: number): number => {
    const a = (idx - span + n) % n;
    const b = (idx + span) % n;
    if (!isFrontSample(a) || !isFrontSample(b) || !canJoin(a, idx) || !canJoin(idx, b)) return 1;
    const ax = pxBuf[idx]! - pxBuf[a]!;
    const ay = pyBuf[idx]! - pyBuf[a]!;
    const bx = pxBuf[b]! - pxBuf[idx]!;
    const by = pyBuf[b]! - pyBuf[idx]!;
    const la = Math.hypot(ax, ay);
    const lb = Math.hypot(bx, by);
    if (la < 2.0 || lb < 2.0) return 1;
    return (ax * bx + ay * by) / (la * lb);
  };

  const pushRib = (idx: number, nearCheck: boolean) => {
    if (ws.ribCount >= maxRibs) return;
    const ti = twin[idx]!;
    const iNear = pzBuf[idx]! <= pzBuf[ti]!;
    const fx = iNear ? pxBuf[idx]! : pxBuf[ti]!;
    const fy = iNear ? pyBuf[idx]! : pyBuf[ti]!;
    const bx = iNear ? pxBuf[ti]! : pxBuf[idx]!;
    const by = iNear ? pyBuf[ti]! : pyBuf[idx]!;
    if (nearCheck && ws.ribCount > 0) {
      // Avoid double ribs across closed polyline start/end seam (e.g. M/O/X)
      for (let r = 0; r < ws.ribCount; r += 1) {
        const ro = r * 4;
        const dx = ribs[ro]! - fx;
        const dy = ribs[ro + 1]! - fy;
        if (dx * dx + dy * dy < 64) return;
      }
    }
    const rOff = ws.ribCount * 4;
    ribs[rOff] = fx;
    ribs[rOff + 1] = fy;
    ribs[rOff + 2] = bx;
    ribs[rOff + 3] = by;
    ws.ribCount += 1;
  };

  let lastCornerIdx = -10;
  let strokeStartIdx = -1;
  let i = 0;
  while (i < n && ws.quadCount < maxQuads) {
    if (!isFrontSample(i)) {
      strokeStartIdx = -1;
      i += 1;
      continue;
    }

    const prev1 = (i - 1 + n) % n;
    const isStart = strokeStartIdx < 0 || !isFrontSample(prev1);
    if (isStart) {
      strokeStartIdx = i;
      if (i - lastCornerIdx >= 6) {
        pushRib(i, false);
        lastCornerIdx = i;
      }
    }

    const cosI = chordCos(i, 3);
    const i1 = (i + 1) % n;
    const i2 = (i + 2) % n;
    const cosI1 = i + 1 <= n && isFrontSample(i1) ? chordCos(i1, 3) : 1;
    const cosI2 = i + 2 <= n && isFrontSample(i2) ? chordCos(i2, 3) : 1;

    // Emit crisp corner rib only at the sharpest vertex inside a real >=38deg turn (no Gibbs ticks)
    if (i - lastCornerIdx >= 8 && cosI < 0.78 && cosI <= cosI1 && cosI <= chordCos(prev1, 3)) {
      pushRib(i, false);
      lastCornerIdx = i;
    }

    // Use step=1 near turns so walls hug corners faithfully without chopping diagonally; step=2 on straights
    const nearTurn = cosI < 0.94 || cosI1 < 0.94 || cosI2 < 0.94;
    let iNext = -1;
    let usedStep = 1;

    if (!nearTurn && i + 2 <= n && isFrontSample(i1) && isFrontSample(i2) && canJoin(i, i2)) {
      iNext = i2;
      usedStep = 2;
    } else if (i + 1 <= n && isFrontSample(i1) && canJoin(i, i1)) {
      iNext = i1;
      usedStep = 1;
    }

    if (iNext < 0) {
      // Stroke / contour end: cap open ribbon endpoints cleanly unless matching an existing seam rib
      if (i - lastCornerIdx >= 6 && i - strokeStartIdx >= 4) {
        pushRib(i, true);
        lastCornerIdx = i;
      }
      strokeStartIdx = -1;
      i += 1;
      continue;
    }

    const j = twin[i]!;
    const jNext = twin[iNext]!;
    const iNear = pzBuf[i]! + pzBuf[iNext]! <= pzBuf[j]! + pzBuf[jNext]!;
    const qOff = ws.quadCount * 8;
    quads[qOff] = iNear ? pxBuf[i]! : pxBuf[j]!;
    quads[qOff + 1] = iNear ? pyBuf[i]! : pyBuf[j]!;
    quads[qOff + 2] = iNear ? pxBuf[iNext]! : pxBuf[jNext]!;
    quads[qOff + 3] = iNear ? pyBuf[iNext]! : pyBuf[jNext]!;
    quads[qOff + 4] = iNear ? pxBuf[j]! : pxBuf[i]!;
    quads[qOff + 5] = iNear ? pyBuf[j]! : pyBuf[i]!;
    quads[qOff + 6] = iNear ? pxBuf[jNext]! : pxBuf[iNext]!;
    quads[qOff + 7] = iNear ? pyBuf[jNext]! : pyBuf[iNext]!;
    ws.quadCount += 1;

    i += usedStep;
  }
}

export function collectExactPolyGlassWalls(
  ws: GlassWallWorkspace,
  glyphs: readonly GlyphPolyline[],
  baseDepth: number,
  cam: Camera3D,
  cx: number,
  cy: number,
  sc: number,
): void {
  ws.quadCount = 0;
  ws.ribCount = 0;
  const maxQuads = ws.quadCoords.length >>> 3;
  const maxRibs = ws.ribCoords.length >>> 2;
  const quads = ws.quadCoords;
  const ribs = ws.ribCoords;
  const zFront = -baseDepth;
  const zBack = baseDepth;

  for (const g of glyphs) {
    for (const poly of g.polylines) {
      if (poly.length < 2) continue;
      const start = poly[0]!;
      const end = poly[poly.length - 1]!;
      const isClosed = Math.hypot(start[0] - end[0], start[1] - end[1]) < 1e-3;
      const lim = isClosed ? poly.length - 1 : poly.length;

      for (let i = 0; i < lim; i += 1) {
        const [gx0, gy0] = poly[i]!;
        const pf = project3D(gx0, gy0, zFront, cam, cx, cy, sc);
        const pb = project3D(gx0, gy0, zBack, cam, cx, cy, sc);
        const frontNear = pf.z <= pb.z;
        const n0 = frontNear ? pf : pb;
        const f0 = frontNear ? pb : pf;

        if (ws.ribCount < maxRibs) {
          let addRib = !isClosed && (i === 0 || i === lim - 1);
          if (!addRib && (isClosed ? lim >= 3 : i > 0 && i < lim - 1)) {
            const pPrev = poly[(i - 1 + lim) % lim]!;
            const pNext = poly[(i + 1) % lim]!;
            const ax = gx0 - pPrev[0];
            const ay = gy0 - pPrev[1];
            const bx = pNext[0] - gx0;
            const by = pNext[1] - gy0;
            const la = Math.hypot(ax, ay);
            const lb = Math.hypot(bx, by);
            if (la > 1e-5 && lb > 1e-5 && (ax * bx + ay * by) / (la * lb) < 0.94) {
              addRib = true;
            }
          }
          if (addRib) {
            const rOff = ws.ribCount * 4;
            ribs[rOff] = n0.x;
            ribs[rOff + 1] = n0.y;
            ribs[rOff + 2] = f0.x;
            ribs[rOff + 3] = f0.y;
            ws.ribCount += 1;
          }
        }

        if (i + 1 < poly.length && ws.quadCount < maxQuads) {
          const [gx1, gy1] = poly[i + 1]!;
          const pf1 = project3D(gx1, gy1, zFront, cam, cx, cy, sc);
          const pb1 = project3D(gx1, gy1, zBack, cam, cx, cy, sc);
          const pairNear = pf.z + pf1.z <= pb.z + pb1.z;
          const qOff = ws.quadCount * 8;
          quads[qOff] = pairNear ? pf.x : pb.x;
          quads[qOff + 1] = pairNear ? pf.y : pb.y;
          quads[qOff + 2] = pairNear ? pf1.x : pb1.x;
          quads[qOff + 3] = pairNear ? pf1.y : pb1.y;
          quads[qOff + 4] = pairNear ? pb.x : pf.x;
          quads[qOff + 5] = pairNear ? pb.y : pf.y;
          quads[qOff + 6] = pairNear ? pb1.x : pf1.x;
          quads[qOff + 7] = pairNear ? pb1.y : pf1.y;
          ws.quadCount += 1;
        }
      }
    }
  }
}

export function renderGlassWalls(
  ctx: CanvasRenderingContext2D,
  ws: GlassWallWorkspace,
  palette: readonly [string, string, string],
  glassFade: number,
  ribWidth = 0.85,
): void {
  if (ws.quadCount <= 0 || glassFade <= 0.01) return;

  const quads = ws.quadCoords;
  const qLimit = ws.quadCount * 8;

  ctx.save();
  for (const band of WALL_BANDS) {
    ctx.fillStyle = palette[band.colorIdx];
    ctx.globalAlpha = band.alpha * glassFade;
    ctx.beginPath();
    for (let o = 0; o < qLimit; o += 8) {
      const fx0 = quads[o]!;
      const fy0 = quads[o + 1]!;
      const fx1 = quads[o + 2]!;
      const fy1 = quads[o + 3]!;
      const bx0 = quads[o + 4]!;
      const by0 = quads[o + 5]!;
      const bx1 = quads[o + 6]!;
      const by1 = quads[o + 7]!;
      if (band.frac >= 0.999) {
        ctx.moveTo(fx0, fy0);
        ctx.lineTo(fx1, fy1);
        ctx.lineTo(bx1, by1);
        ctx.lineTo(bx0, by0);
      } else {
        const mx0 = fx0 + (bx0 - fx0) * band.frac;
        const my0 = fy0 + (by0 - fy0) * band.frac;
        const mx1 = fx1 + (bx1 - fx1) * band.frac;
        const my1 = fy1 + (by1 - fy1) * band.frac;
        ctx.moveTo(fx0, fy0);
        ctx.lineTo(fx1, fy1);
        ctx.lineTo(mx1, my1);
        ctx.lineTo(mx0, my0);
      }
      ctx.closePath();
    }
    ctx.fill();
  }

  if (ws.ribCount > 0) {
    const ribs = ws.ribCoords;
    const rLimit = ws.ribCount * 4;
    ctx.strokeStyle = palette[2];
    ctx.lineWidth = ribWidth;
    ctx.globalAlpha = 0.1 * glassFade;
    ctx.beginPath();
    for (let o = 0; o < rLimit; o += 4) {
      ctx.moveTo(ribs[o]!, ribs[o + 1]!);
      ctx.lineTo(ribs[o + 2]!, ribs[o + 3]!);
    }
    ctx.stroke();
  }
  ctx.restore();
}
