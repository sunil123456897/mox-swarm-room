import type { OrbitParams, OrbitSnapshot } from '../core/types';

const STUDIO_BG = '#0b0e14';

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportCanvasPng(canvas: HTMLCanvasElement, filename: string, transparent: boolean): void {
  const outW = Math.max(1, Math.round(canvas.clientWidth || canvas.width)) * 2;
  const outH = Math.max(1, Math.round(canvas.clientHeight || canvas.height)) * 2;
  const off = document.createElement('canvas');
  off.width = outW;
  off.height = outH;
  const ctx = off.getContext('2d');
  if (!ctx) return;

  if (!transparent) {
    ctx.fillStyle = STUDIO_BG;
    ctx.fillRect(0, 0, outW, outH);
    const glow = ctx.createRadialGradient(outW * 0.5, outH * 0.48, outH * 0.05, outW * 0.5, outH * 0.5, Math.max(outW, outH) * 0.56);
    glow.addColorStop(0, 'rgba(128, 227, 215, 0.11)');
    glow.addColorStop(0.5, 'rgba(56, 189, 248, 0.05)');
    glow.addColorStop(1, 'rgba(11, 14, 20, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, outW, outH);
  }

  ctx.drawImage(canvas, 0, 0, outW, outH);
  off.toBlob((blob) => { if (blob) triggerDownload(blob, filename); }, 'image/png');
}

export function exportLogoSvg(
  snap: OrbitSnapshot, params: OrbitParams, width: number, height: number, filename: string,
): void {
  const w = Math.max(1, Math.round(width)), h = Math.max(1, Math.round(height));
  const compact = h < 260, cx = w * 0.5, cy = h * 0.5, sc = compact ? h * 0.46 : h * 0.5;
  const isGlyph = params.mode === 'glyph', isSlop = params.mode === 'slop';
  const linkDist = isGlyph ? 0.145 : isSlop ? 0.30 : params.mode === 'resonance' ? 0.27 : 0.23;
  const linkSq = linkDist * linkDist, nearSq = linkSq * 0.42;
  const { count, positions: pos, speeds, bands, glyphIds } = snap;
  const baseR = compact ? (isGlyph ? 1.45 : 1.55) : (isGlyph ? 1.75 : 1.9), maxR = isGlyph ? 3.3 : 3.7;
  const stroke = isSlop ? '#d946ef' : '#d6e2f0';

  const lines: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const i2 = i * 2, x1 = pos[i2] ?? 0, y1 = pos[i2 + 1] ?? 0;
    const sx1 = (cx + x1 * sc).toFixed(1), sy1 = (cy + y1 * sc).toFixed(1);
    for (let j = i + 1; j < count; j += 1) {
      if (isGlyph && glyphIds[i] !== glyphIds[j]) continue;
      const j2 = j * 2, dx = x1 - (pos[j2] ?? 0), dy = y1 - (pos[j2 + 1] ?? 0), dSq = dx * dx + dy * dy;
      if (dSq >= linkSq) continue;
      const sx2 = (cx + (pos[j2] ?? 0) * sc).toFixed(1), sy2 = (cy + (pos[j2 + 1] ?? 0) * sc).toFixed(1);
      lines.push(`    <line x1="${sx1}" y1="${sy1}" x2="${sx2}" y2="${sy2}" stroke="${stroke}" stroke-opacity="${dSq < nearSq ? '0.28' : '0.13'}" stroke-width="1" />`);
    }
  }

  const nodes: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const i2 = i * 2, sx = (cx + (pos[i2] ?? 0) * sc).toFixed(1), sy = (cy + (pos[i2 + 1] ?? 0) * sc).toFixed(1);
    const r = Math.min(maxR, baseR + (speeds[i] ?? 0) * 0.75).toFixed(2);
    const fill = params.palette[bands[i] ?? 0] ?? params.palette[0];
    nodes.push(`    <circle cx="${sx}" cy="${sy}" r="${r}" fill="${fill}" fill-opacity="0.94" />`);
  }

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">`,
    `  <rect width="${w}" height="${h}" fill="${STUDIO_BG}" />`,
    '  <g id="links" stroke-linecap="round">',
    ...lines,
    '  </g>',
    '  <g id="nodes">',
    ...nodes,
    '  </g>',
    '</svg>',
  ].join('\n');

  triggerDownload(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), filename);
}
