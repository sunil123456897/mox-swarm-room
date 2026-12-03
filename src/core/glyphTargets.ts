const MAX_LOGO_CHARS = 8;
const CHAR_WIDTH = 4;
const CHAR_ADVANCE = 5.8;
const SPACE_ADVANCE = 3.2;
const CIRCLE_STEPS = 64;
const BOLD_ADVANCE_GAP = 1.3;

// 0..4 (x) x 0..8 (y) grid: cap height 1..7, top accents at y=0, descenders at y=8
const GLYPH_STROKES: Readonly<Record<string, string>> = {
  A: '072147,1535',
  B: '070131423404,34453707',
  C: '4231110206173746',
  D: '07012143452707',
  E: '41010747,0434',
  F: '410107,0434',
  G: '42311102061737464424',
  H: '0107,4147,0444',
  I: '1131,2127,1737',
  J: '1141,3136271706',
  K: '0107,410447',
  L: '010747',
  M: '0701254147',
  N: '07014741',
  O: '113142463717060211',
  P: '07013142433404',
  Q: '113142463717060211,2548',
  R: '07013142433404,2447',
  S: '42311102034546371706',
  T: '0141,2127',
  U: '010617374641',
  V: '012741',
  W: '0117243741',
  X: '0147,4107',
  Y: '012441,2427',
  Z: '01410747',
  '0': '113142463717060211,1632',
  '1': '122127,1737',
  '2': '02113142430747',
  '3': '021131423414,344546371706',
  '4': '37310545',
  '5': '410104344546371706',
  '6': '31110206173746453404',
  '7': '014117',
  '8': '14030211314243341405061737464534',
  '9': '44140302113142463717',
  Б: '4101073746453404',
  Г: '070141',
  Д: '08074748,17113137',
  Ё: '41010747,0434,0010,3040',
  Ж: '2127,0147,4107',
  З: '021131423414,344546371706',
  И: '01074147',
  Й: '02074247,102130',
  Л: '07114147',
  П: '07014147',
  У: '0125,411707',
  Ф: '2127,123243453616050312',
  Ц: '01074741,4748',
  Ч: '010444,4147',
  Ш: '01074741,2127',
  Щ: '01074741,2127,4748',
  Ъ: '0111173746453414',
  Ы: '01072736352404,4147',
  Ь: '01073746453404',
  Э: '0211314246371706,1444',
  Ю: '0107,0424,22314246372622',
  Я: '47411102031444,2407',
};

const CYR_ALIAS: Readonly<Record<string, string>> = {
  А: 'A',
  В: 'B',
  Е: 'E',
  К: 'K',
  М: 'M',
  Н: 'H',
  О: 'O',
  Р: 'P',
  С: 'C',
  Т: 'T',
  Х: 'X',
};

type Pt = readonly [number, number];
type Pt3 = readonly [number, number, number];
type Seg = readonly [number, number, number, number, number];
type SamplePt = { readonly x: number; readonly y: number; readonly g: number };

// Bold sculpted architectural block-outlines for hero "MOX" logo (cap height 1..7)
const BOLD_MOX_GLYPHS: Readonly<
  Record<'M' | 'O' | 'X', { width: number; polys: readonly (readonly Pt[])[] }>
> = {
  M: {
    width: 4.6,
    polys: [
      [
        [0, 7],
        [0, 1],
        [1.15, 1],
        [2.3, 3.35],
        [3.45, 1],
        [4.6, 1],
        [4.6, 7],
        [3.6, 7],
        [3.6, 2.85],
        [2.3, 5.15],
        [1.0, 2.85],
        [1.0, 7],
        [0, 7],
      ],
    ],
  },
  O: {
    width: 4.4,
    polys: [
      [
        [1.05, 1],
        [3.35, 1],
        [4.4, 2.05],
        [4.4, 5.95],
        [3.35, 7],
        [1.05, 7],
        [0, 5.95],
        [0, 2.05],
        [1.05, 1],
      ],
      [
        [1.55, 2.05],
        [2.85, 2.05],
        [3.35, 2.55],
        [3.35, 5.45],
        [2.85, 5.95],
        [1.55, 5.95],
        [1.05, 5.45],
        [1.05, 2.55],
        [1.55, 2.05],
      ],
    ],
  },
  X: {
    width: 4.4,
    polys: [
      [
        [0, 1],
        [1.2, 1],
        [2.2, 2.75],
        [3.2, 1],
        [4.4, 1],
        [2.95, 4.0],
        [4.4, 7],
        [3.2, 7],
        [2.2, 5.25],
        [1.2, 7],
        [0, 7],
        [1.45, 4.0],
        [0, 1],
      ],
    ],
  },
};

