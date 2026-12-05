import {
  useEffect,
  useImperativeHandle,
  useRef,
  type PointerEvent as ReactPointerEvent,
  type Ref,
} from 'react';
import {
  computeDepthModulation,
  computeLocalFaceDepth,
  createFourierEngine,
  LOOP_SAMPLES,
  MAX_FOURIER_HARMONICS,
  project3D,
  unprojectToCameraPlane,
} from '../core/fourierEngine';
import {
  CAR_HALF_BODY_Z,
  getCustomShapeMeta,
  registerCustomShape,
  type CustomShapeHandle,
  type SketchStroke3D,
} from '../core/glyphTargets';
import type {
  Camera3D,
  FourierEngine,
  OrbitParams,
  ReelAudioSession,
  UnifiedFourierData,
} from '../core/types';
import { exportLogoPng, exportLogoSvg, triggerDownload } from '../lib/exportLogo';
import {
  collectReconstructedGlassWalls,
  computeGlassWallFade,
  createGlassWallWorkspace,
  renderGlassWalls,
} from '../lib/glassExtrusion';
import { startCanvasReelCapture, type ReelCaptureHandle } from '../lib/reelRecorder';

export interface OrbitCanvasHandle {
  injectChaos(strength: number): number;
  resetCamera(): void;
  replayDraw(): void;
  exportPng(transparent?: boolean): void;
  exportSvg(): void;
  startReel(audio: ReelAudioSession | null, filenameBase: string): boolean;
  cancelReel(): void;
  undoSketch(): void;
  clearSketch(): void;
  commitSketch(): CustomShapeHandle | null;
}

export interface OrbitCanvasProps {
  params: OrbitParams;
  isActive: boolean;
  isPaused: boolean;
  harmonicsOverride?: number | null;
  bloatFps?: number;
  introProgress?: number | null;
  fullContour?: boolean;
  sketchMode?: boolean;
  sketchTool?: 'draw' | 'orbit';
  onSketchStrokeCountChange?: (count: number) => void;
  onReelStateChange?: (secondsLeft: number | null) => void;
  onRipple?: () => void;
  onMorph?: () => void;
  onFirstDrag?: () => void;
  ref?: Ref<OrbitCanvasHandle>;
}

interface ShockRing {
  active: boolean;
  r: number;
  maxR: number;
  alpha: number;
}

interface SparkPool {
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly z: Float32Array;
  readonly vx: Float32Array;
  readonly vy: Float32Array;
  readonly vz: Float32Array;
  readonly life: Float32Array;
  cursor: number;
}

const TAU = Math.PI * 2;
const FOCAL = 3.6;
const RING_STEPS = 36;
const SPARK_COUNT = 32;
const MAX_BLOOM_DIM = 360;
const DEPTH_ALPHA_BACK = 0.3;
const DEPTH_WIDTH_BACK = 0.55;
const LOCAL_DEPTH_BANDS = 5;
const FRONT_BLOOM_MAX_T = 0.4;

