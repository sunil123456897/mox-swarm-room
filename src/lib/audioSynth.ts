import type { AudioCue, AudioSynth } from '../core/types';

const MASTER_GAIN = 0.22;
const CLIP_CEILING = 0.885;

function createSoftClipCurve(samples = 256): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(new ArrayBuffer(samples * Float32Array.BYTES_PER_ELEMENT));
  for (let i = 0; i < samples; i += 1) {
    const x = (i * 2) / (samples - 1) - 1;
    curve[i] = Math.tanh(x * 1.65) * CLIP_CEILING;
  }
  return curve;
}

function getAudioContextCtor(): (new () => AudioContext) | null {
  if (typeof globalThis === 'undefined') return null;
  const g = globalThis as unknown as {
    AudioContext?: new () => AudioContext;
    webkitAudioContext?: new () => AudioContext;
  };
  return g.AudioContext ?? g.webkitAudioContext ?? null;
}

function setParam(param: AudioParam, value: number, atTime: number): void {
  param.value = value;
  param.setValueAtTime(value, atTime);
}

export function createAudioSynth(): AudioSynth {
  let enabled = false;
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;

  function ensureContext(): boolean {
    if (ctx && master) return true;
    const Ctor = getAudioContextCtor();
    if (!Ctor) return false;
    try {
      ctx = new Ctor();
      master = ctx.createGain();
      const shaper = ctx.createWaveShaper();
      shaper.curve = createSoftClipCurve();
      shaper.oversample = '2x';
      setParam(master.gain, MASTER_GAIN, ctx.currentTime);
      master.connect(shaper);
      shaper.connect(ctx.destination);
      return true;
    } catch {
      ctx = null;
      master = null;
      return false;
    }
  }

  function tone(
    type: OscillatorType,
    f0: number,
    f1: number,
    offset: number,
    dur: number,
    gain: number,
  ): void {
    if (!ctx || !master) return;
    const t = ctx.currentTime + offset;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    setParam(osc.frequency, f0, t);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    setParam(env.gain, 0.0001, t);
    env.gain.linearRampToValueAtTime(gain, t + Math.min(0.015, dur * 0.25));
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(env);
    env.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.015);
  }

  function setEnabled(next: boolean): boolean {
    if (!next) {
      enabled = false;
      if (ctx && ctx.state === 'running') void ctx.suspend().catch(() => undefined);
      return false;
    }
    if (!ensureContext() || !ctx || !master) {
      enabled = false;
      return false;
    }
    setParam(master.gain, MASTER_GAIN, ctx.currentTime);
    void ctx.resume().catch(() => undefined);
    enabled = true;
    return true;
  }

  function play(cue: AudioCue, intensity = 1): void {
    if (!enabled || !ctx || !master) return;
    const lv = Math.max(0.25, Math.min(1.4, Number.isFinite(intensity) ? intensity : 1));
    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);

    if (cue === 'msg') {
      tone('sine', 520, 610, 0, 0.055, 0.14 * lv);
    } else if (cue === 'choice') {
      tone('triangle', 392, 440, 0, 0.06, 0.2 * lv);
      tone('triangle', 587, 587, 0.045, 0.085, 0.18 * lv);
    } else if (cue === 'chaos') {
      tone('sawtooth', 165, 58, 0, 0.17, 0.28 * lv);
      tone('square', 235, 92, 0.015, 0.11, 0.12 * lv);
    } else if (cue === 'mutate') {
      tone('sine', 330, 330, 0, 0.14, 0.15 * lv);
      tone('sine', 494, 494, 0.045, 0.16, 0.15 * lv);
      tone('sine', 659, 659, 0.09, 0.19, 0.13 * lv);
    } else if (cue === 'ending') {
      tone('sine', 261.63, 261.63, 0, 0.42, 0.17 * lv);
      tone('sine', 329.63, 329.63, 0.05, 0.4, 0.15 * lv);
      tone('sine', 392.0, 392.0, 0.1, 0.38, 0.15 * lv);
      tone('sine', 523.25, 523.25, 0.16, 0.44, 0.14 * lv);
    }
  }

  function dispose(): void {
    enabled = false;
    const closing = ctx;
    ctx = null;
    master = null;
    if (closing) void closing.close().catch(() => undefined);
  }

  return { setEnabled, play, dispose };
}
