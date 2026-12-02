import { getShapePolylines } from '../core/glyphTargets';

const STUDIO_BG = '#0b0e14';
const PNG_WIDTH = 1600;
const PNG_HEIGHT = 900;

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
    glow.addColorStop(0, 'rgba(128, 227, 215, 0.12)');
    glow.addColorStop(1, 'rgba(128, 227, 215, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, PNG_WIDTH, PNG_HEIGHT);
  }

  const cx = PNG_WIDTH * 0.5;
  const cy = PNG_HEIGHT * 0.5;
  const sc = PNG_HEIGHT * 0.5;
  const glyphs = getShapePolylines(shape, PNG_WIDTH / PNG_HEIGHT);

  const strokePolylines = (): void => {
    ctx.beginPath();
    for (const g of glyphs) {
      for (const poly of g.polylines) {
        if (poly.length < 2) continue;
        const [x0, y0] = poly[0]!;
        ctx.moveTo(cx + x0 * sc, cy + y0 * sc);
        for (let i = 1; i < poly.length; i += 1) {
          const [xi, yi] = poly[i]!;
          ctx.lineTo(cx + xi * sc, cy + yi * sc);
        }
      }
    }
    ctx.stroke();
  };

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = palette[0];
  ctx.lineWidth = 10;
  ctx.globalAlpha = 0.18;
  strokePolylines();
  ctx.restore();

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = palette[0];
  ctx.lineWidth = 4.2;
  strokePolylines();
  ctx.restore();

  ctx.save();
  ctx.fillStyle = palette[2] ?? '#c8f7f1';
  for (const g of glyphs) {
    const seen = new Set<string>();
    for (const poly of g.polylines) {
      for (const [x, y] of poly) {
        const sx = cx + x * sc;
        const sy = cy + y * sc;
        const key = `${sx.toFixed(1)},${sy.toFixed(1)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        ctx.beginPath();
        ctx.arc(sx, sy, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();

  off.toBlob((blob) => {
    if (blob) triggerDownload(blob, filename);
  }, 'image/png');
}