function hexWithAlpha(hex: string, alpha: number): string {
  const clean = hex.trim();
  if (/^#[0-9a-f]{6}$/i.test(clean)) {
    const r = Number.parseInt(clean.slice(1, 3), 16);
    const g = Number.parseInt(clean.slice(3, 5), 16);
    const b = Number.parseInt(clean.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  return hex;
}

// Precomputed 36-step unit circle LUT (0 per-frame trig for 3D astrolabe gimbals)
const RING_COS = new Float32Array(RING_STEPS + 1);
const RING_SIN = new Float32Array(RING_STEPS + 1);
for (let i = 0; i <= RING_STEPS; i += 1) {
  const a = (i / RING_STEPS) * TAU;
  RING_COS[i] = Math.cos(a);
  RING_SIN[i] = Math.sin(a);
}

// Hero 3D camera presets per shape (yaw, pitch, zoom)
function getHeroCamera(shape: string): { yaw: number; pitch: number; zoom: number } {
  const key = shape.trim().toUpperCase();
  if (key === 'CAR') return { yaw: -0.44, pitch: 0.06, zoom: 1.12 };
  if (key === 'MOX_BROKEN') return { yaw: 0.24, pitch: 0.28, zoom: 0.96 };
  if (key === 'CIRCLE') return { yaw: -0.28, pitch: 0.26, zoom: 1.02 };
  if (key === '404') return { yaw: -0.22, pitch: 0.18, zoom: 1.0 };
  return { yaw: -0.34, pitch: 0.2, zoom: 1.02 };
}

const exportSlug = (p: OrbitParams): string => {
  const raw = (p.shape ? getCustomShapeMeta(p.shape)?.label : null) ?? p.shape ?? p.mode;
  return (
    raw
      .toLowerCase()
      .replace(/[^a-z0-9а-яё]+/gi, '-')
      .replace(/^-|-$/g, '') || 'mox'
  );
};

const makeRings = (): ShockRing[] =>
  [0, 1, 2].map(() => ({ active: false, r: 0, maxR: 0.95, alpha: 0 }));

const makeSparks = (): SparkPool => ({
  x: new Float32Array(SPARK_COUNT),
  y: new Float32Array(SPARK_COUNT),
  z: new Float32Array(SPARK_COUNT),
  vx: new Float32Array(SPARK_COUNT),
  vy: new Float32Array(SPARK_COUNT),
  vz: new Float32Array(SPARK_COUNT),
  life: new Float32Array(SPARK_COUNT),
  cursor: 0,
});

function createLaserSprite(color: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  if (!g) return c;

  // Soft radial halo
  const halo = g.createRadialGradient(32, 32, 1, 32, 32, 30);
  halo.addColorStop(0, '#ffffff');
  halo.addColorStop(0.18, color);
  halo.addColorStop(0.55, 'rgba(128, 227, 215, 0.18)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = halo;
  g.fillRect(0, 0, 64, 64);

  // Subtle horizontal anamorphic lens flare streak
  g.save();
  g.globalCompositeOperation = 'lighter';
  const streak = g.createLinearGradient(2, 32, 62, 32);
  streak.addColorStop(0, 'rgba(255,255,255,0)');
  streak.addColorStop(0.35, color);
  streak.addColorStop(0.5, '#ffffff');
  streak.addColorStop(0.65, color);
  streak.addColorStop(1, 'rgba(255,255,255,0)');
  g.globalAlpha = 0.55;
  g.fillStyle = streak;
  g.fillRect(2, 30.5, 60, 3);
  g.restore();

  return c;
}

export function OrbitCanvas({
  params,
  isActive,
  isPaused,
  harmonicsOverride = null,
  bloatFps = 0,
  introProgress = null,
  fullContour = false,
  sketchMode = false,
  sketchTool = 'draw',
  onSketchStrokeCountChange,
  onReelStateChange,
  onRipple,
  onMorph,
  onFirstDrag,
  ref,
}: OrbitCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<FourierEngine | null>(null);
  const paramsRef = useRef<OrbitParams>(params);
  const harmonicsRef = useRef<number | null>(harmonicsOverride);
  const bloatFpsRef = useRef<number>(bloatFps);
  const introRef = useRef<number | null>(introProgress);
  const fullContourRef = useRef<boolean>(fullContour);
  const introSeenRef = useRef<boolean>(introProgress !== null);
  const sketchModeRef = useRef<boolean>(sketchMode);
  const sketchToolRef = useRef<'draw' | 'orbit'>(sketchTool);
  const pausedRef = useRef(isPaused);
  const drawRef = useRef<(() => void) | null>(null);
  const startLoopRef = useRef<(() => void) | null>(null);
  const syncSizeRef = useRef<(() => void) | null>(null);
  const pendingResizeRef = useRef(false);
  const onRippleRef = useRef(onRipple);
  const onMorphRef = useRef(onMorph);
  const onFirstDragRef = useRef(onFirstDrag);
  const dragReportedRef = useRef(false);
  const onSketchCountRef = useRef(onSketchStrokeCountChange);
  const onReelStateRef = useRef(onReelStateChange);
  const reducedRef = useRef(false);
  const sizeRef = useRef({ w: 0, h: 0, dpr: 1 });
  const simClockRef = useRef(0);
  const prevShapeRef = useRef<string>(params.shape?.trim().toUpperCase() || 'MOX');

  const sketchStrokesRef = useRef<SketchStroke3D[]>([]);
  const activeStrokeRef = useRef<{
    points: [number, number, number][];
    camYaw: number;
    camPitch: number;
    lastScreenX: number;
    lastScreenY: number;
  } | null>(null);

  const reelRef = useRef<{
    active: boolean;
    elapsed: number;
    durationSec: number;
    lastSecReported: number | null;
    capture: ReelCaptureHandle | null;
    filenameBase: string;
    heroYaw: number;
    heroPitch: number;
    heroZoom: number;
    targetH: number;
  }>({
    active: false,
    elapsed: 0,
    durationSec: 6.0,
    lastSecReported: null,
    capture: null,
    filenameBase: 'mox',
    heroYaw: -0.34,
    heroPitch: 0.2,
    heroZoom: 1.02,
    targetH: MAX_FOURIER_HARMONICS,
  });

  // Critically damped 2nd-order 3D camera + smooth user orbit & cursor field
  const camRef = useRef({
    baseYaw: -0.34,
    basePitch: 0.2,
    baseZoom: 1.02,
    targetYaw: -0.34,
    targetPitch: 0.2,
    targetZoom: 1.02,
    springVelY: 0,
    springVelP: 0,
    springVelZ: 0,
    userYaw: 0,
    userPitch: 0,
    velYaw: 0,
    velPitch: 0,
    userZoom: 1.0,
    targetUserZoom: 1.0,
    hoverYaw: 0,
    hoverPitch: 0,
    targetHoverYaw: 0,
    targetHoverPitch: 0,
    pointerActive: false,
    pointerX: 0,
    pointerY: 0,
    dragging: false,
    movedPx: 0,
    lastX: 0,
    lastY: 0,
  });

  const ringIdxRef = useRef(0);
  const ringsRef = useRef<ShockRing[]>(makeRings());
  const sparksRef = useRef<SparkPool>(makeSparks());
  const lastTipRef = useRef<{ x: number; y: number; z: number; valid: boolean }>({
    x: 0,
    y: 0,
    z: 0,
    valid: false,
  });

  // Zero-GC localized 3D cursor spring displacement buffers
  const springRef = useRef({
    dx: new Float32Array(LOOP_SAMPLES),
    dy: new Float32Array(LOOP_SAMPLES),
    dz: new Float32Array(LOOP_SAMPLES),
    vx: new Float32Array(LOOP_SAMPLES),
    vy: new Float32Array(LOOP_SAMPLES),
    vz: new Float32Array(LOOP_SAMPLES),
  });

  const getEngine = () => (engineRef.current ??= createFourierEngine(42));

  const getCurrentCamera = (morphActive = false): Camera3D => {
    const reel = reelRef.current;
    if (reel.active) {
      const u = Math.max(0, Math.min(1, reel.elapsed / reel.durationSec));
      let yaw = reel.heroYaw;
      let pitch = reel.heroPitch;
      let zoom = reel.heroZoom;
      if (u < 0.38) {
        const b = u / 0.38;
        const ease = 1 - Math.pow(1 - b, 3);
        zoom = reel.heroZoom * (0.86 + 0.14 * ease);
        pitch = reel.heroPitch + (1 - ease) * 0.08;
      } else if (u < 0.88) {
        const o = (u - 0.38) / 0.5;
        const ease = o < 0.5 ? 2 * o * o : 1 - Math.pow(-2 * o + 2, 2) / 2;
        yaw = reel.heroYaw + ease * TAU;
        pitch = reel.heroPitch + Math.sin(o * Math.PI) * 0.06;
      }
      return { yaw, pitch, focal: FOCAL, zoom };
    }

    const c = camRef.current;
    const t = simClockRef.current;
    const freezeDrift = reducedRef.current || sketchModeRef.current;
    const driftY = freezeDrift ? 0 : Math.sin(t * 0.34) * 0.2;
    const driftP = freezeDrift ? 0 : Math.cos(t * 0.26) * 0.03;
    const introP = introRef.current;
    const introZoom = introP !== null ? 0.88 + introP * 0.14 : 1.0;
    const morphZoom = morphActive && !freezeDrift ? 1.05 : 1.0;
    const hoverY = sketchModeRef.current ? 0 : c.hoverYaw;
    const hoverP = sketchModeRef.current ? 0 : c.hoverPitch;
    const yaw = c.baseYaw + c.userYaw + driftY + hoverY;
    const pitch = Math.max(-1.05, Math.min(1.05, c.basePitch + c.userPitch + driftP + hoverP));
    const zoom = Math.max(0.65, Math.min(1.75, c.baseZoom * c.userZoom * introZoom * morphZoom));
    return { yaw, pitch, focal: FOCAL, zoom };
  };

  const spawnRing = (maxR: number) => {
    const slot = ringsRef.current[ringIdxRef.current];
    ringIdxRef.current = (ringIdxRef.current + 1) % ringsRef.current.length;
    if (slot) {
      slot.active = true;
      slot.r = 0.06;
      slot.maxR = maxR;
      slot.alpha = 0.72;
    }
  };

  useEffect(() => {
    onRippleRef.current = onRipple;
  }, [onRipple]);
  useEffect(() => {
    onMorphRef.current = onMorph;
  }, [onMorph]);
  useEffect(() => {
    onFirstDragRef.current = onFirstDrag;
  }, [onFirstDrag]);
  useEffect(() => {
    onSketchCountRef.current = onSketchStrokeCountChange;
  }, [onSketchStrokeCountChange]);
  useEffect(() => {
    onReelStateRef.current = onReelStateChange;
  }, [onReelStateChange]);
  useEffect(() => {
    pausedRef.current = isPaused;
  }, [isPaused]);
  useEffect(() => {
    bloatFpsRef.current = bloatFps;
  }, [bloatFps]);
  useEffect(() => {
    sketchToolRef.current = sketchTool;
  }, [sketchTool]);
  useEffect(() => {
    sketchModeRef.current = sketchMode;
    if (!sketchMode) {
      sketchStrokesRef.current = [];
      activeStrokeRef.current = null;
      onSketchCountRef.current?.(0);
    }
    drawRef.current?.();
  }, [sketchMode]);
  useEffect(() => {
    introRef.current = introProgress;
    if (introProgress !== null) introSeenRef.current = true;
    drawRef.current?.();
  }, [introProgress]);
  useEffect(() => {
    fullContourRef.current = fullContour;
    drawRef.current?.();
  }, [fullContour]);

  const finishReelCleanup = () => {
    const reel = reelRef.current;
    reel.active = false;
    reel.capture = null;
    reel.lastSecReported = null;
    onReelStateRef.current?.(null);
    if (pendingResizeRef.current) {
      pendingResizeRef.current = false;
      syncSizeRef.current?.();
    } else {
      drawRef.current?.();
    }
  };

  const performResetCamera = () => {
    const hero = getHeroCamera(paramsRef.current.shape || 'MOX');
    const c = camRef.current;
    c.userYaw = 0;
    c.userPitch = 0;
    c.velYaw = 0;
    c.velPitch = 0;
    c.userZoom = 1.0;
    c.targetUserZoom = 1.0;
    c.baseYaw = hero.yaw;
    c.basePitch = hero.pitch;
    c.baseZoom = hero.zoom;
    c.targetYaw = hero.yaw;
    c.targetPitch = hero.pitch;
    c.targetZoom = hero.zoom;
    getEngine().resetDraw(0);
    drawRef.current?.();
  };

  useImperativeHandle(ref, () => ({
    injectChaos: (s) => {
      spawnRing(Math.min(1.25, 0.72 + s * 0.28));
      camRef.current.velYaw += 0.38 * s;
      const e = getEngine().injectChaos(s);
      // Radial spring burst across sculpture vertices
      const sp = springRef.current;
      for (let i = 0; i < LOOP_SAMPLES; i += 1) {
        const a = i * 0.37;
        sp.vx[i] = sp.vx[i]! + Math.cos(a) * 0.45 * s;
        sp.vy[i] = sp.vy[i]! + Math.sin(a * 1.3) * 0.45 * s;
        sp.vz[i] = sp.vz[i]! + Math.sin(a * 0.7) * 0.35 * s;
      }
      if (pausedRef.current) drawRef.current?.();
      return e;
    },
    resetCamera: performResetCamera,
    replayDraw: () => {
      introSeenRef.current = false;
      getEngine().resetDraw(0);
      drawRef.current?.();
    },
    exportPng: (transparent = false) => {
      const cur = paramsRef.current;
      const cam = getCurrentCamera(false);
      const activeH = harmonicsRef.current ?? cur.harmonics ?? MAX_FOURIER_HARMONICS;
      exportLogoPng(
        cur.shape || 'MOX',
        cur.palette,
        `mox-${exportSlug(cur)}${transparent ? '-alpha' : ''}.png`,
        transparent,
        {
          yaw: cam.yaw,
          pitch: cam.pitch,
          zoom: cam.zoom,
          harmonics: activeH,
        },
      );
    },
    exportSvg: () => {
      const cur = paramsRef.current;
      exportLogoSvg(cur.shape || 'MOX', cur.palette, 1200, 675, `mox-${exportSlug(cur)}.svg`);
    },
    startReel: (audio, filenameBase) => {
      const canvas = canvasRef.current;
      const reel = reelRef.current;
      if (!canvas || reel.active) {
        audio?.stop();
        return false;
      }
      const cur = paramsRef.current;
      const hero = getHeroCamera(cur.shape || 'MOX');
      const targetH = Math.max(
        1,
        Math.min(
          MAX_FOURIER_HARMONICS,
          Math.round(harmonicsRef.current ?? cur.harmonics ?? MAX_FOURIER_HARMONICS),
        ),
      );
      const slug =
        filenameBase
          .toLowerCase()
          .replace(/[^a-z0-9а-яё]+/gi, '-')
          .replace(/^-|-$/g, '') || exportSlug(cur);

      reel.active = true;
      reel.elapsed = 0;
      reel.durationSec = 6.0;
      reel.lastSecReported = 6;
      reel.filenameBase = slug;
      reel.heroYaw = hero.yaw;
      reel.heroPitch = hero.pitch;
      reel.heroZoom = hero.zoom;
      reel.targetH = targetH;

      // Render frame 0 with solid studio background before captureStream pulls its first frame
      drawRef.current?.();

      const capture = startCanvasReelCapture(canvas, audio, (res) => {
        if (res) {
          triggerDownload(res.blob, `mox-${reel.filenameBase}-reel.${res.ext}`);
        }
        finishReelCleanup();
      });
      if (!capture) {
        reel.active = false;
        reel.lastSecReported = null;
        return false;
      }
      reel.capture = capture;
      onReelStateRef.current?.(6);
      startLoopRef.current?.();
      return true;
    },
    cancelReel: () => {
      const reel = reelRef.current;
      if (!reel.active) return;
      const cap = reel.capture;
      reel.active = false;
      reel.capture = null;
      reel.lastSecReported = null;
      onReelStateRef.current?.(null);
      cap?.abort();
      if (pendingResizeRef.current) {
        pendingResizeRef.current = false;
        syncSizeRef.current?.();
      }
    },
    undoSketch: () => {
      if (sketchStrokesRef.current.length === 0) return;
      sketchStrokesRef.current = sketchStrokesRef.current.slice(0, -1);
      onSketchCountRef.current?.(sketchStrokesRef.current.length);
      drawRef.current?.();
    },
    clearSketch: () => {
      sketchStrokesRef.current = [];
      activeStrokeRef.current = null;
      onSketchCountRef.current?.(0);
      drawRef.current?.();
    },
    commitSketch: () => {
      const strokes = sketchStrokesRef.current;
      if (strokes.length === 0) return null;
      const handle = registerCustomShape({
        label: 'SKETCH',
        kind: '3d',
        strokes,
      });
      if (handle) {
        sketchStrokesRef.current = [];
        activeStrokeRef.current = null;
        onSketchCountRef.current?.(0);
      }
      return handle;
    },
  }));

  useEffect(() => {
    const nextShape = params.shape?.trim().toUpperCase() || 'MOX';
    if (nextShape !== prevShapeRef.current) {
      prevShapeRef.current = nextShape;
      const hero = getHeroCamera(nextShape);
      camRef.current.targetYaw = hero.yaw;
      camRef.current.targetPitch = hero.pitch;
      camRef.current.targetZoom = hero.zoom;
      // Gently relax manual drag toward new hero angle only when not actively dragging
      if (!camRef.current.dragging) {
        camRef.current.userYaw *= 0.25;
        camRef.current.userPitch *= 0.25;
      }
      onMorphRef.current?.();
    }
    paramsRef.current = params;
    harmonicsRef.current = harmonicsOverride;
    getEngine().step(0, params);
    drawRef.current?.();
  }, [params, harmonicsOverride]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedRef.current = mq.matches;
    const onChange = (e: MediaQueryListEvent) => {
      reducedRef.current = e.matches;
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const engine = getEngine();
    const xsBuf = new Float32Array(LOOP_SAMPLES);
    const ysBuf = new Float32Array(LOOP_SAMPLES);
    const zsBuf = new Float32Array(LOOP_SAMPLES);
    const pxBuf = new Float32Array(LOOP_SAMPLES);
    const pyBuf = new Float32Array(LOOP_SAMPLES);
    const pzBuf = new Float32Array(LOOP_SAMPLES);
    const psBuf = new Float32Array(LOOP_SAMPLES);
    const localTBuf = new Float32Array(LOOP_SAMPLES);
    const segBinHead = new Int16Array(8 * LOCAL_DEPTH_BANDS);
    const segBinNext = new Int16Array(LOOP_SAMPLES + 1);
    const glassWs = createGlassWallWorkspace(LOOP_SAMPLES);

    // Preallocated dual-buffer HDR bloom offscreen canvases (zero per-frame alloc)
    const bloomQ = document.createElement('canvas');
    const bloomE = document.createElement('canvas');
    const bloomQCtx = bloomQ.getContext('2d');
    const bloomECtx = bloomE.getContext('2d');
    let bloomW = 1;
    let bloomH = 1;
    let bloomEW = 1;
    let bloomEH = 1;

    // Cached laser sprites & floor gradients (0 per-frame gradient allocations)
    const spriteCache = new Map<string, HTMLCanvasElement>();
    const getLaserSprite = (color: string) => {
      let s = spriteCache.get(color);
      if (!s) {
        s = createLaserSprite(color);
        if (spriteCache.size > 8) spriteCache.clear();
        spriteCache.set(color, s);
      }
      return s;
    };

    let cachedCurve: UnifiedFourierData | null = null;
    let cachedHarmonics = -1;
    let gradKey = '';
    let cachedSpotGrad: CanvasGradient | null = null;
    let cachedReflGrad: CanvasGradient | null = null;
    let cachedFloorSpotGrad: CanvasGradient | null = null;

    const draw = (emitSparks = false) => {
      const { w, h, dpr } = sizeRef.current;
      if (w <= 0 || h <= 0) return;

      const cur = paramsRef.current;
      const isSlop = cur.mode === 'slop';
      const isCollapsed = cur.shape === '404';
      const snap = engine.snapshot();
      const curve = snap.curve;
      const introP = introRef.current;
      const reel = reelRef.current;
      const introTargetH = Math.max(
        1,
        Math.min(
          MAX_FOURIER_HARMONICS,
          Math.round(harmonicsRef.current ?? cur.harmonics ?? MAX_FOURIER_HARMONICS),
        ),
      );
      const targetH = reel.active
        ? Math.round(
            1 +
              (reel.targetH - 1) *
                Math.pow(Math.max(0, Math.min(1, reel.elapsed / (reel.durationSec * 0.38))), 1.9),
          )
        : introP !== null
          ? Math.round(1 + (introTargetH - 1) * Math.pow(Math.max(0, Math.min(1, introP)), 2.2))
          : Math.round(harmonicsRef.current ?? snap.displayHarmonics);
      const activeH = Math.max(
        1,
        Math.min(curve.terms.length || 1, Math.min(MAX_FOURIER_HARMONICS, targetH)),
      );
      const compact = h < 195;
      const cx = w * 0.5;
      const cy =
        introP !== null
          ? h < 420
            ? h * 0.26
            : w < h
              ? h < 600
                ? h * 0.33
                : h * 0.37
              : h * 0.39
          : compact
            ? h * 0.46
            : h * 0.44;
      const sc =
        introP !== null
          ? h < 420
            ? Math.min(h * 0.26, w * 0.21)
            : w < h
              ? Math.min(h * 0.42, w * 0.56)
              : Math.min(h * 0.42, w * 0.33)
          : compact
            ? h * 0.42
            : Math.min(h * 0.45, w * 0.34);
      const cam = getCurrentCamera(snap.isMorphing);

      // Trauma T^2 camera shake & subtle roll
      const tSq = snap.trauma * snap.trauma;
      const shakeX =
        tSq > 1e-4 && !reducedRef.current ? Math.sin(simClockRef.current * 58) * 14 * tSq : 0;
      const shakeY =
        tSq > 1e-4 && !reducedRef.current ? Math.cos(simClockRef.current * 67) * 10 * tSq : 0;
      const rollRad =
        tSq > 1e-4 && !reducedRef.current ? Math.sin(simClockRef.current * 49) * 0.038 * tSq : 0;

      // Reconstruct curve via zero-GC trig recurrence (cached when steady-state)
      if (
        snap.chaosEnergy > 0 ||
        snap.isMorphing ||
        cachedCurve !== curve ||
        cachedHarmonics !== activeH
      ) {
        engine.evalCurveBuffers(activeH, xsBuf, ysBuf, zsBuf);
        if (snap.chaosEnergy === 0 && !snap.isMorphing) {
          cachedCurve = curve;
          cachedHarmonics = activeH;
        } else {
          cachedCurve = null;
        }
      }

      // Single camera matrix for 1-pass SoA projection across all 768 samples
      const cosY = Math.cos(cam.yaw);
      const sinY = Math.sin(cam.yaw);
      const cosP = Math.cos(cam.pitch);
      const sinP = Math.sin(cam.pitch);
      const zoom = cam.zoom ?? 1;
      const focal = cam.focal;
      const n = curve.sampleCount;
      const sp = springRef.current;

      let zMin = Infinity;
      let zMax = -Infinity;
      for (let i = 0; i < n; i += 1) {
        const x = xsBuf[i]! + sp.dx[i]!;
        const y = ysBuf[i]! + sp.dy[i]!;
        const z = zsBuf[i]! + sp.dz[i]!;
        localTBuf[i] = computeLocalFaceDepth(z, curve.halfZ, cam.yaw, cam.pitch);
        const x1 = x * cosY + z * sinY;
        const z1 = -x * sinY + z * cosY;
        const y2 = y * cosP - z1 * sinP;
        const z2 = y * sinP + z1 * cosP;
        const scale = (focal / Math.max(0.65, focal + z2)) * zoom;
        pxBuf[i] = cx + x1 * scale * sc;
        pyBuf[i] = cy + y2 * scale * sc;
        pzBuf[i] = z2;
        psBuf[i] = scale;
        if (z2 < zMin) zMin = z2;
        if (z2 > zMax) zMax = z2;
      }
      if (!Number.isFinite(zMin) || zMax - zMin < 0.05) {
        zMin = -0.3;
        zMax = 0.3;
      }
      const invZSpan = 1 / (zMax - zMin);

      // Dynamic floorY: CAR tires sit flush on glass plane; MOX hovers cleanly above studio floor
      const floorY =
        curve.shape === 'CAR'
          ? Math.max(0.3, curve.maxY + 0.004)
          : Math.max(0.35, curve.maxY + (curve.shape === 'CIRCLE' ? 0.14 : 0.13));
      const floorCenter = project3D(0, floorY, 0, cam, cx, cy, sc);

      // Rebuild cached studio gradients only when geometry/palette shifts
      const floorSpotR = Math.max(w * 0.36, sc * 1.35);
      const nextGradKey = `${w}|${h}|${cur.palette[0]}|${Math.round(floorCenter.y)}`;
      if (nextGradKey !== gradKey) {
        gradKey = nextGradKey;
        cachedSpotGrad = ctx.createRadialGradient(
          cx,
          cy * 0.55,
          sc * 0.05,
          cx,
          cy * 0.9,
          Math.max(w * 0.52, h * 0.65),
        );
        cachedSpotGrad.addColorStop(
          0,
          isSlop ? 'rgba(192, 38, 211, 0.12)' : 'rgba(128, 227, 215, 0.09)',
        );
        cachedSpotGrad.addColorStop(0.55, 'rgba(128, 227, 215, 0.025)');
        cachedSpotGrad.addColorStop(1, 'rgba(11, 14, 20, 0)');

        // Centered circular gradient drawn under scale(1, 0.22) so alpha fades seamlessly to 0 at every edge
        cachedFloorSpotGrad = ctx.createRadialGradient(0, 0, sc * 0.05, 0, 0, floorSpotR);
        cachedFloorSpotGrad.addColorStop(0, 'rgba(128, 227, 215, 0.11)');
        cachedFloorSpotGrad.addColorStop(0.52, 'rgba(128, 227, 215, 0.03)');
        cachedFloorSpotGrad.addColorStop(1, 'rgba(11, 14, 20, 0)');

        cachedReflGrad = ctx.createLinearGradient(
          0,
          floorCenter.y,
          0,
          Math.min(h - 14, floorCenter.y + sc * 0.34),
        );
        cachedReflGrad.addColorStop(0, hexWithAlpha(cur.palette[0], 0.85));
        cachedReflGrad.addColorStop(0.45, hexWithAlpha(cur.palette[0], 0.22));
        cachedReflGrad.addColorStop(0.85, hexWithAlpha(cur.palette[0], 0));
        cachedReflGrad.addColorStop(1, hexWithAlpha(cur.palette[0], 0));
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (reel.active) {
        // Solid obsidian studio backdrop during MediaRecorder capture (avoids alpha=0 codec artifacts)
        ctx.fillStyle = '#0b0e14';
        ctx.fillRect(0, 0, w, h);
      } else {
        ctx.clearRect(0, 0, w, h);
      }

      ctx.save();
      if (shakeX !== 0 || shakeY !== 0 || rollRad !== 0) {
        ctx.translate(cx + shakeX, cy + shakeY);
        ctx.rotate(rollRad);
        ctx.translate(-cx, -cy);
      }

      // 1. Darkroom overhead volumetric key-light cone (no CCTV brackets or 90s uniform grid!)
      if (cachedSpotGrad) {
        ctx.fillStyle = cachedSpotGrad;
        ctx.fillRect(0, 0, w, h);
      }

      // Keep dashed crimson box strictly for satirical Gemini slop mode
      if (isSlop) {
        ctx.save();
        const rx = Math.min(w * 0.44, 0.86 * sc);
        const ry = Math.min(h * 0.42, 0.72 * sc);
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
        ctx.lineWidth = 1;
        ctx.setLineDash([6, 5]);
        ctx.strokeRect(cx - rx, cy - ry, rx * 2, ry * 2);
        ctx.restore();
      }

      const skipPenUp = activeH >= 7 && !snap.isMorphing;
      const headIdx = Math.floor((((snap.phase % 1) + 1) % 1) * n);
      const completed =
        reel.active ||
        introP !== null ||
        fullContourRef.current ||
        introSeenRef.current ||
        snap.drawProgress >= 0.999;
      const drawnEnd = completed ? n : Math.max(1, Math.floor(snap.drawProgress * n));

      // 2. Dark glass studio floor plane: elliptical pool + clean shadow (low N) OR mirrored glass reflection (sculpted 3D)
      if (!compact) {
        ctx.save();
        if (cachedFloorSpotGrad) {
          ctx.save();
          ctx.translate(floorCenter.x, floorCenter.y);
          ctx.scale(1, 0.22);
          ctx.fillStyle = cachedFloorSpotGrad;
          ctx.beginPath();
          ctx.arc(0, 0, floorSpotR, 0, TAU);
          ctx.fill();
          ctx.restore();
        }

        if (drawnEnd >= 2) {
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          if (activeH <= 6) {
            // Simple astrolabe orbit (e.g. N=1): clean XZ orthographic shadow only (no flat reflection bar)
            ctx.strokeStyle = cur.palette[0];
            ctx.globalAlpha = 0.14;
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            let penDown = false;
            for (let s = 0; s <= drawnEnd; s += 2) {
              const idx = s % n;
              if (skipPenUp && curve.penUp[idx] === 1) {
                penDown = false;
                continue;
              }
              const x = xsBuf[idx]!;
              const z = zsBuf[idx]!;
              const x1 = x * cosY + z * sinY;
              const z1 = -x * sinY + z * cosY;
              const y2 = floorY * cosP - z1 * sinP;
              const z2 = floorY * sinP + z1 * cosP;
              const sl = (focal / Math.max(0.65, focal + z2)) * zoom;
              const sx = cx + x1 * sl * sc;
              const sy = cy + y2 * sl * sc;
              if (!penDown) {
                ctx.moveTo(sx, sy);
                penDown = true;
              } else {
                ctx.lineTo(sx, sy);
              }
            }
            ctx.stroke();
          } else if (cachedReflGrad) {
            // Sculpted 3D shape: quiet dark-glass mirrored reflection at full sample resolution
            ctx.strokeStyle = cachedReflGrad;
            ctx.globalAlpha = 0.08;
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            let penDown = false;
            for (let s = 0; s <= drawnEnd; s += 1) {
              const idx = s % n;
              if (skipPenUp && curve.penUp[idx] === 1) {
                penDown = false;
                continue;
              }
              const x = xsBuf[idx]!;
              const yRefl = floorY + Math.max(0, floorY - ysBuf[idx]!) * 0.32;
              const z = zsBuf[idx]!;
              const x1 = x * cosY + z * sinY;
              const z1 = -x * sinY + z * cosY;
              const y2 = yRefl * cosP - z1 * sinP;
              const z2 = yRefl * sinP + z1 * cosP;
              const sl = (focal / Math.max(0.65, focal + z2)) * zoom;
              const sx = cx + x1 * sl * sc;
              const sy = cy + y2 * sl * sc;
              if (!penDown) {
                ctx.moveTo(sx, sy);
                penDown = true;
              } else {
                ctx.lineTo(sx, sy);
              }
            }
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // 3. Precompute astrolabe joint chain in 3D space (root -> 16 rings -> articulated arm -> tip)
      const theta = snap.phase * TAU;
      const chaosPhase = snap.chaosEnergy * 0.55;
      const maxRings = Math.min(activeH, compact ? 8 : 16);
      const maxArmJoints = Math.min(activeH, compact ? 22 : 44);
      let wx = curve.cx;
      let wy = curve.cy;
      let wz = curve.cz;

      const armX: number[] = [wx];
      const armY: number[] = [wy];
      const armZ: number[] = [wz];
      const ringCentersX: number[] = [];
      const ringCentersY: number[] = [];
      const ringCentersZ: number[] = [];

      for (let i = 0; i < activeH; i += 1) {
        const term = curve.terms[i]!;
        if (i < maxRings) {
          ringCentersX.push(wx);
          ringCentersY.push(wy);
          ringCentersZ.push(wz);
        }
        const detune = chaosPhase !== 0 ? chaosPhase * ((i % 7) - 3) * 0.28 : 0;
        const angle = Math.abs(term.freq) * theta + detune;
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        wx += term.ux * c + term.vx * s;
        wy += term.uy * c + term.vy * s;
        wz += term.uz * c + term.vz * s;
        if (i < maxArmJoints) {
          armX.push(wx);
          armY.push(wy);
          armZ.push(wz);
        }
      }

      // Project arm joints once
      const armPx: number[] = [];
      const armPy: number[] = [];
      const armPz: number[] = [];
      for (let i = 0; i < armX.length; i += 1) {
        const p = project3D(armX[i]!, armY[i]!, armZ[i]!, cam, cx, cy, sc);
        armPx.push(p.x);
        armPy.push(p.y);
        armPz.push(p.z);
      }
      const tipProj = project3D(wx, wy, wz, cam, cx, cy, sc);

      // 3.5. Glass extrusion side walls from reconstructed xsBuf/ysBuf/zsBuf (honest N, smooth fade on N/morph/chaos)
      const glassFade = computeGlassWallFade(
        activeH,
        snap.isMorphing,
        snap.morphProgress,
        snap.chaosEnergy,
        !compact && completed && !isSlop,
      );
      if (glassFade > 0.01) {
        collectReconstructedGlassWalls(glassWs, pxBuf, pyBuf, pzBuf, xsBuf, ysBuf, curve);
        renderGlassWalls(ctx, glassWs, cur.palette, glassFade);
      }

      // 4. 8-Bucket Painter's Z-Sort (curve + front/back split 3D gimbal rings + articulated arm)
      const numBuckets = compact ? 4 : 8;
      const baseLineW = compact ? 1.9 : 2.65;
      const baseAlpha = 1.0;
      const zoomWidthPow = Math.pow(zoom, 0.65);

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const bucketIndexOfZ = (zVal: number): number => {
        // Negative z is closer to camera -> higher bucket index (drawn last, in front)
        const u = Math.max(0, Math.min(0.999, (zMax - zVal) * invZSpan));
        return Math.floor(u * numBuckets);
      };

      // Pre-project top gimbal rings and split each into back half & front half by camera-space Z
      interface RingRenderData {
        readonly idx: number;
        readonly backBucket: number;
        readonly frontBucket: number;
        readonly centerZ: number;
        readonly ptsX: Float32Array;
        readonly ptsY: Float32Array;
        readonly ptsZ: Float32Array;
      }
      const ringsToDraw: RingRenderData[] = [];
      for (let i = 0; i < ringCentersX.length; i += 1) {
        const term = curve.terms[i]!;
        if (term.radius * sc * zoom < 3.5) continue;
        const rcx = ringCentersX[i]!;
        const rcy = ringCentersY[i]!;
        const rcz = ringCentersZ[i]!;
        const cProj = project3D(rcx, rcy, rcz, cam, cx, cy, sc);
        const ptsX = new Float32Array(RING_STEPS + 1);
        const ptsY = new Float32Array(RING_STEPS + 1);
        const ptsZ = new Float32Array(RING_STEPS + 1);
        for (let st = 0; st <= RING_STEPS; st += 1) {
          const cp = RING_COS[st]!;
          const spv = RING_SIN[st]!;
          const x = rcx + term.ux * cp + term.vx * spv;
          const y = rcy + term.uy * cp + term.vy * spv;
          const z = rcz + term.uz * cp + term.vz * spv;
          const x1 = x * cosY + z * sinY;
          const z1 = -x * sinY + z * cosY;
          const y2 = y * cosP - z1 * sinP;
          const z2 = y * sinP + z1 * cosP;
          const sl = (focal / Math.max(0.65, focal + z2)) * zoom;
          ptsX[st] = cx + x1 * sl * sc;
          ptsY[st] = cy + y2 * sl * sc;
          ptsZ[st] = z2;
        }
        const zSpread = term.radius * 0.35;
        ringsToDraw.push({
          idx: i,
          backBucket: bucketIndexOfZ(cProj.z + zSpread),
          frontBucket: bucketIndexOfZ(cProj.z - zSpread),
          centerZ: cProj.z,
          ptsX,
          ptsY,
          ptsZ,
        });
      }

      // Bin segments by (Painter Z bucket x local face depth band) in one O(n) pass
      segBinHead.fill(-1);
      for (let s = drawnEnd; s >= 1; s -= 1) {
        const i1 = s % n;
        const i0 = (i1 - 1 + n) % n;
        if (skipPenUp && (curve.penUp[i0] === 1 || curve.penUp[i1] === 1)) continue;
        const b = bucketIndexOfZ((pzBuf[i0]! + pzBuf[i1]!) * 0.5);
        const tMid = (localTBuf[i0]! + localTBuf[i1]!) * 0.5;
        const lb = Math.min(
          LOCAL_DEPTH_BANDS - 1,
          Math.max(0, Math.round(tMid * (LOCAL_DEPTH_BANDS - 1))),
        );
        const slot = b * LOCAL_DEPTH_BANDS + lb;
        segBinNext[s] = segBinHead[slot]!;
        segBinHead[slot] = s;
      }

      for (let b = 0; b < numBuckets; b += 1) {
        const u = (b + 0.5) / numBuckets; // 0 = far, 1 = near

        // 4a. Back halves of 3D astrolabe rings in this depth bucket
        for (const ring of ringsToDraw) {
          if (ring.backBucket !== b) continue;
          const ringBaseAlpha = Math.max(0.08, 0.34 - ring.idx * 0.017);
          ctx.strokeStyle = ring.idx < 2 ? cur.palette[0] : cur.palette[1];
          ctx.globalAlpha = ringBaseAlpha * 0.42;
          ctx.lineWidth = ring.idx < 3 ? 0.9 : 0.65;
          ctx.beginPath();
          let down = false;
          for (let st = 0; st <= RING_STEPS; st += 1) {
            if (ring.ptsZ[st]! > ring.centerZ) {
              if (!down) {
                ctx.moveTo(ring.ptsX[st]!, ring.ptsY[st]!);
                down = true;
              } else {
                ctx.lineTo(ring.ptsX[st]!, ring.ptsY[st]!);
              }
            } else {
              down = false;
            }
          }
          ctx.stroke();
        }

        // 4b. Curve segments in this Painter bucket, styled by local face depth (far->near lb=4..0)
        for (let lb = LOCAL_DEPTH_BANDS - 1; lb >= 0; lb -= 1) {
          let s = segBinHead[b * LOCAL_DEPTH_BANDS + lb]!;
          if (s < 0) continue;
          const tBand = lb / (LOCAL_DEPTH_BANDS - 1);
          const depth = computeDepthModulation(tBand, 0, 1, DEPTH_ALPHA_BACK, DEPTH_WIDTH_BACK);
          ctx.strokeStyle = tBand < 0.5 ? cur.palette[0] : cur.palette[1];
          ctx.lineWidth = baseLineW * zoomWidthPow * depth.width;
          ctx.globalAlpha = baseAlpha * depth.alpha;
          ctx.beginPath();
          let lastRunIdx = -1;
          while (s >= 1) {
            const i1 = s % n;
            const i0 = (i1 - 1 + n) % n;
            if (lastRunIdx !== i0) ctx.moveTo(pxBuf[i0]!, pyBuf[i0]!);
            ctx.lineTo(pxBuf[i1]!, pyBuf[i1]!);
            lastRunIdx = i1;
            s = segBinNext[s]!;
          }
          ctx.stroke();
        }

        // 4c. Articulated mechanical arm links in this depth bucket
        if (armPx.length > 1) {
          ctx.strokeStyle = u > 0.5 ? '#e6fffa' : cur.palette[2];
          ctx.globalAlpha = (0.35 + 0.45 * u) * (compact ? 0.85 : 1);
          ctx.lineWidth = (compact ? 0.95 : 1.25) * (0.75 + 0.45 * u);
          ctx.beginPath();
          for (let i = 0; i < armPx.length - 1; i += 1) {
            const zMid = (armPz[i]! + armPz[i + 1]!) * 0.5;
            if (bucketIndexOfZ(zMid) !== b) continue;
            ctx.moveTo(armPx[i]!, armPy[i]!);
            ctx.lineTo(armPx[i + 1]!, armPy[i + 1]!);
          }
          ctx.stroke();
        }

        // 4d. Front halves of 3D astrolabe rings + cardinal ticks on top 3 gimbals
        for (const ring of ringsToDraw) {
          if (ring.frontBucket !== b) continue;
          const ringBaseAlpha = Math.max(0.09, 0.36 - ring.idx * 0.017);
          ctx.strokeStyle = ring.idx < 2 ? cur.palette[0] : cur.palette[1];
          ctx.globalAlpha = ringBaseAlpha * 1.15;
          ctx.lineWidth = ring.idx < 3 ? 1.45 : 0.95;
          ctx.beginPath();
          let down = false;
          for (let st = 0; st <= RING_STEPS; st += 1) {
            if (ring.ptsZ[st]! <= ring.centerZ) {
              if (!down) {
                ctx.moveTo(ring.ptsX[st]!, ring.ptsY[st]!);
                down = true;
              } else {
                ctx.lineTo(ring.ptsX[st]!, ring.ptsY[st]!);
              }
            } else {
              down = false;
            }
          }
          ctx.stroke();

          // Precision cardinal graduation ticks on top 3 gimbals
          if (ring.idx < 3 && !compact) {
            ctx.fillStyle = cur.palette[2];
            ctx.globalAlpha = ringBaseAlpha * 1.4;
            ctx.beginPath();
            for (const q of [0, 9, 18, 27]) {
              if (ring.ptsZ[q]! <= ring.centerZ) {
                const tx = ring.ptsX[q]!;
                const ty = ring.ptsY[q]!;
                ctx.moveTo(tx + 1.6, ty);
                ctx.arc(tx, ty, 1.6, 0, TAU);
              }
            }
            ctx.fill();
          }
        }
      }

      // Connect final arm tail to exact laser tip + crisp pivot pins
      if (armPx.length > 0) {
        ctx.strokeStyle = cur.palette[2];
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.moveTo(armPx[armPx.length - 1]!, armPy[armPy.length - 1]!);
        ctx.lineTo(tipProj.x, tipProj.y);
        ctx.stroke();

        const pinCount = Math.min(armPx.length, compact ? 8 : 13);
        ctx.fillStyle = '#e6fffa';
        ctx.globalAlpha = 0.8;
        ctx.beginPath();
        for (let i = 0; i < pinCount; i += 1) {
          const r = i === 0 ? 2.6 : Math.max(1.2, 2.0 - i * 0.08);
          ctx.moveTo(armPx[i]! + r, armPy[i]!);
          ctx.arc(armPx[i]!, armPy[i]!, r, 0, TAU);
        }
        ctx.fill();
      }

      // 5. 4-Band Exponential Phosphor Comet + Selective Chromatic R/B Dispersion
      const cometBands = [
        { fromPct: 0.24, toPct: 0.36, color: cur.palette[1], lw: 2.1, alpha: 0.34 },
        { fromPct: 0.12, toPct: 0.24, color: cur.palette[0], lw: 2.4, alpha: 0.62 },
        { fromPct: 0.04, toPct: 0.12, color: '#d8fff9', lw: 2.75, alpha: 0.86 },
        { fromPct: 0.0, toPct: 0.04, color: '#ffffff', lw: 3.1, alpha: 0.98 },
      ] as const;

      const strokeTailRange = (
        targetCtx: CanvasRenderingContext2D,
        startBack: number,
        endBack: number,
        color: string,
        lw: number,
        alpha: number,
        offsetX = 0,
        offsetY = 0,
        scaleFactor = 1,
        frontOnly = false,
      ) => {
        const sStart = completed ? headIdx - endBack : Math.max(0, headIdx - endBack);
        const sEnd = headIdx - startBack;
        if (sEnd <= sStart) return;

        if (frontOnly) {
          targetCtx.strokeStyle = color;
          targetCtx.lineWidth = lw * scaleFactor;
          targetCtx.globalAlpha = alpha;
          targetCtx.beginPath();
          let down = false;
          let any = false;
          for (let s = sStart; s <= sEnd; s += 1) {
            if (!completed && s < 1) {
              down = false;
              continue;
            }
            const i1 = ((s % n) + n) % n;
            const i0 = (i1 - 1 + n) % n;
            if (skipPenUp && (curve.penUp[i0] === 1 || curve.penUp[i1] === 1)) {
              down = false;
              continue;
            }
            if ((localTBuf[i0]! + localTBuf[i1]!) * 0.5 > FRONT_BLOOM_MAX_T) {
              down = false;
              continue;
            }
            if (!down) {
              targetCtx.moveTo(
                (pxBuf[i0]! + offsetX) * scaleFactor,
                (pyBuf[i0]! + offsetY) * scaleFactor,
              );
              down = true;
            }
            targetCtx.lineTo(
              (pxBuf[i1]! + offsetX) * scaleFactor,
              (pyBuf[i1]! + offsetY) * scaleFactor,
            );
            any = true;
          }
          if (any) targetCtx.stroke();
          return;
        }

        for (let lb = LOCAL_DEPTH_BANDS - 1; lb >= 0; lb -= 1) {
          const tBand = lb / (LOCAL_DEPTH_BANDS - 1);
          const depth = computeDepthModulation(tBand, 0, 1, DEPTH_ALPHA_BACK, DEPTH_WIDTH_BACK);
          targetCtx.strokeStyle = tBand >= 0.5 ? cur.palette[1] : color;
          targetCtx.lineWidth = lw * scaleFactor * depth.width;
          targetCtx.globalAlpha = alpha * depth.alpha;
          targetCtx.beginPath();
          let down = false;
          let any = false;
          for (let s = sStart; s <= sEnd; s += 1) {
            if (!completed && s < 1) {
              down = false;
              continue;
            }
            const i1 = ((s % n) + n) % n;
            const i0 = (i1 - 1 + n) % n;
            if (skipPenUp && (curve.penUp[i0] === 1 || curve.penUp[i1] === 1)) {
              down = false;
              continue;
            }
            const tMid = (localTBuf[i0]! + localTBuf[i1]!) * 0.5;
            const segLb = Math.min(
              LOCAL_DEPTH_BANDS - 1,
              Math.max(0, Math.round(tMid * (LOCAL_DEPTH_BANDS - 1))),
            );
            if (segLb !== lb) {
              down = false;
              continue;
            }
            if (!down) {
              targetCtx.moveTo(
                (pxBuf[i0]! + offsetX) * scaleFactor,
                (pyBuf[i0]! + offsetY) * scaleFactor,
              );
              down = true;
            }
            targetCtx.lineTo(
              (pxBuf[i1]! + offsetX) * scaleFactor,
              (pyBuf[i1]! + offsetY) * scaleFactor,
            );
            any = true;
          }
          if (any) targetCtx.stroke();
        }
      };

      for (const band of cometBands) {
        strokeTailRange(
          ctx,
          Math.floor(n * band.fromPct),
          Math.floor(n * band.toPct),
          band.color,
          compact ? band.lw * 0.8 : band.lw,
          band.alpha,
        );
      }

      // Selective chromatic R/B dispersion on hot front-plane nose & during chaos impulses
      const dispPx = Math.min(3.6, 0.9 + snap.chaosEnergy * 2.1 + snap.trauma * 2.2);
      if (!compact && (dispPx > 1.05 || completed)) {
        const noseLen = Math.floor(n * (snap.chaosEnergy > 0.15 ? 0.22 : 0.065));
        const rAlpha = Math.min(0.42, 0.16 + snap.chaosEnergy * 0.18 + snap.trauma * 0.2);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        strokeTailRange(ctx, 0, noseLen, '#ff3b6b', 2.0, rAlpha, -dispPx, -dispPx * 0.35, 1, true);
        strokeTailRange(ctx, 0, noseLen, '#38bdf8', 2.0, rAlpha, dispPx, dispPx * 0.35, 1, true);
        ctx.restore();
      }

      // 6. Vertical laser plumb beam + live floor caustic ellipse
      const penActive = !skipPenUp || curve.penUp[headIdx] === 0;
      if (!compact && penActive) {
        const floorHit = project3D(wx, floorY, wz, cam, cx, cy, sc);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = cur.palette[0];
        ctx.globalAlpha = 0.16;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(tipProj.x, tipProj.y);
        ctx.lineTo(floorHit.x, floorHit.y);
        ctx.stroke();

        ctx.fillStyle = cur.palette[0];
        ctx.globalAlpha = 0.28;
        ctx.beginPath();
        ctx.ellipse(floorHit.x, floorHit.y, 14 * floorHit.scale, 4.5 * floorHit.scale, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }

      // 7. Porsche 911 GT3 optical layer (seated headlights + crimson LED rear lightbar)
      if (curve.shape === 'CAR' && snap.drawProgress > 0.65 && !snap.isMorphing) {
        const carSc = Math.min((w / Math.max(1, h)) * 0.74, 1.0);
        const hlZ = CAR_HALF_BODY_Z * 0.7 * carSc;
        const tlZ = CAR_HALF_BODY_Z * 0.72 * carSc;
        const hlL = project3D(0.87 * carSc, 0.015 * carSc, -hlZ, cam, cx, cy, sc);
        const hlR = project3D(0.87 * carSc, 0.015 * carSc, hlZ, cam, cx, cy, sc);
        const tlL = project3D(-0.92 * carSc, -0.04 * carSc, -tlZ, cam, cx, cy, sc);
        const tlR = project3D(-0.92 * carSc, -0.04 * carSc, tlZ, cam, cx, cy, sc);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        // Warm-white xenon headlights seated cleanly inside the nose
        for (const hl of [hlL, hlR]) {
          ctx.fillStyle = '#fde68a';
          ctx.globalAlpha = 0.28;
          ctx.beginPath();
          ctx.arc(hl.x, hl.y, 6.5 * hl.scale, 0, TAU);
          ctx.fill();
          ctx.fillStyle = '#fffbeb';
          ctx.globalAlpha = 0.92;
          ctx.beginPath();
          ctx.arc(hl.x, hl.y, 2.1 * hl.scale, 0, TAU);
          ctx.fill();
        }
        // Signature Porsche full-width crimson LED taillight bar seated strictly inside rear fascia
        ctx.strokeStyle = '#fb3758';
        ctx.globalAlpha = 0.42;
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.moveTo(tlL.x, tlL.y);
        ctx.lineTo(tlR.x, tlR.y);
        ctx.stroke();
        ctx.strokeStyle = '#ff9bb0';
        ctx.globalAlpha = 0.92;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(tlL.x, tlL.y);
        ctx.lineTo(tlR.x, tlR.y);
        ctx.stroke();
        ctx.restore();
      }

      // 8. Physics-driven motion-blur micro-sparks inheriting -v_tip & bouncing off glass floor
      const sparks = sparksRef.current;
      if (emitSparks && penActive && !compact) {
        const last = lastTipRef.current;
        const tvx = last.valid ? (wx - last.x) * 18 : 0;
        const tvy = last.valid ? (wy - last.y) * 18 : 0;
        const tvz = last.valid ? (wz - last.z) * 18 : 0;
        const idx = sparks.cursor;
        sparks.cursor = (idx + 1) % SPARK_COUNT;
        const jitterA = (snap.phase * 79.3 + idx * 2.39996) % TAU;
        const spread = 0.16 + (idx % 5) * 0.04;
        sparks.x[idx] = wx;
        sparks.y[idx] = wy;
        sparks.z[idx] = wz;
        sparks.vx[idx] = -tvx * 0.22 + Math.cos(jitterA) * spread;
        sparks.vy[idx] = -tvy * 0.22 + Math.sin(jitterA) * spread - 0.12;
        sparks.vz[idx] = -tvz * 0.22 + Math.sin(jitterA * 1.7) * spread;
        sparks.life[idx] = 1.0;
      }
      lastTipRef.current = { x: wx, y: wy, z: wz, valid: true };

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = cur.palette[2];
      ctx.lineWidth = 1.4;
      for (let i = 0; i < SPARK_COUNT; i += 1) {
        const life = sparks.life[i] ?? 0;
        if (life <= 0.02) continue;
        const p0 = project3D(sparks.x[i]!, sparks.y[i]!, sparks.z[i]!, cam, cx, cy, sc);
        const p1 = project3D(
          sparks.x[i]! - sparks.vx[i]! * 0.026,
          sparks.y[i]! - sparks.vy[i]! * 0.026,
          sparks.z[i]! - sparks.vz[i]! * 0.026,
          cam,
          cx,
          cy,
          sc,
        );
        ctx.globalAlpha = life * 0.8;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }

      // 9. Cached 64x64 anamorphic laser head sprite (modulated by tip local face depth)
      const tipLocalT = computeLocalFaceDepth(wz, curve.halfZ, cam.yaw, cam.pitch);
      const tipDepth = computeDepthModulation(tipLocalT, 0, 1, DEPTH_ALPHA_BACK, DEPTH_WIDTH_BACK);
      const sprite = getLaserSprite(cur.palette[0]);
      const spriteSize =
        (compact ? 22 : 34) * (penActive ? 1.0 : 0.6) * (0.68 + 0.32 * tipDepth.width);
      ctx.globalAlpha = (penActive ? 0.96 : 0.45) * tipDepth.alpha;
      ctx.drawImage(
        sprite,
        tipProj.x - spriteSize * 0.5,
        tipProj.y - spriteSize * 0.5,
        spriteSize,
        spriteSize,
      );
      ctx.restore();

      // 10. 3D shockwave rings on chaos impulse / tap
      for (const ring of ringsRef.current) {
        if (!ring.active) continue;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = ring.alpha;
        ctx.strokeStyle = cur.palette[0];
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let i = 0; i <= 32; i += 1) {
          const a = (i / 32) * TAU;
          const rp = project3D(Math.cos(a) * ring.r, Math.sin(a) * ring.r, 0, cam, cx, cy, sc);
          if (i === 0) ctx.moveTo(rp.x, rp.y);
          else ctx.lineTo(rp.x, rp.y);
        }
        ctx.stroke();
        ctx.restore();
      }

      // 11. Dual-Buffer Hardware-Accelerated Bilinear HDR-Bloom (no shadowBlur, no ctx.filter!)
      if (bloomQCtx && bloomECtx && bloomW > 1 && bloomH > 1) {
        const sx = bloomW / w;
        const sy = bloomH / h;
        bloomQCtx.setTransform(1, 0, 0, 1, 0, 0);
        bloomQCtx.clearRect(0, 0, bloomW, bloomH);
        bloomQCtx.lineCap = 'round';
        bloomQCtx.lineJoin = 'round';

        // Emissive front-plane curve + hot comet onto quarter-res bloomQ using local face depth (t <= 0.4)
        bloomQCtx.strokeStyle = cur.palette[0];
        bloomQCtx.lineWidth = Math.max(1.8, 3.6 * sx);
        bloomQCtx.globalAlpha = 0.48;
        bloomQCtx.beginPath();
        let bloomLastIdx = -1;
        for (let s = 1; s <= drawnEnd; s += 1) {
          const i1 = s % n;
          const i0 = (i1 - 1 + n) % n;
          if (skipPenUp && (curve.penUp[i0] === 1 || curve.penUp[i1] === 1)) {
            bloomLastIdx = -1;
            continue;
          }
          if ((localTBuf[i0]! + localTBuf[i1]!) * 0.5 > FRONT_BLOOM_MAX_T) {
            bloomLastIdx = -1;
            continue;
          }
          if (bloomLastIdx !== i0) bloomQCtx.moveTo(pxBuf[i0]! * sx, pyBuf[i0]! * sy);
          bloomQCtx.lineTo(pxBuf[i1]! * sx, pyBuf[i1]! * sy);
          bloomLastIdx = i1;
        }
        bloomQCtx.stroke();

        // Hot comet head onto bloomQ (front face only: t <= 0.4)
        strokeTailRange(
          bloomQCtx,
          0,
          Math.floor(n * 0.22),
          cur.palette[0],
          5.2,
          0.85,
          0,
          0,
          sx,
          true,
        );

        // Laser tip bloom burst onto bloomQ (front face only: t <= 0.4)
        if (tipLocalT <= FRONT_BLOOM_MAX_T) {
          bloomQCtx.fillStyle = cur.palette[0];
          bloomQCtx.globalAlpha = penActive ? 0.9 : 0.35;
          bloomQCtx.beginPath();
          bloomQCtx.arc(tipProj.x * sx, tipProj.y * sy, Math.max(3, 14 * sx), 0, TAU);
          bloomQCtx.fill();
        }

        // Downsample bloomQ -> bloomE (eighth-res wide soft glow)
        bloomECtx.setTransform(1, 0, 0, 1, 0, 0);
        bloomECtx.clearRect(0, 0, bloomEW, bloomEH);
        bloomECtx.imageSmoothingEnabled = true;
        bloomECtx.drawImage(bloomQ, 0, 0, bloomEW, bloomEH);

        // Composite dual-pass HDR bloom onto main canvas with slop/collapsed alpha cap
        const qAlpha = isSlop || isCollapsed ? 0.24 : 0.34;
        const eAlpha = isSlop || isCollapsed ? 0.14 : 0.24;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.imageSmoothingEnabled = true;
        ctx.globalAlpha = qAlpha;
        ctx.drawImage(bloomQ, 0, 0, w, h);
        ctx.globalAlpha = eAlpha;
        ctx.drawImage(bloomE, 0, 0, w, h);
        ctx.restore();
      }

      if (sketchModeRef.current && !reel.active) {
        // Soft veil dims background astrolabe so live 3D air-sculpt ink pops clearly
        ctx.save();
        ctx.fillStyle = 'rgba(11, 14, 20, 0.78)';
        ctx.fillRect(0, 0, w, h);

        // Subtle 3D origin crosshair on the active camera plane
        const oProj = project3D(0, 0, 0, cam, cx, cy, sc);
        ctx.strokeStyle = 'rgba(128, 227, 215, 0.2)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(oProj.x - 10, oProj.y);
        ctx.lineTo(oProj.x + 10, oProj.y);
        ctx.moveTo(oProj.x, oProj.y - 10);
        ctx.lineTo(oProj.x, oProj.y + 10);
        ctx.stroke();

        const allStrokes: readonly (readonly (readonly [number, number, number])[])[] = [
          ...sketchStrokesRef.current.map((s) => s.points),
          ...(activeStrokeRef.current ? [activeStrokeRef.current.points] : []),
        ];

        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (const pts of allStrokes) {
          if (pts.length < 2) continue;
          const projected = pts.map((p) => project3D(p[0], p[1], p[2], cam, cx, cy, sc));

          // Soft additive neon glow pass
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = '#80e3d7';
          ctx.globalAlpha = 0.28;
          ctx.lineWidth = 8.5;
          ctx.beginPath();
          for (let i = 0; i < projected.length; i += 1) {
            const p = projected[i]!;
            if (i === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          }
          ctx.stroke();
          ctx.restore();

          // Crisp luminous cyan stroke + bright specular core
          ctx.strokeStyle = '#80e3d7';
          ctx.globalAlpha = 0.96;
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          for (let i = 0; i < projected.length; i += 1) {
            const p = projected[i]!;
            if (i === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          }
          ctx.stroke();

          ctx.strokeStyle = '#e6fffa';
          ctx.globalAlpha = 0.9;
          ctx.lineWidth = 1.25;
          ctx.stroke();
        }
        ctx.restore();
      }

      if (reel.active) {
        ctx.save();
        ctx.font = '500 11px "JetBrains Mono", monospace';
        ctx.fillStyle = 'rgba(200, 247, 241, 0.5)';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'bottom';
        ctx.fillText(`SWARM ROOM · 3D FOURIER · N=${activeH}`, w - 24, compact ? h - 12 : h - 74);
        ctx.restore();
      }

      ctx.restore();
    };
    drawRef.current = () => draw(false);

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const c = camRef.current;
      const factor = e.deltaY > 0 ? 0.92 : 1.085;
      c.targetUserZoom = Math.max(0.7, Math.min(1.6, c.targetUserZoom * factor));
      if (pausedRef.current) {
        c.userZoom = c.targetUserZoom;
        draw(false);
      }
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });

    const syncSize = () => {
      if (reelRef.current.active) {
        pendingResizeRef.current = true;
        return;
      }
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(2, Math.floor(rect.width));
      const h = Math.max(2, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      sizeRef.current = { w, h, dpr };
      // Even physical buffer dimensions required by H.264 avc1 MediaRecorder codecs
      canvas.width = Math.max(2, Math.round(w * dpr) & ~1);
      canvas.height = Math.max(2, Math.round(h * dpr) & ~1);

      // Cap bloomQ long edge at <= 360px for guaranteed < 0.5ms mobile budget
      const scaleQ = Math.min(0.25, MAX_BLOOM_DIM / Math.max(w, h));
      bloomW = Math.max(1, Math.round(w * scaleQ));
      bloomH = Math.max(1, Math.round(h * scaleQ));
      bloomQ.width = bloomW;
      bloomQ.height = bloomH;
      bloomEW = Math.max(1, Math.round(bloomW * 0.5));
      bloomEH = Math.max(1, Math.round(bloomH * 0.5));
      bloomE.width = bloomEW;
      bloomE.height = bloomEH;

      engine.setAspect(w / h);
      engine.step(0, paramsRef.current);
      cachedCurve = null;
      gradKey = '';
      draw(false);
    };
    syncSizeRef.current = syncSize;
    const ro = new ResizeObserver(syncSize);
    ro.observe(canvas);
    syncSize();

    let rafId = 0;
    let lastTs = 0;
    let lastBloatRenderTs = 0;

    const tick = (ts: number) => {
      const reel = reelRef.current;
      if (!isActive || (!reel.active && isPaused) || document.hidden) {
        rafId = 0;
        return;
      }

      // Act 2 Gemini 19 MB Three.js bloat gag: literally throttle to 10-12 FPS!
      const bloat = reel.active ? 0 : bloatFpsRef.current;
      if (bloat > 0 && !reducedRef.current) {
        const minFrameMs = 1000 / bloat;
        if (lastBloatRenderTs > 0 && ts - lastBloatRenderTs < minFrameMs) {
          rafId = requestAnimationFrame(tick);
          return;
        }
        lastBloatRenderTs = ts;
      } else {
        lastBloatRenderTs = 0;
      }

      const dt = lastTs > 0 ? Math.min(0.05, (ts - lastTs) / 1000) : 1 / 60;
      lastTs = ts;
      simClockRef.current += dt;

      if (reel.active) {
        reel.elapsed += dt;
        const secLeft = Math.max(1, Math.ceil(reel.durationSec - reel.elapsed));
        if (secLeft !== reel.lastSecReported) {
          reel.lastSecReported = secLeft;
          onReelStateRef.current?.(secLeft);
        }
      }

      const base = paramsRef.current;
      engine.step(
        dt,
        !reel.active && reducedRef.current
          ? { ...base, speedScale: Math.min(base.speedScale, 0.25) }
          : base,
      );

      // 2nd-order critically damped camera spring (ω = 4.2 rad/s, ζ = 1.0)
      const c = camRef.current;
      const omega = 4.2;
      const stepSpring = (val: number, target: number, vel: number): [number, number] => {
        const f = val - target;
        const a = -omega * omega * f - 2 * omega * vel;
        const nv = vel + a * dt;
        return [val + nv * dt, nv];
      };
      [c.baseYaw, c.springVelY] = stepSpring(c.baseYaw, c.targetYaw, c.springVelY);
      [c.basePitch, c.springVelP] = stepSpring(c.basePitch, c.targetPitch, c.springVelP);
      [c.baseZoom, c.springVelZ] = stepSpring(c.baseZoom, c.targetZoom, c.springVelZ);

      // Smooth exponential damping for hover parallax & wheel zoom (no instant snaps!)
      const hoverLerp = 1 - Math.exp(-8 * dt);
      c.hoverYaw += (c.targetHoverYaw - c.hoverYaw) * hoverLerp;
      c.hoverPitch += (c.targetHoverPitch - c.hoverPitch) * hoverLerp;
      c.userZoom += (c.targetUserZoom - c.userZoom) * (1 - Math.exp(-12 * dt));

      if (!c.dragging) {
        c.userYaw += c.velYaw * dt;
        c.userPitch = Math.max(-1.05, Math.min(1.05, c.userPitch + c.velPitch * dt));
        const decay = Math.exp(-5.0 * dt);
        c.velYaw *= decay;
        c.velPitch *= decay;
      }

      // Localized 3D cursor magnetic spring across curve samples
      const sp = springRef.current;
      const springK = Math.max(40, Math.min(180, (base.gravity || 1.4) * 75));
      const springDamp = Math.exp(-9.5 * dt);
      const { w, h } = sizeRef.current;
      const cursorActive =
        c.pointerActive &&
        !c.dragging &&
        !reducedRef.current &&
        !sketchModeRef.current &&
        !reel.active &&
        h >= 195;
      const radPx = Math.min(w, h) * 0.14;
      const radSq = radPx * radPx;

      for (let i = 0; i < LOOP_SAMPLES; i += 1) {
        let fx = -springK * sp.dx[i]!;
        let fy = -springK * sp.dy[i]!;
        const fz = -springK * sp.dz[i]!;

        if (cursorActive) {
          const dpx = pxBuf[i]! - c.pointerX;
          const dpy = pyBuf[i]! - c.pointerY;
          const distSq = dpx * dpx + dpy * dpy;
          if (distSq < radSq && distSq > 4) {
            const falloff = 1 - Math.sqrt(distSq) / radPx;
            const push = falloff * falloff * 1.4;
            const invD = 1 / Math.sqrt(distSq);
            fx += dpx * invD * push;
            fy += dpy * invD * push;
          }
        }

        sp.vx[i] = (sp.vx[i]! + fx * dt) * springDamp;
        sp.vy[i] = (sp.vy[i]! + fy * dt) * springDamp;
        sp.vz[i] = (sp.vz[i]! + fz * dt) * springDamp;
        sp.dx[i] = Math.max(-0.22, Math.min(0.22, sp.dx[i]! + sp.vx[i]! * dt));
        sp.dy[i] = Math.max(-0.22, Math.min(0.22, sp.dy[i]! + sp.vy[i]! * dt));
        sp.dz[i] = Math.max(-0.22, Math.min(0.22, sp.dz[i]! + sp.vz[i]! * dt));
      }

      // Advance physics-driven micro-sparks with elastic bounce off dynamic glass floor
      const snapCur = engine.snapshot();
      const sparkFloorY =
        snapCur.curve.shape === 'CAR'
          ? Math.max(0.3, snapCur.curve.maxY + 0.004)
          : Math.max(0.35, snapCur.curve.maxY + 0.13);
      const spk = sparksRef.current;
      for (let i = 0; i < SPARK_COUNT; i += 1) {
        const life = spk.life[i] ?? 0;
        if (life <= 0) continue;
        spk.x[i] = spk.x[i]! + spk.vx[i]! * dt;
        spk.y[i] = spk.y[i]! + spk.vy[i]! * dt;
        spk.z[i] = spk.z[i]! + spk.vz[i]! * dt;
        spk.vy[i] = spk.vy[i]! + 0.75 * dt;
        if (spk.y[i]! >= sparkFloorY) {
          spk.y[i] = sparkFloorY;
          spk.vy[i] = -Math.abs(spk.vy[i]!) * 0.42;
          spk.vx[i] = spk.vx[i]! * 0.78;
          spk.vz[i] = spk.vz[i]! * 0.78;
        }
        spk.life[i] = Math.max(0, life - dt * 1.7);
      }

      for (const ring of ringsRef.current) {
        if (!ring.active) continue;
        ring.r += (ring.maxR - ring.r) * Math.min(1, dt * 6.5) + dt * 0.32;
        ring.alpha = Math.max(0, (1 - ring.r / ring.maxR) * 0.72);
        if (ring.r >= ring.maxR) ring.active = false;
      }

      draw(true);
      if (reel.active && reel.elapsed >= reel.durationSec) {
        const cap = reel.capture;
        reel.capture = null;
        cap?.stop();
      }
      rafId = requestAnimationFrame(tick);
    };

    const start = () => {
      if (isActive && (!isPaused || reelRef.current.active) && !document.hidden && rafId === 0) {
        lastTs = 0;
        rafId = requestAnimationFrame(tick);
      }
    };
    startLoopRef.current = start;
    const reelObj = reelRef.current;
    const onVis = () => {
      if (document.hidden) {
        if (reelObj.active) {
          const cap = reelObj.capture;
          reelObj.active = false;
          reelObj.capture = null;
          reelObj.lastSecReported = null;
          onReelStateRef.current?.(null);
          cap?.abort();
        }
        if (rafId !== 0) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else {
        start();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    start();

    return () => {
      drawRef.current = null;
      startLoopRef.current = null;
      syncSizeRef.current = null;
      if (reelObj.active) {
        const cap = reelObj.capture;
        reelObj.active = false;
        reelObj.capture = null;
        reelObj.lastSecReported = null;
        onReelStateRef.current?.(null);
        cap?.abort();
      }
      canvas.removeEventListener('wheel', onWheel);
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      document.body.classList.remove('dragging-3d');
      if (rafId !== 0) cancelAnimationFrame(rafId);
    };
  }, [isActive, isPaused]);

  const getViewportMetrics = () => {
    const { w, h } = sizeRef.current;
    const compact = h < 195;
    const isIntro = introRef.current !== null;
    return {
      cx: w * 0.5,
      cy: isIntro
        ? h < 420
          ? h * 0.26
          : w < h
            ? h < 600
              ? h * 0.33
              : h * 0.37
            : h * 0.39
        : compact
          ? h * 0.46
          : h * 0.44,
      sc: isIntro
        ? h < 420
          ? Math.min(h * 0.26, w * 0.21)
          : w < h
            ? Math.min(h * 0.42, w * 0.56)
            : Math.min(h * 0.42, w * 0.33)
        : compact
          ? h * 0.42
          : Math.min(h * 0.45, w * 0.34),
    };
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (reelRef.current.active) return;
    e.preventDefault();
    document.body.classList.add('dragging-3d');
    window.getSelection()?.removeAllRanges();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = canvasRef.current?.getBoundingClientRect();
    const px = rect ? e.clientX - rect.left : 0;
    const py = rect ? e.clientY - rect.top : 0;

    if (
      sketchModeRef.current &&
      sketchToolRef.current === 'draw' &&
      e.button !== 2 &&
      !e.shiftKey &&
      rect
    ) {
      const cam = getCurrentCamera(false);
      const vp = getViewportMetrics();
      const pt = unprojectToCameraPlane([px, py], cam, vp);
      activeStrokeRef.current = {
        points: [[pt[0], pt[1], pt[2]]],
        camYaw: cam.yaw,
        camPitch: cam.pitch,
        lastScreenX: px,
        lastScreenY: py,
      };
      drawRef.current?.();
      return;
    }

    const c = camRef.current;
    c.dragging = true;
    c.movedPx = 0;
    c.lastX = e.clientX;
    c.lastY = e.clientY;
    c.velYaw = 0;
    c.velPitch = 0;
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const c = camRef.current;
    c.pointerActive = true;
    c.pointerX = px;
    c.pointerY = py;

    if (activeStrokeRef.current) {
      const st = activeStrokeRef.current;
      if (Math.hypot(px - st.lastScreenX, py - st.lastScreenY) >= 4) {
        const cam = getCurrentCamera(false);
        const vp = getViewportMetrics();
        const pt = unprojectToCameraPlane([px, py], cam, vp);
        st.points.push([pt[0], pt[1], pt[2]]);
        st.lastScreenX = px;
        st.lastScreenY = py;
        drawRef.current?.();
      }
      return;
    }

    if (c.dragging) {
      const dx = e.clientX - c.lastX;
      const dy = e.clientY - c.lastY;
      c.lastX = e.clientX;
      c.lastY = e.clientY;
      c.movedPx += Math.hypot(dx, dy);
      if (!dragReportedRef.current && c.movedPx >= 10) {
        dragReportedRef.current = true;
        onFirstDragRef.current?.();
      }
      c.userYaw += dx * 0.0055;
      c.userPitch = Math.max(-1.05, Math.min(1.05, c.userPitch + dy * 0.0045));
      c.velYaw = dx * 0.03;
      c.velPitch = dy * 0.022;
      if (pausedRef.current || sketchModeRef.current) drawRef.current?.();
    } else if (!reducedRef.current && !sketchModeRef.current) {
      const nx = c.pointerX / Math.max(1, rect.width) - 0.5;
      const ny = c.pointerY / Math.max(1, rect.height) - 0.5;
      c.targetHoverYaw = nx * 0.22;
      c.targetHoverPitch = -ny * 0.13;
    }
  };

  const handlePointerEnd = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    document.body.classList.remove('dragging-3d');
    if (activeStrokeRef.current) {
      const finished = activeStrokeRef.current;
      activeStrokeRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      if (finished.points.length >= 2) {
        sketchStrokesRef.current = [
          ...sketchStrokesRef.current,
          {
            points: finished.points,
            camYaw: finished.camYaw,
            camPitch: finished.camPitch,
          },
        ];
        onSketchCountRef.current?.(sketchStrokesRef.current.length);
      }
      drawRef.current?.();
      return;
    }

    const c = camRef.current;
    if (!c.dragging) return;
    c.dragging = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (c.movedPx < 6 && !sketchModeRef.current && !reelRef.current.active) {
      getEngine().pulseAt(0, 0, 0.75);
      spawnRing(0.76);
      // Localized click ripple crater on spring field
      const sp = springRef.current;
      for (let i = 0; i < LOOP_SAMPLES; i += 1) {
        const a = i * 0.23;
        sp.vz[i] = sp.vz[i]! + Math.cos(a) * 0.55;
      }
      onRippleRef.current?.();
      if (pausedRef.current) drawRef.current?.();
    }
  };

  const handlePointerLeave = () => {
    const c = camRef.current;
    c.pointerActive = false;
    c.targetHoverYaw = 0;
    c.targetHoverPitch = 0;
  };

  const handleDoubleClick = () => {
    if (sketchModeRef.current || reelRef.current.active) return;
    performResetCamera();
  };

  return (
    <canvas
      ref={canvasRef}
      aria-label="Интерактивная 3D-астролябия Фурье — потяни для вращения на 360°, колёсико — зум, двойной клик — сброс камеры, Space — пауза"
      title="Потяни для вращения 360° · Колёсико — зум · Двойной клик — сброс камеры · Space — пауза"
      role="img"
      className={`block h-full w-full touch-none select-none ${
        sketchMode && sketchTool === 'draw'
          ? 'cursor-crosshair'
          : 'cursor-grab active:cursor-grabbing'
      }`}
      onContextMenu={(e) => {
        if (sketchModeRef.current) e.preventDefault();
      }}
      onDragStart={(e) => e.preventDefault()}
      onDoubleClick={handleDoubleClick}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onPointerLeave={handlePointerLeave}
    />
  );
}