// Shared GT3 half-width in normalized scene units (kept in sync with OrbitCanvas optical layer)
export const CAR_HALF_BODY_Z = 0.23;

// Sleek Porsche 911 GT3 supercar side silhouette (normalized unit box, facing +X, -Y is up)
const CAR_SIDE_PROFILE: readonly Pt[] = [
  [-0.96, 0.14], // 0: rear diffuser bottom
  [-1.0, -0.05], // 1: tail fascia
  [-0.99, -0.17], // 2: integrated GT3 rear wing tip
  [-0.84, -0.11], // 3: rear decklid
  [-0.44, -0.32], // 4: fastback C-pillar apex
  [-0.12, -0.32], // 5: roofline apex
  [0.06, -0.29], // 6: windshield top header
  [0.24, -0.2], // 7: windshield midpoint
  [0.42, -0.11], // 8: windshield base / hood cowl
  [0.64, -0.08], // 9: mid-hood curve
  [0.86, -0.05], // 10: sloping Porsche nose
  [1.01, 0.02], // 11: headlight nose tip
  [1.03, 0.07], // 12: front aero splitter
  [0.95, 0.16], // 13: front undertray
  [0.78, 0.16], // 14: front wheel arch front
  [0.74, 0.04], // 15: front wheel arch upper-front
  [0.62, 0.0], // 16: front wheel arch crown
  [0.5, 0.04], // 17: front wheel arch upper-rear
  [0.46, 0.16], // 18: front wheel arch rear
  [-0.42, 0.16], // 19: side skirt sill
  [-0.46, 0.03], // 20: rear wheel arch front
  [-0.6, -0.01], // 21: rear wheel arch crown
  [-0.74, 0.03], // 22: rear wheel arch rear
  [-0.78, 0.16], // 23: rear wheel arch bottom
  [-0.96, 0.14], // 24: close loop
];

export interface GlyphPolyline {
  readonly glyphIndex: number;
  readonly char: string;
  readonly polylines: readonly (readonly Pt[])[];
}

export interface Shape3DPath {
  readonly xs: Float32Array;
  readonly ys: Float32Array;
  readonly zs: Float32Array;
  readonly penUp: Uint8Array;
  readonly count: number;
}

const resolveGlyph = (ch: string): string | undefined => GLYPH_STROKES[CYR_ALIAS[ch] ?? ch];
const clampAspect = (aspect: number): number =>
  Number.isFinite(aspect) ? Math.max(0.5, Math.min(3.0, aspect)) : 1.0;

