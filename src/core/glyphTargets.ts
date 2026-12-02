const MAX_LOGO_CHARS = 8;
const CHAR_WIDTH = 4;
const CHAR_ADVANCE = 5.8;
const SPACE_ADVANCE = 3.2;

// 0..4 (x) x 0..8 (y) grid: cap height 1..7, top accents at y=0, descenders at y=8
const GLYPH_STROKES: Readonly<Record<string, string>> = {
  A: '072147,1535', B: '070131423404,34453707', C: '4231110206173746', D: '07012143452707',
  E: '41010747,0434', F: '410107,0434', G: '42311102061737464424', H: '0107,4147,0444',
  I: '1131,2127,1737', J: '1141,3136271706', K: '0107,410447', L: '010747',
  M: '0701254147', N: '07014741', O: '113142463717060211', P: '07013142433404',
  Q: '113142463717060211,2548', R: '07013142433404,2447', S: '42311102034546371706',
  T: '0141,2127', U: '010617374641', V: '012741', W: '0117243741',
  X: '0147,4107', Y: '012441,2427', Z: '01410747',
  '0': '113142463717060211,1632', '1': '122127,1737', '2': '02113142430747',
  '3': '021131423414,344546371706', '4': '37310545', '5': '410104344546371706',
  '6': '31110206173746453404', '7': '014117', '8': '14030211314243341405061737464534',
  '9': '44140302113142463717',
  Б: '4101073746453404', Г: '070141', Д: '08074748,17113137', Ё: '41010747,0434,0010,3040',
  Ж: '2127,0147,4107', З: '021131423414,344546371706', И: '01074147', Й: '02074247,102130',
  Л: '07114147', П: '07014147', У: '0125,411707', Ф: '2127,123243453616050312',
  Ц: '01074741,4748', Ч: '010444,4147', Ш: '01074741,2127', Щ: '01074741,2127,4748',
  Ъ: '0111173746453414', Ы: '01072736352404,4147', Ь: '01073746453404',
  Э: '0211314246371706,1444', Ю: '0107,0424,22314246372622', Я: '47411102031444,2407',
};

const CYR_ALIAS: Readonly<Record<string, string>> = {
  А: 'A', В: 'B', Е: 'E', К: 'K', М: 'M', Н: 'H', О: 'O', Р: 'P', С: 'C', Т: 'T', Х: 'X',
};

type Seg = readonly [number, number, number, number, number];
type SamplePt = { readonly x: number; readonly y: number; readonly g: number };
const resolveGlyph = (ch: string): string | undefined => GLYPH_STROKES[CYR_ALIAS[ch] ?? ch];

export function normalizeLogoText(raw: string): string {
  const upper = raw.trim().toUpperCase();
  let out = '';
  let prevSpace = false;
  for (const ch of upper) {
    if (ch === ' ') {
      if (out.length > 0 && !prevSpace) { out += ' '; prevSpace = true; }
      continue;
    }
    if (resolveGlyph(ch) !== undefined) {
      out += ch;
      prevSpace = false;
      if (out.length >= MAX_LOGO_CHARS) break;
    }
  }
  const cleaned = out.trim();
  return cleaned.length > 0 ? cleaned : 'MOX';
}

function appendGlyphSegments(
  strokes: string, offsetX: number, gid: number, segs: Seg[],
  transform?: (x: number, y: number) => readonly [number, number],
): void {
  for (const s of strokes.split(',')) {
    for (let i = 0; i + 3 < s.length; i += 2) {
      const rx0 = offsetX + (s.charCodeAt(i) - 48), ry0 = s.charCodeAt(i + 1) - 48;
      const rx1 = offsetX + (s.charCodeAt(i + 2) - 48), ry1 = s.charCodeAt(i + 3) - 48;
      const [x0, y0] = transform ? transform(rx0, ry0) : [rx0, ry0];
      const [x1, y1] = transform ? transform(rx1, ry1) : [rx1, ry1];
      if (Math.hypot(x1 - x0, y1 - y0) > 1e-5) segs.push([x0, y0, x1, y1, gid]);
    }
  }
}

function writeSortedSamples(pts: SamplePt[], out: Float32Array, glyphIds?: Uint8Array): void {
  pts.sort((a, b) => {
    const dx = a.x - b.x;
    if (Math.abs(dx) > 1e-5) return dx;
    const dy = Math.round(a.y * 3) - Math.round(b.y * 3);
    return dy !== 0 ? dy : a.y - b.y;
  });
  for (let i = 0; i < pts.length; i += 1) {
    const p = pts[i]!;
    out[i * 2] = p.x;
    out[i * 2 + 1] = p.y;
    if (glyphIds && i < glyphIds.length) glyphIds[i] = p.g;
  }
}

