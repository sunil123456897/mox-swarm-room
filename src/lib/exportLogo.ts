import {
  computeDepthModulation,
  computeLocalFaceDepth,
  computeShapeFourier3D,
  evalFourierCurveBuffers3D,
  MAX_FOURIER_HARMONICS,
  project3D,
} from '../core/fourierEngine';
import { getCustomShapeMeta, getShapePolylines, isCustomShapeKey } from '../core/glyphTargets';
import type { Camera3D } from '../core/types';
import {
  collectExactPolyGlassWalls,
  collectReconstructedGlassWalls,
  computeGlassWallFade,
  createGlassWallWorkspace,
  renderGlassWalls,
} from './glassExtrusion';

export interface ExportPng3DOptions {
  readonly yaw?: number;
  readonly pitch?: number;
  readonly zoom?: number;
  readonly harmonics?: number;
}

const STUDIO_BG = '#0b0e14';
const PNG_WIDTH = 1600;
const PNG_HEIGHT = 900;
const TAU = Math.PI * 2;

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function buildLogoSvgMarkup(
  shape: string,
  palette: readonly [string, string, string],
  width: number,
  height: number,
): string {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  const cx = w * 0.5;
  const cy = h * 0.5;
  const sc = h * 0.5;
  const strokeW = Math.max(2, h * 0.0045).toFixed(2);
  const nodeR = Math.max(2.0, h * 0.0044).toFixed(2);
  const strokeColor = palette[0];
  const nodeColor = palette[2] ?? '#c8f7f1';

  const glyphs = getShapePolylines(shape, w / h);
  const glyphGroups: string[] = [];
  const nodeCircles: string[] = [];

  const isCustom = isCustomShapeKey(shape);
  for (const g of glyphs) {
    const paths: string[] = [];
    const seen = new Set<string>();
    for (const poly of g.polylines) {
      if (poly.length < 2) continue;
      const emitNodes = !isCustom && poly.length <= 24;
      const d = poly
        .map(([x, y], idx) => {
          const sx = (cx + x * sc).toFixed(2);
          const sy = (cy + y * sc).toFixed(2);
          if (emitNodes) {
            const key = `${sx},${sy}`;
            if (!seen.has(key)) {
              seen.add(key);
              nodeCircles.push(`    <circle cx="${sx}" cy="${sy}" r="${nodeR}" />`);
            }
          }
          return `${idx === 0 ? 'M' : 'L'} ${sx} ${sy}`;
        })
        .join(' ');
      paths.push(`    <path d="${d}" />`);
    }
    glyphGroups.push(
      `  <g id="glyph-${g.glyphIndex}" data-char="${g.char}" fill="none" stroke="${strokeColor}" stroke-width="${strokeW}" stroke-linecap="round" stroke-linejoin="round">`,
      ...paths,
      '  </g>',
    );
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">`,
    `  <rect id="background" width="${w}" height="${h}" fill="${STUDIO_BG}" />`,
    ...glyphGroups,
    `  <g id="nodes" fill="${nodeColor}">`,
    ...nodeCircles,
    '  </g>',
    '</svg>',
  ].join('\n');
}

export function exportLogoSvg(
  shape: string,
  palette: readonly [string, string, string],
  width: number,
  height: number,
  filename: string,
): void {
  const svg = buildLogoSvgMarkup(shape, palette, width, height);
  triggerDownload(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), filename);
}

function compositeDualBloom(
  ctx: CanvasRenderingContext2D,
  drawGlowPass: (qCtx: CanvasRenderingContext2D, scale: number) => void,
): void {
  const bloomQ = document.createElement('canvas');
  bloomQ.width = 400;
  bloomQ.height = 225;
  const qCtx = bloomQ.getContext('2d');
  const bloomE = document.createElement('canvas');
  bloomE.width = 200;
  bloomE.height = 112;
  const eCtx = bloomE.getContext('2d');
  if (!qCtx || !eCtx) return;

  qCtx.lineCap = 'round';
  qCtx.lineJoin = 'round';
  drawGlowPass(qCtx, 0.25);

  eCtx.imageSmoothingEnabled = true;
  eCtx.drawImage(bloomQ, 0, 0, bloomE.width, bloomE.height);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.imageSmoothingEnabled = true;
  ctx.globalAlpha = 0.44;
  ctx.drawImage(bloomQ, 0, 0, PNG_WIDTH, PNG_HEIGHT);
  ctx.globalAlpha = 0.24;
  ctx.drawImage(bloomE, 0, 0, PNG_WIDTH, PNG_HEIGHT);
  ctx.restore();
}

