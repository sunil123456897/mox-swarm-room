import { computeShapeFourier, evalFourierPoint, project3D } from '../core/fourierEngine';
import { getShapePolylines } from '../core/glyphTargets';
import type { Camera3D } from '../core/types';

export interface ExportPng3DOptions {
  readonly yaw?: number;
  readonly pitch?: number;
  readonly harmonics?: number;
}

const STUDIO_BG = '#0b0e14';
const PNG_WIDTH = 1600;
const PNG_HEIGHT = 900;
const TAU = Math.PI * 2;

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
  const strokeW = Math.max(2, h * 0.005).toFixed(2);
  const nodeR = Math.max(2.2, h * 0.0052).toFixed(2);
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

  if (!transparent) {
    ctx.fillStyle = STUDIO_BG;
    ctx.fillRect(0, 0, PNG_WIDTH, PNG_HEIGHT);
    const glow = ctx.createRadialGradient(
      PNG_WIDTH * 0.5,
      PNG_HEIGHT * 0.5,
      PNG_HEIGHT * 0.04,
      PNG_WIDTH * 0.5,
      PNG_HEIGHT * 0.5,
      PNG_WIDTH * 0.48,
    );
    glow.addColorStop(0, 'rgba(128, 227, 215, 0.13)');
    glow.addColorStop(1, 'rgba(128, 227, 215, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, PNG_WIDTH, PNG_HEIGHT);
  }

  const cx = PNG_WIDTH * 0.5;
  const cy = PNG_HEIGHT * 0.5;
  const sc = PNG_HEIGHT * 0.52;
  const cam: Camera3D = {
    yaw: options.yaw ?? -0.24,
    pitch: options.pitch ?? 0.14,
    focal: 3.5,
  };
  const harmonics = Math.max(1, Math.min(40, Math.round(options.harmonics ?? 36)));
  const depth = 0.13;
  const skipPenUp = harmonics >= 5;
  const glyphs = computeShapeFourier(shape, PNG_WIDTH / PNG_HEIGHT);

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const g of glyphs) {
    const n = g.sampleCount;
    const xs = new Float32Array(n);
    const ys = new Float32Array(n);
    for (let i = 0; i < n; i += 1) {
      const [fx, fy] = evalFourierPoint(g, i / n, harmonics, 0);
      xs[i] = fx;
      ys[i] = fy;
    }

    const strokePlane = (z: number, color: string, lineW: number, alpha: number) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = lineW;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      let down = false;
      for (let i = 0; i <= n; i += 1) {
        const idx = i % n;
        const prevIdx = (idx - 1 + n) % n;
        if (skipPenUp && (g.penUp[idx] === 1 || g.penUp[prevIdx] === 1)) {
          down = false;
          continue;
        }
        const p = project3D(xs[idx] ?? 0, ys[idx] ?? 0, z, cam, cx, cy, sc);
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

    // Back 3D plane + depth ribs
    strokePlane(-depth, palette[1], 2.2, 0.28);

    ctx.save();
    ctx.strokeStyle = palette[0];
    ctx.lineWidth = 1.4;
    ctx.globalAlpha = 0.18;
    ctx.beginPath();
    const ribStep = Math.max(8, Math.floor(n / 12));
    for (let i = 0; i < n; i += ribStep) {
      if (skipPenUp && g.penUp[i] === 1) continue;
      const pf = project3D(xs[i] ?? 0, ys[i] ?? 0, depth, cam, cx, cy, sc);
      const pb = project3D(xs[i] ?? 0, ys[i] ?? 0, -depth, cam, cx, cy, sc);
      ctx.moveTo(pf.x, pf.y);
      ctx.lineTo(pb.x, pb.y);
    }
    ctx.stroke();
    ctx.restore();

    // Soft bloom + sharp front 3D plane
    strokePlane(depth, palette[0], 11, 0.16);
    strokePlane(depth, palette[0], 4.4, 0.96);

    // Subtle decorative primary epicycle ring on front plane
    const topTerm = g.terms[0];
    if (topTerm) {
      ctx.save();
      ctx.strokeStyle = palette[1];
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = 0.16;
      ctx.beginPath();
      for (let s = 0; s <= 32; s += 1) {
        const a = (s / 32) * TAU;
        const ep = project3D(
          g.cx + Math.cos(a) * topTerm.amp,
          g.cy + Math.sin(a) * topTerm.amp,
          depth,
          cam,
          cx,
          cy,
          sc,
        );
        if (s === 0) ctx.moveTo(ep.x, ep.y);
        else ctx.lineTo(ep.x, ep.y);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  off.toBlob((blob) => {
    if (blob) triggerDownload(blob, filename);
  }, 'image/png');
}