function sampleSegments(segs: readonly Seg[], count: number, out: Float32Array, glyphIds?: Uint8Array): void {
  const lengths = new Float32Array(segs.length);
  let total = 0;
  for (let i = 0; i < segs.length; i += 1) {
    const [x0, y0, x1, y1] = segs[i]!;
    const len = Math.hypot(x1 - x0, y1 - y0);
    lengths[i] = len;
    total += len;
  }
  if (segs.length === 0 || total <= 1e-6) {
    out.fill(0, 0, count * 2);
    if (glyphIds) glyphIds.fill(0, 0, Math.min(count, glyphIds.length));
    return;
  }
  const pts: SamplePt[] = [];
  let segIdx = 0;
  let acc = 0;
  for (let i = 0; i < count; i += 1) {
    const targetD = count === 1 ? total * 0.5 : ((i + 0.5) / count) * total;
    while (segIdx < segs.length - 1 && acc + (lengths[segIdx] ?? 0) < targetD) {
      acc += lengths[segIdx] ?? 0;
      segIdx += 1;
    }
    const segLen = lengths[segIdx] ?? 1;
    const t = segLen > 1e-6 ? Math.max(0, Math.min(1, (targetD - acc) / segLen)) : 0;
    const [x0, y0, x1, y1, gid] = segs[segIdx]!;
    pts.push({ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t, g: gid });
  }
  writeSortedSamples(pts, out, glyphIds);
}

function buildBrokenMoxSegments(safeAspect: number): Seg[] {
  const segs: Seg[] = [];
  const sc = Math.min((safeAspect * 0.72 * 2) / 15.6, (0.52 * 2) / 6);
  const cosM = Math.cos(-0.32), sinM = Math.sin(-0.32);
  appendGlyphSegments(GLYPH_STROKES.M!, 0, 0, segs, (gx, gy) => {
    const lx = (gx - 2) * sc, ly = (gy - 4) * sc;
    return [-safeAspect * 0.44 + lx * cosM - ly * sinM, 0.06 + lx * sinM + ly * cosM];
  });
  const oPts: readonly (readonly [number, number])[] = [
    [-0.14, -0.34], [0.10, -0.28], [0.22, -0.06], [0.16, 0.24],
    [-0.08, 0.34], [-0.24, 0.16], [-0.20, -0.14], [-0.14, -0.34],
  ];
  for (let i = 0; i + 1 < oPts.length; i += 1) {
    segs.push([oPts[i]![0], oPts[i]![1], oPts[i + 1]![0], oPts[i + 1]![1], 1]);
  }
  const driftX = Math.min(1.02, safeAspect * 0.90);
  const cosX = Math.cos(0.24), sinX = Math.sin(0.24);
  appendGlyphSegments(GLYPH_STROKES.X!, 0, 2, segs, (gx, gy) => {
    const lx = (gx - 2) * sc, ly = (gy - 4) * sc;
    return [driftX + lx * cosX - ly * sinX, -0.04 + lx * sinX + ly * cosX];
  });
  return segs;
}

export function sampleShapeTargets(
  shape: string, count: number, aspect: number, out: Float32Array, glyphIds?: Uint8Array,
): void {
  const n = Math.min(Math.max(0, Math.floor(count)), Math.floor(out.length / 2));
  if (n <= 0) return;
  const safeAspect = Number.isFinite(aspect) ? Math.max(0.5, Math.min(3.0, aspect)) : 1.0;
  const key = shape.trim().toUpperCase();

  if (key === 'CIRCLE') {
    const r = Math.min(0.46, safeAspect * 0.62);
    const pts: SamplePt[] = [];
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2;
      pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, g: 0 });
    }
    writeSortedSamples(pts, out, glyphIds);
    return;
  }
  if (key === 'MOX_BROKEN') {
    sampleSegments(buildBrokenMoxSegments(safeAspect), n, out, glyphIds);
    return;
  }

  const text = normalizeLogoText(key);
  const rawSegs: Seg[] = [];
  let cursorX = 0;
  let glyphIdx = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!;
    if (ch === ' ') { cursorX += SPACE_ADVANCE; continue; }
    const strokes = resolveGlyph(ch);
    if (strokes) { appendGlyphSegments(strokes, cursorX, glyphIdx, rawSegs); glyphIdx += 1; }
    cursorX += i < text.length - 1 ? CHAR_ADVANCE : CHAR_WIDTH;
  }

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x0, y0, x1, y1] of rawSegs) {
    if (x0 < minX) minX = x0; if (x1 < minX) minX = x1;
    if (x0 > maxX) maxX = x0; if (x1 > maxX) maxX = x1;
    if (y0 < minY) minY = y0; if (y1 < minY) minY = y1;
    if (y0 > maxY) maxY = y0; if (y1 > maxY) maxY = y1;
  }
  const sc = Math.min((safeAspect * 0.72 * 2) / Math.max(CHAR_WIDTH, maxX - minX), (0.52 * 2) / Math.max(6, maxY - minY));
  const cx = (minX + maxX) * 0.5, cy = (minY + maxY) * 0.5;
  sampleSegments(rawSegs.map(([x0, y0, x1, y1, g]) => [(x0 - cx) * sc, (y0 - cy) * sc, (x1 - cx) * sc, (y1 - cy) * sc, g]), n, out, glyphIds);
}