export function exportLogoPng(
  shape: string,
  palette: readonly [string, string, string],
  filename: string,
  transparent: boolean,
  options: ExportPng3DOptions = {},
): void {
  const off = document.createElement('canvas');
  off.width = PNG_WIDTH;
  off.height = PNG_HEIGHT;
  const ctx = off.getContext('2d');
  if (!ctx) return;

  const cx = PNG_WIDTH * 0.5;
  const cy = PNG_HEIGHT * 0.43;
  const sc = PNG_HEIGHT * 0.42;
  const cam: Camera3D = {
    yaw: options.yaw ?? -0.34,
    pitch: options.pitch ?? 0.2,
    focal: 3.6,
    zoom: options.zoom ?? 1.02,
  };

  const key = shape.trim().toUpperCase();
  const requestedH = Math.max(
    1,
    Math.min(MAX_FOURIER_HARMONICS, Math.round(options.harmonics ?? MAX_FOURIER_HARMONICS)),
  );
  const useExactPolys =
    requestedH >= 96 &&
    key !== 'CAR' &&
    key !== 'CIRCLE' &&
    getCustomShapeMeta(key)?.isPlanar !== false;

  const drawStudioBg = (floorCenter: { x: number; y: number }) => {
    if (transparent) return;
    ctx.fillStyle = STUDIO_BG;
    ctx.fillRect(0, 0, PNG_WIDTH, PNG_HEIGHT);
    const glow = ctx.createRadialGradient(
      cx,
      cy * 0.7,
      PNG_HEIGHT * 0.04,
      cx,
      cy,
      PNG_WIDTH * 0.48,
    );
    glow.addColorStop(0, 'rgba(128, 227, 215, 0.14)');
    glow.addColorStop(1, 'rgba(128, 227, 215, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, PNG_WIDTH, PNG_HEIGHT);

    const floorR = sc * 1.75;
    ctx.save();
    ctx.translate(floorCenter.x, floorCenter.y);
    ctx.scale(1, 0.2);
    const floorSpot = ctx.createRadialGradient(0, 0, sc * 0.08, 0, 0, floorR);
    floorSpot.addColorStop(0, 'rgba(128, 227, 215, 0.13)');
    floorSpot.addColorStop(0.55, 'rgba(128, 227, 215, 0.032)');
    floorSpot.addColorStop(1, 'rgba(11, 14, 20, 0)');
    ctx.fillStyle = floorSpot;
    ctx.beginPath();
    ctx.arc(0, 0, floorR, 0, TAU);
    ctx.fill();
    ctx.restore();
  };

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (useExactPolys) {
    const glyphs = getShapePolylines(shape, PNG_WIDTH / PNG_HEIGHT);
    const baseDepth = key === 'MOX_BROKEN' ? 0.2 : 0.155;
    let maxY = 0.22;
    for (const g of glyphs) {
      for (const poly of g.polylines) {
        for (const [, py] of poly) {
          if (py > maxY) maxY = py;
        }
      }
    }
    const floorY = Math.max(0.35, maxY + 0.13);
    const floorCenter = project3D(0, floorY, 0, cam, cx, cy, sc);
    drawStudioBg(floorCenter);

    const traceFace = (
      targetCtx: CanvasRenderingContext2D,
      front: boolean,
      scaleFactor: number,
      mirrorToFloor: boolean,
    ) => {
      targetCtx.beginPath();
      for (const g of glyphs) {
        const zShift = key === 'MOX_BROKEN' ? (g.glyphIndex - 1) * 0.12 : 0;
        const z = (front ? -baseDepth : baseDepth) + zShift;
        for (const poly of g.polylines) {
          if (poly.length < 2) continue;
          const start = poly[0]!;
          const end = poly[poly.length - 1]!;
          const isClosed = Math.hypot(start[0] - end[0], start[1] - end[1]) < 1e-3;
          const lim = isClosed ? poly.length - 1 : poly.length;
          for (let i = 0; i < lim; i += 1) {
            const [gx, gy] = poly[i]!;
            const py = mirrorToFloor ? floorY + Math.max(0, floorY - gy) * 0.28 : gy;
            const p = project3D(gx, py, z, cam, cx, cy, sc);
            if (i === 0) targetCtx.moveTo(p.x * scaleFactor, p.y * scaleFactor);
            else targetCtx.lineTo(p.x * scaleFactor, p.y * scaleFactor);
          }
          if (isClosed) targetCtx.closePath();
        }
      }
    };

    if (!transparent) {
      const reflGrad = ctx.createLinearGradient(
        0,
        floorCenter.y,
        0,
        Math.min(PNG_HEIGHT - 68, floorCenter.y + 135),
      );
      reflGrad.addColorStop(0, 'rgba(128, 227, 215, 0.08)');
      reflGrad.addColorStop(0.5, 'rgba(128, 227, 215, 0.02)');
      reflGrad.addColorStop(1, 'rgba(128, 227, 215, 0)');
      ctx.save();
      ctx.strokeStyle = reflGrad;
      ctx.lineWidth = 1.5;
      traceFace(ctx, false, 1, true);
      ctx.stroke();
      traceFace(ctx, true, 1, true);
      ctx.stroke();
      ctx.restore();
    }

    const backDepth = computeDepthModulation(1, 0, 1);
    const frontDepth = computeDepthModulation(0, 0, 1);
    const glassFade = computeGlassWallFade(requestedH, false, 1, 0, key !== 'MOX_BROKEN');

    if (glassFade > 0.01) {
      const ws = createGlassWallWorkspace(1024);
      collectExactPolyGlassWalls(ws, glyphs, baseDepth, cam, cx, cy, sc);
      renderGlassWalls(ctx, ws, palette, glassFade, 1.05);
    }

    // Back 3D plane (depth-dimmed matching OrbitCanvas DEPTH_ALPHA_BACK / DEPTH_WIDTH_BACK)
    ctx.save();
    ctx.strokeStyle = palette[1];
    ctx.lineWidth = 4.4 * backDepth.width;
    ctx.globalAlpha = backDepth.alpha;
    traceFace(ctx, false, 1, false);
    ctx.stroke();
    ctx.restore();

    // Front 3D plane + bright specular white-mint core
    ctx.save();
    ctx.strokeStyle = palette[0];
    ctx.lineWidth = 4.4 * frontDepth.width;
    ctx.globalAlpha = frontDepth.alpha;
    traceFace(ctx, true, 1, false);
    ctx.stroke();
    ctx.strokeStyle = '#e6fffa';
    ctx.lineWidth = 1.7;
    ctx.globalAlpha = 0.88;
    ctx.stroke();
    ctx.restore();

    // Dual-buffer bilinear HDR bloom on front plane only (matching live studio optics)
    compositeDualBloom(ctx, (qCtx, scale) => {
      qCtx.strokeStyle = palette[0];
      qCtx.lineWidth = 4.2;
      qCtx.globalAlpha = 0.82;
      traceFace(qCtx, true, scale, false);
      qCtx.stroke();

      qCtx.strokeStyle = '#ffffff';
      qCtx.lineWidth = 1.8;
      qCtx.globalAlpha = 0.68;
      qCtx.stroke();
    });

    off.toBlob((blob) => {
      if (blob) triggerDownload(blob, filename);
    }, 'image/png');
    return;
  }

  const curve = computeShapeFourier3D(shape, PNG_WIDTH / PNG_HEIGHT);
  const harmonics = Math.max(1, Math.min(curve.terms.length || 1, requestedH));
  const n = curve.sampleCount;
  const skipPenUp = harmonics >= 7;
  const floorY =
    curve.shape === 'CAR' ? Math.max(0.3, curve.maxY + 0.004) : Math.max(0.35, curve.maxY + 0.13);
  const floorCenter = project3D(0, floorY, 0, cam, cx, cy, sc);
  drawStudioBg(floorCenter);

  const xs = new Float32Array(n);
  const ys = new Float32Array(n);
  const zs = new Float32Array(n);
  evalFourierCurveBuffers3D(curve, harmonics, 0, xs, ys, zs);

  const px = new Float32Array(n);
  const py = new Float32Array(n);
  const pz = new Float32Array(n);
  const localT = new Float32Array(n);
  let zMin = Infinity;
  let zMax = -Infinity;
  for (let i = 0; i < n; i += 1) {
    const p = project3D(xs[i]!, ys[i]!, zs[i]!, cam, cx, cy, sc);
    px[i] = p.x;
    py[i] = p.y;
    pz[i] = p.z;
    localT[i] = computeLocalFaceDepth(zs[i]!, curve.halfZ, cam.yaw, cam.pitch);
    if (p.z < zMin) zMin = p.z;
    if (p.z > zMax) zMax = p.z;
  }
  const invSpan = 1 / Math.max(0.05, zMax - zMin);

  if (!transparent) {
    const reflGrad = ctx.createLinearGradient(
      0,
      floorCenter.y,
      0,
      Math.min(PNG_HEIGHT - 68, floorCenter.y + 135),
    );
    reflGrad.addColorStop(0, 'rgba(128, 227, 215, 0.08)');
    reflGrad.addColorStop(0.5, 'rgba(128, 227, 215, 0.02)');
    reflGrad.addColorStop(1, 'rgba(128, 227, 215, 0)');

    ctx.save();
    ctx.strokeStyle = reflGrad;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    let down = false;
    for (let i = 0; i <= n; i += 1) {
      const idx = i % n;
      if (skipPenUp && curve.penUp[idx] === 1) {
        down = false;
        continue;
      }
      const yRefl = floorY + Math.max(0, floorY - ys[idx]!) * 0.28;
      const p = project3D(xs[idx]!, yRefl, zs[idx]!, cam, cx, cy, sc);
      if (!down) {
        ctx.moveTo(p.x, p.y);
        down = true;
      } else {
        ctx.lineTo(p.x, p.y);
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  const glassFade = computeGlassWallFade(harmonics, false, 1, 0, key !== 'MOX_BROKEN');
  if (glassFade > 0.01) {
    const ws = createGlassWallWorkspace(n);
    collectReconstructedGlassWalls(ws, px, py, pz, xs, ys, curve);
    renderGlassWalls(ctx, ws, palette, glassFade, 1.2);
  }

  const bands = 8;
  const localBands = 5;
  for (let b = 0; b < bands; b += 1) {
    for (let lb = localBands - 1; lb >= 0; lb -= 1) {
      const tBand = lb / (localBands - 1);
      const depth = computeDepthModulation(tBand, 0, 1);
      const lw = 4.4 * depth.width;
      const alpha = depth.alpha;
      const color = tBand < 0.5 ? palette[0] : palette[1];

      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = lw;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      let lastRun = -1;
      for (let i = 1; i <= n; i += 1) {
        const i1 = i % n;
        const i0 = (i1 - 1 + n) % n;
        if (skipPenUp && (curve.penUp[i0] === 1 || curve.penUp[i1] === 1)) {
          lastRun = -1;
          continue;
        }
        const zMid = (pz[i0]! + pz[i1]!) * 0.5;
        const bi = Math.min(bands - 1, Math.max(0, Math.floor((zMax - zMid) * invSpan * bands)));
        if (bi !== b) {
          lastRun = -1;
          continue;
        }
        const tMid = (localT[i0]! + localT[i1]!) * 0.5;
        const lbi = Math.min(localBands - 1, Math.max(0, Math.round(tMid * (localBands - 1))));
        if (lbi !== lb) {
          lastRun = -1;
          continue;
        }
        if (lastRun !== i0) ctx.moveTo(px[i0]!, py[i0]!);
        ctx.lineTo(px[i1]!, py[i1]!);
        lastRun = i1;
      }
      ctx.stroke();
      if (lb === 0) {
        ctx.strokeStyle = '#e6fffa';
        ctx.lineWidth = 1.6;
        ctx.globalAlpha = 0.82;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  compositeDualBloom(ctx, (qCtx, scale) => {
    qCtx.strokeStyle = palette[0];
    qCtx.lineWidth = 3.4;
    qCtx.globalAlpha = 0.64;
    qCtx.beginPath();
    let bloomRun = -1;
    for (let i = 1; i <= n; i += 1) {
      const i1 = i % n;
      const i0 = (i1 - 1 + n) % n;
      if (skipPenUp && (curve.penUp[i0] === 1 || curve.penUp[i1] === 1)) {
        bloomRun = -1;
        continue;
      }
      if ((localT[i0]! + localT[i1]!) * 0.5 > 0.4) {
        bloomRun = -1;
        continue;
      }
      if (bloomRun !== i0) qCtx.moveTo(px[i0]! * scale, py[i0]! * scale);
      qCtx.lineTo(px[i1]! * scale, py[i1]! * scale);
      bloomRun = i1;
    }
    qCtx.stroke();
  });

  off.toBlob((blob) => {
    if (blob) triggerDownload(blob, filename);
  }, 'image/png');
}
