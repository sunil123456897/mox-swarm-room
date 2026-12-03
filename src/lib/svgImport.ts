type Pt2 = readonly [number, number];

export type SvgParseResult =
  | { readonly ok: true; readonly polylines: readonly (readonly Pt2[])[]; readonly label: string }
  | { readonly ok: false; readonly reason: string };

const SVG_NS = 'http://www.w3.org/2000/svg';
const MAX_SVG_BYTES = 524_288;
const MAX_GEOM_ELEMENTS = 256;

const ALLOWED_TAGS = new Set([
  'svg',
  'g',
  'path',
  'rect',
  'circle',
  'ellipse',
  'line',
  'polyline',
  'polygon',
]);
const GEOM_TAGS = new Set(['path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon']);
const SKIP_SUBTREES = new Set([
  'defs',
  'clippath',
  'mask',
  'pattern',
  'symbol',
  'marker',
  'script',
  'foreignobject',
  'style',
  'image',
  'filter',
  'metadata',
  'desc',
]);
const ALLOWED_ATTRS = new Set([
  'viewbox',
  'width',
  'height',
  'transform',
  'd',
  'x',
  'y',
  'x1',
  'y1',
  'x2',
  'y2',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'points',
]);

/**
 * Splits a locally-sampled SVGGeometryElement polyline at moveTo (M/m) jumps BEFORE
 * applying CTM transforms, using the arc-length triangle inequality (||p(s+ds)-p(s)|| <= ds).
 */
export function splitLocalSubpaths(
  localPts: readonly Pt2[],
  dsLocal: number,
): [number, number][][] {
  if (localPts.length < 2) return [];
  const jumpThreshold = Math.max(1e-3, dsLocal * 2.2);
  const closeThreshold = Math.max(1e-3, dsLocal * 1.25);
  const out: [number, number][][] = [];
  let cur: [number, number][] = [[localPts[0]![0], localPts[0]![1]]];

  const flush = () => {
    if (cur.length < 2) {
      cur = [];
      return;
    }
    const first = cur[0]!;
    const last = cur[cur.length - 1]!;
    const endDist = Math.hypot(last[0] - first[0], last[1] - first[1]);
    if (cur.length >= 4 && endDist > 1e-6 && endDist < closeThreshold) {
      cur.push([first[0], first[1]]);
    }
    out.push(cur);
    cur = [];
  };

  for (let i = 1; i < localPts.length; i += 1) {
    const prev = cur[cur.length - 1]!;
    const pt = localPts[i]!;
    const dist = Math.hypot(pt[0] - prev[0], pt[1] - prev[1]);
    if (dist > jumpThreshold) {
      flush();
      cur.push([pt[0], pt[1]]);
    } else if (dist > 1e-6) {
      cur.push([pt[0], pt[1]]);
    }
  }
  flush();
  return out;
}

function isHiddenOrInvisible(el: Element): boolean {
  const display = el.getAttribute('display')?.trim().toLowerCase();
  const vis = el.getAttribute('visibility')?.trim().toLowerCase();
  const opacity = el.getAttribute('opacity')?.trim();
  if (display === 'none' || vis === 'hidden') return true;
  if (opacity !== undefined && opacity !== '' && Number(opacity) <= 0) return true;

  const tag = el.tagName.toLowerCase();
  if (GEOM_TAGS.has(tag)) {
    const fill = el.getAttribute('fill')?.trim().toLowerCase();
    const fillOp = el.getAttribute('fill-opacity')?.trim();
    const stroke = el.getAttribute('stroke')?.trim().toLowerCase();
    const strokeOp = el.getAttribute('stroke-opacity')?.trim();
    const noFill =
      fill === 'none' || (fillOp !== undefined && fillOp !== '' && Number(fillOp) <= 0);
    const noStroke =
      !stroke ||
      stroke === 'none' ||
      (strokeOp !== undefined && strokeOp !== '' && Number(strokeOp) <= 0);
    if (noFill && noStroke) return true;
  }
  return false;
}

function cloneSanitizedSubtree(src: Element, doc: Document): Element | null {
  const tag = src.tagName.toLowerCase();
  if (SKIP_SUBTREES.has(tag) || isHiddenOrInvisible(src)) return null;
  if (!ALLOWED_TAGS.has(tag)) return null;

  const el = doc.createElementNS(SVG_NS, tag);
  for (const attr of Array.from(src.attributes)) {
    const lower = attr.name.toLowerCase();
    if (ALLOWED_ATTRS.has(lower)) {
      const targetName = lower === 'viewbox' ? 'viewBox' : attr.name;
      el.setAttribute(targetName, attr.value);
    }
  }

  for (const child of Array.from(src.children)) {
    const cloned = cloneSanitizedSubtree(child, doc);
    if (cloned) el.appendChild(cloned);
  }
  return el;
}

function parseViewBoxArea(svg: Element): { w: number; h: number } | null {
  const vb = svg.getAttribute('viewBox');
  if (vb) {
    const parts = vb
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (
      parts.length === 4 &&
      Number.isFinite(parts[2]) &&
      Number.isFinite(parts[3]) &&
      parts[2]! > 0 &&
      parts[3]! > 0
    ) {
      return { w: parts[2]!, h: parts[3]! };
    }
  }
  const w = Number.parseFloat(svg.getAttribute('width') ?? '');
  const h = Number.parseFloat(svg.getAttribute('height') ?? '');
  if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) return { w, h };
  return null;
}