export function normalizeLogoText(raw: string): string {
  const upper = raw.trim().toUpperCase();
  let out = '';
  let prevSpace = false;
  for (const ch of upper) {
    if (ch === ' ') {
      if (out.length > 0 && !prevSpace) {
        out += ' ';
        prevSpace = true;
      }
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

function parseGlyphPolylines(
  strokes: string,
  offsetX: number,
  transform?: (x: number, y: number) => Pt,
): Pt[][] {
  const result: Pt[][] = [];
  for (const s of strokes.split(',')) {
    const pts: Pt[] = [];
    for (let i = 0; i + 1 < s.length; i += 2) {
      const rx = offsetX + (s.charCodeAt(i) - 48);
      const ry = s.charCodeAt(i + 1) - 48;
      pts.push(transform ? transform(rx, ry) : [rx, ry]);
    }
    if (pts.length >= 2) result.push(pts);
  }
  return result;
}

function buildBoldMoxPolylines(safeAspect: number): readonly GlyphPolyline[] {
  const letters: readonly ('M' | 'O' | 'X')[] = ['M', 'O', 'X'];
  const rawGlyphs: { glyphIndex: number; char: string; polylines: Pt[][] }[] = [];
  let cursorX = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  letters.forEach((ch, idx) => {
    const def = BOLD_MOX_GLYPHS[ch];
    const polylines = def.polys.map((poly) =>
      poly.map(([x, y]): Pt => {
        const wx = cursorX + x;
        if (wx < minX) minX = wx;
        if (wx > maxX) maxX = wx;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        return [wx, y];
      }),
    );
    rawGlyphs.push({ glyphIndex: idx, char: ch, polylines });
    cursorX += def.width + BOLD_ADVANCE_GAP;
  });

  const sc = Math.min(
    (safeAspect * 0.72 * 2) / Math.max(4, maxX - minX),
    (0.52 * 2) / Math.max(6, maxY - minY),
  );
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;

  return rawGlyphs.map((g) => ({
    glyphIndex: g.glyphIndex,
    char: g.char,
    polylines: g.polylines.map((poly) => poly.map(([x, y]): Pt => [(x - cx) * sc, (y - cy) * sc])),
  }));
}

function buildCarPolylines(safeAspect: number): readonly GlyphPolyline[] {
  const sc = Math.min(safeAspect * 0.76, 1.06);
  const body: Pt[] = CAR_SIDE_PROFILE.map(([x, y]) => [x * sc, y * sc]);
  const makeWheel = (wx: number, wy: number, r: number): Pt[] => {
    const pts: Pt[] = [];
    for (let i = 0; i <= 20; i += 1) {
      const a = (i / 20) * Math.PI * 2;
      pts.push([(wx + Math.cos(a) * r) * sc, (wy + Math.sin(a) * r) * sc]);
    }
    return pts;
  };
  return [
    {
      glyphIndex: 0,
      char: 'CAR',
      polylines: [body, makeWheel(0.62, 0.19, 0.145), makeWheel(-0.6, 0.19, 0.155)],
    },
  ];
}

function buildBrokenMoxPolylines(safeAspect: number): readonly GlyphPolyline[] {
  const sc = Math.min((safeAspect * 0.72 * 2) / 15.6, (0.52 * 2) / 6);
  const cosM = Math.cos(-0.32);
  const sinM = Math.sin(-0.32);
  const mPolys = parseGlyphPolylines(GLYPH_STROKES.M!, 0, (gx, gy) => {
    const lx = (gx - 2) * sc;
    const ly = (gy - 4) * sc;
    return [-safeAspect * 0.44 + lx * cosM - ly * sinM, 0.06 + lx * sinM + ly * cosM];
  });
  const oPts: readonly Pt[] = [
    [-0.14, -0.34],
    [0.1, -0.28],
    [0.22, -0.06],
    [0.16, 0.24],
    [-0.08, 0.34],
    [-0.24, 0.16],
    [-0.2, -0.14],
    [-0.14, -0.34],
  ];
  const driftX = Math.min(1.02, safeAspect * 0.9);
  const cosX = Math.cos(0.24);
  const sinX = Math.sin(0.24);
  const xPolys = parseGlyphPolylines(GLYPH_STROKES.X!, 0, (gx, gy) => {
    const lx = (gx - 2) * sc;
    const ly = (gy - 4) * sc;
    return [driftX + lx * cosX - ly * sinX, -0.04 + lx * sinX + ly * cosX];
  });
  return [
    { glyphIndex: 0, char: 'M', polylines: mPolys },
    { glyphIndex: 1, char: 'O', polylines: [oPts] },
    { glyphIndex: 2, char: 'X', polylines: xPolys },
  ];
}

function buildNormalizedWordPolylines(key: string, safeAspect: number): readonly GlyphPolyline[] {
  const text = normalizeLogoText(key);
  if (text === 'MOX') return buildBoldMoxPolylines(safeAspect);
  const rawGlyphs: { glyphIndex: number; char: string; polylines: Pt[][] }[] = [];
  let cursorX = 0;
  let glyphIdx = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!;
    if (ch === ' ') {
      cursorX += SPACE_ADVANCE;
      continue;
    }
    const strokes = resolveGlyph(ch);
    if (strokes) {
      const polylines = parseGlyphPolylines(strokes, cursorX);
      for (const poly of polylines) {
        for (const [x, y] of poly) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
      rawGlyphs.push({ glyphIndex: glyphIdx, char: ch, polylines });
      glyphIdx += 1;
    }
    cursorX += i < text.length - 1 ? CHAR_ADVANCE : CHAR_WIDTH;
  }

  if (rawGlyphs.length === 0 || !Number.isFinite(minX)) return [];
  const sc = Math.min(
    (safeAspect * 0.72 * 2) / Math.max(CHAR_WIDTH, maxX - minX),
    (0.52 * 2) / Math.max(6, maxY - minY),
  );
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;

  return rawGlyphs.map((g) => ({
    glyphIndex: g.glyphIndex,
    char: g.char,
    polylines: g.polylines.map((poly) => poly.map(([x, y]): Pt => [(x - cx) * sc, (y - cy) * sc])),
  }));
}

export function getShapePolylines(shape: string, aspect: number): readonly GlyphPolyline[] {
  const safeAspect = clampAspect(aspect);
  const key = shape.trim().toUpperCase();

  if (key === 'CIRCLE') {
    const r = Math.min(0.48, safeAspect * 0.62);
    const ring: Pt[] = [];
    for (let i = 0; i < CIRCLE_STEPS; i += 1) {
      const a = (i / CIRCLE_STEPS) * Math.PI * 2;
      ring.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    ring.push(ring[0]!);
    return [{ glyphIndex: 0, char: 'CIRCLE', polylines: [ring] }];
  }
  if (key === 'CAR') return buildCarPolylines(safeAspect);
  if (key === 'MOX_BROKEN') return buildBrokenMoxPolylines(safeAspect);
  return buildNormalizedWordPolylines(key, safeAspect);
}

interface Seg3D {
  readonly x0: number;
  readonly y0: number;
  readonly z0: number;
  readonly x1: number;
  readonly y1: number;
  readonly z1: number;
  readonly weightLen: number;
  readonly penUp: boolean;
}

function resampleSegments3D(segs: readonly Seg3D[], sampleCount: number): Shape3DPath {
  const count = Math.max(16, Math.round(sampleCount));
  const xs = new Float32Array(count);
  const ys = new Float32Array(count);
  const zs = new Float32Array(count);
  const penUp = new Uint8Array(count);

  let totalWeight = 0;
  for (const s of segs) totalWeight += s.weightLen;
  if (segs.length === 0 || totalWeight <= 1e-6) {
    return { xs, ys, zs, penUp, count };
  }

  // Precompute C1 Cubic Hermite tangents for penUp bridges so velocity matches adjacent solid strokes
  const m0x = new Float32Array(segs.length);
  const m0y = new Float32Array(segs.length);
  const m0z = new Float32Array(segs.length);
  const m1x = new Float32Array(segs.length);
  const m1y = new Float32Array(segs.length);
  const m1z = new Float32Array(segs.length);

  for (let i = 0; i < segs.length; i += 1) {
    const seg = segs[i]!;
    if (!seg.penUp) continue;
    const prev = segs[(i - 1 + segs.length) % segs.length]!;
    const next = segs[(i + 1) % segs.length]!;
    if (!prev.penUp && prev.weightLen > 1e-6) {
      const k0 = Math.min(0.26, seg.weightLen / prev.weightLen);
      m0x[i] = (prev.x1 - prev.x0) * k0;
      m0y[i] = (prev.y1 - prev.y0) * k0;
      m0z[i] = (prev.z1 - prev.z0) * k0;
    }
    if (!next.penUp && next.weightLen > 1e-6) {
      const k1 = Math.min(0.26, seg.weightLen / next.weightLen);
      m1x[i] = (next.x1 - next.x0) * k1;
      m1y[i] = (next.y1 - next.y0) * k1;
      m1z[i] = (next.z1 - next.z0) * k1;
    }
  }

  let segIdx = 0;
  let acc = 0;
  for (let i = 0; i < count; i += 1) {
    const target = (i / count) * totalWeight;
    while (segIdx < segs.length - 1 && acc + segs[segIdx]!.weightLen < target) {
      acc += segs[segIdx]!.weightLen;
      segIdx += 1;
    }
    const seg = segs[segIdx]!;
    const u = seg.weightLen > 1e-6 ? Math.max(0, Math.min(1, (target - acc) / seg.weightLen)) : 0;
    if (seg.penUp) {
      const u2 = u * u;
      const u3 = u2 * u;
      const h00 = 2 * u3 - 3 * u2 + 1;
      const h10 = u3 - 2 * u2 + u;
      const h01 = -2 * u3 + 3 * u2;
      const h11 = u3 - u2;
      xs[i] = h00 * seg.x0 + h10 * m0x[segIdx]! + h01 * seg.x1 + h11 * m1x[segIdx]!;
      ys[i] = h00 * seg.y0 + h10 * m0y[segIdx]! + h01 * seg.y1 + h11 * m1y[segIdx]!;
      zs[i] = h00 * seg.z0 + h10 * m0z[segIdx]! + h01 * seg.z1 + h11 * m1z[segIdx]!;
      penUp[i] = 1;
    } else {
      xs[i] = seg.x0 + (seg.x1 - seg.x0) * u;
      ys[i] = seg.y0 + (seg.y1 - seg.y0) * u;
      zs[i] = seg.z0 + (seg.z1 - seg.z0) * u;
      penUp[i] = 0;
    }
  }
  return { xs, ys, zs, penUp, count };
}

function buildCar3DPath(safeAspect: number, sampleCount: number): Shape3DPath {
  const sc = Math.min(safeAspect * 0.74, 1.0);
  const halfBodyZ = CAR_HALF_BODY_Z * sc;
  const halfRoofZ = 0.15 * sc;
  const wheelZ = 0.24 * sc;

  const segs: Seg3D[] = [];
  let cursor: Pt3 | null = null;
  const moveTo = (p: Pt3, penUp = true, weightScale = 1) => {
    if (cursor) {
      const len = Math.hypot(p[0] - cursor[0], p[1] - cursor[1], p[2] - cursor[2]);
      if (len > 1e-6) {
        segs.push({
          x0: cursor[0],
          y0: cursor[1],
          z0: cursor[2],
          x1: p[0],
          y1: p[1],
          z1: p[2],
          weightLen: (penUp ? len * 0.44 : len) * weightScale,
          penUp,
        });
      }
    }
    cursor = p;
  };
  const lineTo = (p: Pt3, weightScale = 1) => moveTo(p, false, weightScale);

  const sidePt = (pt: Pt, sideSign: 1 | -1): Pt3 => {
    const roofT = pt[1] < -0.12 ? Math.min(1, (-pt[1] - 0.12) / 0.2) : 0;
    const noseTaper = 1 - 0.45 * Math.max(0, pt[0] - 0.7);
    const z = (halfBodyZ + (halfRoofZ - halfBodyZ) * roofT) * noseTaper * sideSign;
    return [pt[0] * sc, pt[1] * sc, z];
  };

  // 1. Left body outer profile (sideSign = -1 is near camera in our -Z forward frame)
  const firstLeft = sidePt(CAR_SIDE_PROFILE[0]!, -1);
  moveTo(firstLeft, true);
  for (let i = 1; i < CAR_SIDE_PROFILE.length; i += 1) {
    lineTo(sidePt(CAR_SIDE_PROFILE[i]!, -1));
  }

  // 2. Same-winding right (far) body profile (no 180-degree reversal)
  moveTo(sidePt(CAR_SIDE_PROFILE[0]!, 1), true);
  for (let i = 1; i < CAR_SIDE_PROFILE.length; i += 1) {
    lineTo(sidePt(CAR_SIDE_PROFILE[i]!, 1));
  }

  // 3. Four clean GT3 architectural cross-ribs: rear wing, C-pillar, windshield top, hood cowl
  const ribIndices = [2, 4, 6, 8];
  let side: 1 | -1 = 1;
  for (const idx of ribIndices) {
    const pt = CAR_SIDE_PROFILE[idx]!;
    moveTo(sidePt(pt, side), true);
    side = side === 1 ? -1 : 1;
    lineTo(sidePt(pt, side));
  }

  // 4. Four staggered 24-step closed circular 3D wheels starting at bottom contact patch
  const addWheel3D = (wx: number, wy: number, r: number, z: number) => {
    const steps = 24;
    for (let i = 0; i <= steps; i += 1) {
      const a = Math.PI * 0.5 + (i / steps) * Math.PI * 2;
      const p: Pt3 = [(wx + Math.cos(a) * r) * sc, (wy + Math.sin(a) * r) * sc, z];
      if (i === 0) moveTo(p, true);
      else lineTo(p, 1.5);
    }
  };
  addWheel3D(0.62, 0.17, 0.15, -wheelZ);
  addWheel3D(0.62, 0.17, 0.15, wheelZ);
  addWheel3D(-0.6, 0.17, 0.16, wheelZ);
  addWheel3D(-0.6, 0.17, 0.16, -wheelZ);

  moveTo(firstLeft, true);
  return resampleSegments3D(segs, sampleCount);
}

export function buildShape3DPath(shape: string, aspect: number, sampleCount = 768): Shape3DPath {
  const safeAspect = clampAspect(aspect);
  const key = shape.trim().toUpperCase();
  const count = Math.max(16, Math.round(sampleCount));

  if (key === 'CIRCLE') {
    const r = Math.min(0.45, safeAspect * 0.58);
    const tiltCos = Math.cos(0.36);
    const tiltSin = Math.sin(0.36);
    const xs = new Float32Array(count);
    const ys = new Float32Array(count);
    const zs = new Float32Array(count);
    const penUp = new Uint8Array(count);
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * Math.PI * 2;
      xs[i] = Math.cos(a) * r;
      ys[i] = Math.sin(a) * r * tiltCos;
      zs[i] = -Math.sin(a) * r * tiltSin;
    }
    return { xs, ys, zs, penUp, count };
  }

  if (key === 'CAR') return buildCar3DPath(safeAspect, count);

  const glyphs = getShapePolylines(key, safeAspect);
  const baseDepth = key === 'MOX_BROKEN' ? 0.2 : 0.155;
  const segs: Seg3D[] = [];
  let cursor: Pt3 | null = null;
  let firstPt: Pt3 | null = null;

  const pushPt = (p: Pt3, penUp: boolean) => {
    if (!firstPt) firstPt = p;
    if (cursor) {
      const len = Math.hypot(p[0] - cursor[0], p[1] - cursor[1], p[2] - cursor[2]);
      if (len > 1e-6) {
        segs.push({
          x0: cursor[0],
          y0: cursor[1],
          z0: cursor[2],
          x1: p[0],
          y1: p[1],
          z1: p[2],
          weightLen: penUp ? len * 0.44 : len,
          penUp,
        });
      }
    }
    cursor = p;
  };

  for (const g of glyphs) {
    // Fixed Z sign: negative zF is closer to camera (scale = focal / (focal + z2))
    const zShift = key === 'MOX_BROKEN' ? (g.glyphIndex - 1) * 0.12 : 0;
    const zF = -baseDepth + zShift;
    const zB = baseDepth + zShift;

    for (const poly of g.polylines) {
      if (poly.length < 2) continue;
      const start = poly[0]!;
      const end = poly[poly.length - 1]!;
      const isClosed = Math.hypot(start[0] - end[0], start[1] - end[1]) < 1e-3;

      // 1. Complete front face
      pushPt([start[0], start[1], zF], true);
      for (let i = 1; i < poly.length; i += 1) {
        const p = poly[i]!;
        pushPt([p[0], p[1], zF], false);
      }

      if (isClosed) {
        // 2. Closed loops: clean penUp hop -> parallel back face in the SAME winding direction
        pushPt([start[0], start[1], zB], true);
        for (let i = 1; i < poly.length; i += 1) {
          const p = poly[i]!;
          pushPt([p[0], p[1], zB], false);
        }
      } else {
        // 2. Open strokes: ribbon loop (end Z-strut -> back reverse -> start Z-strut)
        pushPt([end[0], end[1], zB], false);
        for (let i = poly.length - 2; i >= 0; i -= 1) {
          const p = poly[i]!;
          pushPt([p[0], p[1], zB], false);
        }
        pushPt([start[0], start[1], zF], false);
      }
    }
  }

  if (firstPt) pushPt(firstPt, true);

  return resampleSegments3D(segs, count);
}

function polylinesToSegments(glyphs: readonly GlyphPolyline[]): Seg[] {
  const segs: Seg[] = [];
  for (const g of glyphs) {
    for (const poly of g.polylines) {
      for (let i = 0; i + 1 < poly.length; i += 1) {
        const [x0, y0] = poly[i]!;
        const [x1, y1] = poly[i + 1]!;
        if (Math.hypot(x1 - x0, y1 - y0) > 1e-5) segs.push([x0, y0, x1, y1, g.glyphIndex]);
      }
    }
  }
  return segs;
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

function sampleSegments(
  segs: readonly Seg[],
  count: number,
  out: Float32Array,
  glyphIds?: Uint8Array,
): void {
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

export function sampleShapeTargets(
  shape: string,
  count: number,
  aspect: number,
  out: Float32Array,
  glyphIds?: Uint8Array,
): void {
  const n = Math.min(Math.max(0, Math.floor(count)), Math.floor(out.length / 2));
  if (n <= 0) return;
  const safeAspect = clampAspect(aspect);
  const key = shape.trim().toUpperCase();

  if (key === 'CIRCLE') {
    const r = Math.min(0.48, safeAspect * 0.62);
    const pts: SamplePt[] = [];
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2;
      pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, g: 0 });
    }
    writeSortedSamples(pts, out, glyphIds);
    return;
  }

  sampleSegments(polylinesToSegments(getShapePolylines(key, safeAspect)), n, out, glyphIds);
}
