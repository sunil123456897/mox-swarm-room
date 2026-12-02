import type { EndingId, StageCue, VisualTheme } from '../core/types';

type FaviconKey = 'slop' | 'austere' | 'collapsed' | 'studio';

const DEFAULT_TITLE = 'SWARM ROOM — Иван Староселец · MOX';

const svgUri = (body: string): string =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#11131a"/>${body}</svg>`)}`;

const FAVICONS: Readonly<Record<FaviconKey, string>> = {
  studio: svgUri(
    '<circle cx="16" cy="16" r="9.5" fill="none" stroke="#80E3D7" stroke-width="2.2"/><circle cx="16" cy="16" r="3" fill="#ECE8DF"/><circle cx="23.5" cy="11.5" r="2.2" fill="#80E3D7"/>',
  ),
  slop: svgUri(
    '<circle cx="16" cy="16" r="9.5" fill="none" stroke="#d946ef" stroke-width="2.4" stroke-dasharray="10 5"/><circle cx="24" cy="10" r="2.6" fill="#facc15"/><circle cx="11" cy="21" r="2.4" fill="#38bdf8"/>',
  ),
  austere: svgUri(
    '<circle cx="16" cy="16" r="9" fill="none" stroke="#94a3b8" stroke-width="1.8"/><circle cx="16" cy="16" r="2.5" fill="#94a3b8"/>',
  ),
  collapsed: svgUri(
    '<circle cx="16" cy="16" r="9.5" fill="none" stroke="#fb7185" stroke-width="2" stroke-dasharray="6 4"/><path d="M11 11l10 10M21 11l-10 10" stroke="#fb7185" stroke-width="2.2" stroke-linecap="round"/>',
  ),
};

let lastFaviconKey: FaviconKey | null = null;
let easterEggRegistered = false;

export function setThemeFavicon(theme: VisualTheme): void {
  if (typeof document === 'undefined') return;
  const key: FaviconKey =
    theme === 'slop'
      ? 'slop'
      : theme === 'austere'
        ? 'austere'
        : theme === 'collapsed'
          ? 'collapsed'
          : 'studio';
  if (key === lastFaviconKey) return;
  lastFaviconKey = key;

  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    link.type = 'image/svg+xml';
    document.head.appendChild(link);
  }
  link.href = FAVICONS[key];
}

export function computeTabTitle(theme: VisualTheme, activeCue: StageCue): string {
  if (activeCue.brandOverride) return activeCue.brandOverride;
  if (activeCue.stabilityOverride === 'nan') return 'NaN% · SWARM ROOM';
  if (activeCue.stabilityOverride === 'sticker_ok') return 'ВСЁ ОК! (не смотри в консоль)';
  if (activeCue.shapeOverride === '404' || theme === 'collapsed') return '404 · RANT.MD';
  return DEFAULT_TITLE;
}

export function registerDevToolsEasterEgg(matrixFn: () => Record<EndingId, number>): void {
  if (easterEggRegistered || typeof window === 'undefined') return;
  easterEggRegistered = true;

  (window as unknown as { __swarm?: { matrix: () => Record<EndingId, number> } }).__swarm = {
    matrix: matrixFn,
  };

  console.log(
    '%c SWARM ROOM %c Иван Староселец · MOX ',
    'background:#80E3D7;color:#0b0e14;font-weight:700;padding:2px 6px;border-radius:3px 0 0 3px;',
    'background:#1b1f2a;color:#e5e7eb;padding:2px 6px;border-radius:0 3px 3px 0;',
  );
  console.log(
    '%cПроверь баланс 243 веток симуляции: %cwindow.__swarm.matrix()',
    'color:#94a3b8;font-family:monospace;',
    'color:#80E3D7;font-family:monospace;font-weight:600;',
  );
}
