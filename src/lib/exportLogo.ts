import {
  computeShapeFourier3D,
  evalFourierPoint3D,
  MAX_FOURIER_HARMONICS,
  project3D,
} from '../core/fourierEngine';
import { getShapePolylines } from '../core/glyphTargets';
import type { Camera3D } from '../core/types';

export interface ExportPng3DOptions {
  readonly yaw?: number;
  readonly pitch?: number;
  readonly zoom?: number;
  readonly harmonics?: number;
}

const STUDIO_BG = '#0b0e14';
const PNG_WIDTH = 1600;
const PNG_HEIGHT = 900;
const FLOOR_Y = 0.62;

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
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

  for (const g of glyphs) {
    const paths: string[] = [];
    const seen = new Set<string>();
    for (const poly of g.polylines) {
      if (poly.length < 2) continue;
      const d = poly
        .map(([x, y], idx) => {
          const sx = (cx + x * sc).toFixed(2);
          const sy = (cy + y * sc).toFixed(2);
          const key = `${sx},${sy}`;
          if (!seen.has(key)) {
            seen.add(key);
            nodeCircles.push(`    <circle cx="${sx}" cy="${sy}" r="${nodeR}" />`);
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
  const cy = PNG_HEIGHT * 0.42;
  const sc = PNG_HEIGHT * 0.41;
  const cam: Camera3D = {
    yaw: options.yaw ?? -0.36,
    pitch: options.pitch ?? 0.24,
    focal: 3.6,
    zoom: options.zoom ?? 1.0,
  };

  if (!transparent) {
    ctx.fillStyle = STUDIO_BG;
    ctx.fillRect(0, 0, PNG_WIDTH, PNG_HEIGHT);
    const glow = ctx.createRadialGradient(cx, cy, PNG_HEIGHT * 0.04, cx, cy, PNG_WIDTH * 0.46);
    glow.addColorStop(0, 'rgba(128, 227, 215, 0.14)');
    glow.addColorStop(1, 'rgba(128, 227, 215, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, PNG_WIDTH, PNG_HEIGHT);

    // Subtle studio perspective floor grid anchored safely above bottom margin
    const floorCenter = project3D(0, FLOOR_Y, 0, cam, cx, cy, sc);
    const gridGrad = ctx.createRadialGradient(
      floorCenter.x,
      floorCenter.y,
      sc * 0.15,
      floorCenter.x,
      floorCenter.y,
      sc * 1.9,
    );
    gridGrad.addColorStop(0, 'rgba(128, 227, 215, 0.14)');
    gridGrad.addColorStop(0.7, 'rgba(128, 227, 215, 0.05)');
    gridGrad.addColorStop(1, 'rgba(128, 227, 215, 0)');
    ctx.save();
    ctx.strokeStyle = gridGrad;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    for (let i = -2; i <= 2; i += 1) {
      const fz = (i / 2) * 0.58;
      const a = project3D(-1.55, FLOOR_Y, fz, cam, cx, cy, sc);
      const b = project3D(1.55, FLOOR_Y, fz, cam, cx, cy, sc);
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    for (let i = -4; i <= 4; i += 1) {
      const fx = (i / 4) * 1.55;
      const a = project3D(fx, FLOOR_Y, -0.58, cam, cx, cy, sc);
      const b = project3D(fx, FLOOR_Y, 0.58, cam, cx, cy, sc);
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
    ctx.restore();
  }

  const curve = computeShapeFourier3D(shape, PNG_WIDTH / PNG_HEIGHT);
  const harmonics = Math.max(
    1,
    Math.min(
      curve.terms.length || 1,
      Math.min(MAX_FOURIER_HARMONICS, Math.round(options.harmonics ?? 144)),
    ),
  );
  const n = curve.sampleCount;
  const skipPenUp = harmonics >= 7;

  const xs = new Float32Array(n);
  const ys = new Float32Array(n);
  const zs = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const [fx, fy, fz] = evalFourierPoint3D(curve, i / n, harmonics, 0);
    xs[i] = fx;
    ys[i] = fy;
    zs[i] = fz;
  }

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Smoothly faded studio floor reflection ending well above bottom margin (>= 70px clearance)
  if (!transparent) {
    const floorTop = project3D(0, FLOOR_Y, 0, cam, cx, cy, sc).y;
    const reflGrad = ctx.createLinearGradient(
      0,
      floorTop,
      0,
      Math.min(PNG_HEIGHT - 68, floorTop + 170),
    );
    reflGrad.addColorStop(0, 'rgba(128, 227, 215, 0.16)');
    reflGrad.addColorStop(0.65, 'rgba(128, 227, 215, 0.05)');
    reflGrad.addColorStop(1, 'rgba(128, 227, 215, 0)');

    ctx.save();
    ctx.strokeStyle = reflGrad;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    let down = false;
    for (let i = 0; i <= n; i += 1) {
      const idx = i % n;
      if (skipPenUp && curve.penUp[idx] === 1) {
        down = false;
        continue;
      }
      const yRefl = FLOOR_Y + (FLOOR_Y - (ys[idx] ?? 0)) * 0.28;
      const p = project3D(xs[idx] ?? 0, yRefl, zs[idx] ?? 0, cam, cx, cy, sc);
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

  // Soft bloom + sharp depth-layered 3D Fourier sculpture
  const strokeDepth = (wantNear: boolean, color: string, lineW: number, alpha: number) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineW;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    let down = false;
    for (let i = 0; i <= n; i += 1) {
      const idx = i % n;
      if (skipPenUp && curve.penUp[idx] === 1) {
        down = false;
        continue;
      }
      const p = project3D(xs[idx] ?? 0, ys[idx] ?? 0, zs[idx] ?? 0, cam, cx, cy, sc);
      const isNear = p.z <= 0.04;
      if (isNear !== wantNear) {
        if (down) {
          ctx.lineTo(p.x, p.y);
          down = false;
        }
        continue;
      }
      if (!down) {
        ctx.moveTo(p.x, p.y);
        down = true;
      } else {
        ctx.lineTo(p.x, p.y);
      }
    }
    ctx.stroke();
    ctx.restore();
  };

  strokeDepth(false, palette[1], 3.0, 0.62);
  strokeDepth(true, palette[0], 10.5, 0.16);
  strokeDepth(true, palette[0], 4.0, 0.96);

  off.toBlob((blob) => {
    if (blob) triggerDownload(blob, filename);
  }, 'image/png');
}