export function parseSvgToPolylines(rawSvg: string, maxTotalPoints = 1400): SvgParseResult {
  if (!rawSvg || rawSvg.length > MAX_SVG_BYTES) {
    return { ok: false, reason: 'SVG больше 512 КБ — упрости логотип перед импортом' };
  }
  if (typeof DOMParser === 'undefined' || typeof document === 'undefined') {
    return { ok: false, reason: 'Импорт SVG доступен только в браузере' };
  }

  const parser = new DOMParser();
  const parsed = parser.parseFromString(rawSvg, 'image/svg+xml');
  if (parsed.querySelector('parsererror')) {
    return { ok: false, reason: 'Некорректный SVG — скопируй как SVG в Figma (Copy as SVG)' };
  }
  const srcRoot = parsed.documentElement;
  if (!srcRoot || srcRoot.tagName.toLowerCase() !== 'svg') {
    return { ok: false, reason: 'В буфере нет корневого тега <svg>' };
  }

  const hasTextNodes = srcRoot.querySelector('text') !== null;
  const titleText = srcRoot.querySelector('title')?.textContent?.trim() ?? '';
  const sanitized = cloneSanitizedSubtree(srcRoot, document);
  if (!sanitized || sanitized.tagName.toLowerCase() !== 'svg') {
    return { ok: false, reason: 'В SVG не найдено видимой геометрии' };
  }

  const vb = parseViewBoxArea(sanitized) ?? { w: 400, h: 400 };
  sanitized.setAttribute('width', String(vb.w));
  sanitized.setAttribute('height', String(vb.h));

  const host = document.createElement('div');
  host.style.cssText =
    'position:fixed;left:-99999px;top:-99999px;visibility:hidden;pointer-events:none;width:0;height:0;overflow:hidden';
  host.appendChild(sanitized);
  document.body.appendChild(host);

  try {
    const svgRoot = sanitized as unknown as SVGSVGElement;
    const rawShapes = Array.from(
      svgRoot.querySelectorAll('path,rect,circle,ellipse,line,polyline,polygon'),
    ).slice(0, MAX_GEOM_ELEMENTS) as unknown as SVGGeometryElement[];

    if (rawShapes.length === 0) {
      return {
        ok: false,
        reason: hasTextNodes
          ? 'Переведи текст в кривые (Figma: Ctrl+Shift+O)'
          : 'В SVG не найдено векторных контуров',
      };
    }

    // Filter full-canvas opaque background rect when other shapes exist
    const vbArea = vb.w * vb.h;
    const shapes = rawShapes.filter((el) => {
      if (rawShapes.length <= 1 || el.tagName.toLowerCase() !== 'rect') return true;
      const rw = Number.parseFloat(el.getAttribute('width') ?? '0');
      const rh = Number.parseFloat(el.getAttribute('height') ?? '0');
      if (!Number.isFinite(rw) || !Number.isFinite(rh)) return true;
      return rw * rh < vbArea * 0.98;
    });

    const lengths: number[] = [];
    let totalLength = 0;
    for (const el of shapes) {
      let len = 0;
      try {
        if (typeof el.getTotalLength === 'function') {
          len = el.getTotalLength();
        }
      } catch {
        len = 0;
      }
      const safeLen = Number.isFinite(len) && len > 1e-4 ? len : 0;
      lengths.push(safeLen);
      totalLength += safeLen;
    }

    if (totalLength <= 1e-4) {
      return {
        ok: false,
        reason: hasTextNodes
          ? 'Переведи текст в кривые (Figma: Ctrl+Shift+O)'
          : 'В SVG нулевая длина контуров',
      };
    }

    const rootCtm = svgRoot.getScreenCTM?.() ?? svgRoot.getCTM?.();
    const rootInv = rootCtm ? rootCtm.inverse() : null;
    const polylines: [number, number][][] = [];

    for (let idx = 0; idx < shapes.length; idx += 1) {
      const el = shapes[idx]!;
      const len = lengths[idx]!;
      if (len <= 1e-4) continue;

      const share = Math.max(12, Math.min(320, Math.round((len / totalLength) * maxTotalPoints)));
      const dsLocal = len / share;
      const localPts: Pt2[] = [];
      for (let i = 0; i <= share; i += 1) {
        const d = Math.min(len, i * dsLocal);
        const pt = el.getPointAtLength(d);
        if (Number.isFinite(pt.x) && Number.isFinite(pt.y)) {
          localPts.push([pt.x, pt.y]);
        }
      }

      const subpaths = splitLocalSubpaths(localPts, dsLocal);
      const elCtm = el.getScreenCTM?.() ?? el.getCTM?.();
      const mat = rootInv && elCtm ? rootInv.multiply(elCtm) : elCtm;

      for (const sub of subpaths) {
        const worldSub: [number, number][] = [];
        for (const [lx, ly] of sub) {
          if (mat) {
            const wx = mat.a * lx + mat.c * ly + mat.e;
            const wy = mat.b * lx + mat.d * ly + mat.f;
            if (Number.isFinite(wx) && Number.isFinite(wy)) worldSub.push([wx, wy]);
          } else {
            worldSub.push([lx, ly]);
          }
        }
        if (worldSub.length >= 2) polylines.push(worldSub);
      }
    }

    if (polylines.length === 0) {
      return { ok: false, reason: 'Не удалось извлечь геометрию из SVG' };
    }

    return { ok: true, polylines, label: titleText || 'SVG' };
  } finally {
    host.remove();
  }
}
