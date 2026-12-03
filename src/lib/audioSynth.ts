import type { AudioCue, AudioSynth, ReelAudioSession } from '../core/types';

const MASTER_GAIN = 0.22;
const CLIP_CEILING = 0.885;
const SNAP_SCALE = [293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99] as const;
// D-Lydian harmonic series for Fourier N-slider & 3D morph resonance
const LYDIAN_OVERTONES = [146.83, 220.0, 293.66, 369.99, 440.0, 554.37, 659.25, 880.0] as const;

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

function setParamSmooth(param: AudioParam, value: number, atTime: number, tau = 0.012): void {
  param.cancelScheduledValues(atTime);
  param.setTargetAtTime(value, atTime, tau);
}

export function createAudioSynth(): AudioSynth {
  let enabled = false;
  let ctx: AudioContext | null = null;
  let synthBus: GainNode | null = null;
  let shaperNode: WaveShaperNode | null = null;
  let speakerGain: GainNode | null = null;
  let recordGain: GainNode | null = null;
  let mediaDest: MediaStreamAudioDestinationNode | null = null;
  const activeReelStops = new Set<() => void>();
  let snapIdx = 0;
  let lastScrubMs = 0;

  function ensureContext(): boolean {
    if (ctx && synthBus && shaperNode && speakerGain) return true;
    const Ctor = getAudioContextCtor();
    if (!Ctor) return false;
    try {
      ctx = new Ctor();
      synthBus = ctx.createGain();
      synthBus.gain.setValueAtTime(1.0, ctx.currentTime);
      shaperNode = ctx.createWaveShaper();
      shaperNode.curve = createSoftClipCurve();
      shaperNode.oversample = '2x';
      speakerGain = ctx.createGain();
      speakerGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      if (enabled) {
        setParamSmooth(speakerGain.gain, MASTER_GAIN, ctx.currentTime, 0.015);
      }
      synthBus.connect(shaperNode);
      shaperNode.connect(speakerGain);
      speakerGain.connect(ctx.destination);
      return true;
    } catch {
      ctx = null;
      synthBus = null;
      shaperNode = null;
      speakerGain = null;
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
    lpfCutoffHz?: number,
    trackOsc?: OscillatorNode[],
  ): void {
    if (!ctx || !synthBus) return;
    const t = ctx.currentTime + offset;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, f0), t);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(gain, t + Math.min(0.025, dur * 0.25));
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    if (lpfCutoffHz !== undefined) {
      const lpf = ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.Q.setValueAtTime(2.2, t);
      lpf.frequency.setValueAtTime(Math.max(180, Math.min(12000, lpfCutoffHz)), t);
      osc.connect(lpf);
      lpf.connect(env);
      env.connect(synthBus);
      osc.onended = () => {
        osc.disconnect();
        lpf.disconnect();
        env.disconnect();
      };
    } else {
      osc.connect(env);
      env.connect(synthBus);
      osc.onended = () => {
        osc.disconnect();
        env.disconnect();
      };
    }

    osc.start(t);
    osc.stop(t + dur + 0.02);
    trackOsc?.push(osc);
  }

  function setEnabled(next: boolean): boolean {
    if (!next) {
      enabled = false;
      if (ctx && speakerGain) {
        setParamSmooth(speakerGain.gain, 0.0001, ctx.currentTime, 0.012);
        const closingCtx = ctx;
        window.setTimeout(() => {
          if (!enabled && activeReelStops.size === 0 && closingCtx.state === 'running') {
            void closingCtx.suspend().catch(() => undefined);
          }
        }, 55);
      }
      return false;
    }
    if (!ensureContext() || !ctx || !speakerGain) {
      enabled = false;
      return false;
    }
    setParamSmooth(speakerGain.gain, MASTER_GAIN, ctx.currentTime, 0.015);
    void ctx.resume().catch(() => undefined);
    enabled = true;
    return true;
  }

  function startReelAudio(durationSec = 6): ReelAudioSession | null {
    if (!ensureContext() || !ctx || !shaperNode || !speakerGain) return null;
    if (typeof ctx.createMediaStreamDestination !== 'function') return null;

    if (!mediaDest || !recordGain) {
      try {
        recordGain = ctx.createGain();
        recordGain.gain.setValueAtTime(0.0001, ctx.currentTime);
        mediaDest = ctx.createMediaStreamDestination();
        shaperNode.connect(recordGain);
        recordGain.connect(mediaDest);
      } catch {
        recordGain = null;
        mediaDest = null;
        return null;
      }
    }

    void ctx.resume().catch(() => undefined);
    setParamSmooth(recordGain.gain, MASTER_GAIN, ctx.currentTime, 0.02);
    setParamSmooth(speakerGain.gain, enabled ? MASTER_GAIN : 0.0001, ctx.currentTime, 0.015);

    const dur = Math.max(2, Math.min(12, durationSec));
    const oscs: OscillatorNode[] = [];

    // 0..2.3s: Rising D-Lydian harmonic birth synced with N: 1 -> 144
    const riseNotes = [146.83, 220.0, 293.66, 369.99, 440.0, 554.37, 587.33];
    riseNotes.forEach((freq, idx) => {
      const start = idx * 0.3;
      const cutoff = 420 + idx * 520;
      tone('sine', freq, freq * 1.003, start, 0.72, 0.14, cutoff, oscs);
      tone('triangle', freq * 2, freq * 2, start + 0.03, 0.48, 0.055, cutoff * 1.3, oscs);
    });

    // 2.2..5.3s: Warm floating D-Lydian studio showcase pad
    const padStart = Math.min(2.2, dur * 0.36);
    const padDur = Math.max(1.2, dur - padStart - 0.75);
    tone('sine', 146.83, 146.83, padStart, padDur, 0.16, 1100, oscs);
    tone('triangle', 293.66, 295.0, padStart + 0.06, padDur, 0.09, 1800, oscs);
    tone('sine', 369.99, 369.99, padStart + 0.14, padDur * 0.92, 0.075, 2400, oscs);
    tone('sine', 554.37, 587.33, padStart + 0.25, padDur * 0.85, 0.055, 3400, oscs);

    // Final resolve shimmer with clean exponential fade-out before clip end
    const finStart = Math.max(padStart + 0.5, dur - 1.05);
    const finDur = Math.max(0.4, dur - finStart - 0.05);
    tone('sine', 293.66, 293.66, finStart, finDur, 0.13, 2200, oscs);
    tone('sine', 440.0, 440.0, finStart + 0.05, finDur - 0.05, 0.1, 2800, oscs);
    tone('sine', 587.33, 587.33, finStart + 0.1, finDur - 0.1, 0.08, 3600, oscs);

    let stopped = false;
    const stop = () => {
      if (stopped) return;
      stopped = true;
      activeReelStops.delete(stop);
      for (const osc of oscs) {
        try {
          osc.stop();
        } catch {
          /* already stopped */
        }
      }
      if (ctx && recordGain && activeReelStops.size === 0) {
        setParamSmooth(recordGain.gain, 0.0001, ctx.currentTime, 0.015);
        const closingCtx = ctx;
        window.setTimeout(() => {
          if (!enabled && activeReelStops.size === 0 && closingCtx.state === 'running') {
            void closingCtx.suspend().catch(() => undefined);
          }
        }, 65);
      }
    };
    activeReelStops.add(stop);
    return { stream: mediaDest.stream, stop };
  }

  function playHarmonicScrub(n: number, maxN: number): void {
    if (!enabled || !ctx || !synthBus) return;
    const now = performance.now();
    if (now - lastScrubMs < 45) return;
    lastScrubMs = now;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);

    const safeN = Math.max(1, Math.min(maxN, Math.round(n)));
    const ratio = Math.log(safeN) / Math.max(1, Math.log(Math.max(2, maxN)));
    const cutoff = 280 * Math.pow(safeN, 0.62);
    const noteIdx = Math.min(
      LYDIAN_OVERTONES.length - 1,
      Math.floor(ratio * LYDIAN_OVERTONES.length),
    );
    const f = LYDIAN_OVERTONES[noteIdx] ?? 146.83;

    // N=1..8: pure fundamental sine; higher N blooms D-Lydian overtones + crystal shimmer
    tone('sine', 146.83, 146.83, 0, 0.085, 0.12, cutoff);
    if (safeN >= 6) {
      tone('triangle', f, f * 1.004, 0, 0.095, 0.09 * (0.4 + ratio * 0.6), cutoff);
    }
    if (safeN >= 48) {
      tone('sine', f * 2, f * 2, 0.01, 0.08, 0.045 * ratio, cutoff * 1.4);
    }
  }

  function play(cue: AudioCue, intensity = 1, variant?: string): void {
    if (!enabled || !ctx || !synthBus) return;
    const lv = Math.max(0.25, Math.min(1.4, Number.isFinite(intensity) ? intensity : 1));
    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);

    if (cue === 'msg') {
      if (variant === 'gpt') {
        tone('square', 320, 320, 0, 0.042, 0.11 * lv);
      } else if (variant === 'claude') {
        tone('sine', 440, 495, 0, 0.075, 0.14 * lv);
      } else if (variant === 'gemini') {
        tone('triangle', 587, 659, 0, 0.045, 0.13 * lv);
        tone('triangle', 659, 784, 0.042, 0.055, 0.13 * lv);
      } else if (variant === 'grok') {
        tone('sawtooth', 170, 145, 0, 0.07, 0.14 * lv);
      } else if (variant === 'ban' || variant === 'error') {
        tone('sawtooth', 210, 95, 0, 0.14, 0.17 * lv);
        tone('square', 155, 82, 0.02, 0.12, 0.1 * lv);
      } else {
        tone('sine', 520, 610, 0, 0.055, 0.14 * lv);
      }
    } else if (cue === 'choice') {
      tone('triangle', 392, 440, 0, 0.06, 0.2 * lv);
      tone('triangle', 587, 587, 0.045, 0.085, 0.18 * lv);
    } else if (cue === 'chaos') {
      tone('sawtooth', 165, 58, 0, 0.17, 0.28 * lv);
      tone('square', 235, 92, 0.015, 0.11, 0.12 * lv);
    } else if (cue === 'morph') {
      tone('sine', 146.83, 220.0, 0, 0.34, 0.14 * lv, 1400);
      tone('triangle', 293.66, 369.99, 0.04, 0.32, 0.11 * lv, 2600);
      tone('sine', 440.0, 587.33, 0.09, 0.28, 0.08 * lv, 4200);
    } else if (cue === 'mutate') {
      tone('sine', 330, 330, 0, 0.14, 0.15 * lv);
      tone('sine', 494, 494, 0.045, 0.16, 0.15 * lv);
      tone('sine', 659, 659, 0.09, 0.19, 0.13 * lv);
    } else if (cue === 'snap') {
      const freq = SNAP_SCALE[snapIdx % SNAP_SCALE.length] ?? 440;
      snapIdx = (snapIdx + 1) % SNAP_SCALE.length;
      tone('triangle', freq, freq * 1.005, 0, 0.13, 0.16 * lv);
      tone('sine', freq * 2, freq * 2, 0.015, 0.09, 0.06 * lv);
    } else if (cue === 'ripple') {
      tone('sine', 110, 48, 0, 0.16, 0.2 * lv);
    } else if (cue === 'ending') {
      if (variant === 'purple_slop') {
        tone('sawtooth', 311, 317, 0, 0.16, 0.13 * lv);
        tone('square', 374, 366, 0.08, 0.16, 0.12 * lv);
        tone('sawtooth', 469, 478, 0.16, 0.18, 0.13 * lv);
        tone('square', 618, 604, 0.24, 0.28, 0.12 * lv);
      } else if (variant === 'overengineered_void') {
        tone('sine', 293.66, 293.66, 0, 0.2, 0.14 * lv);
        tone('sine', 349.23, 349.23, 0.11, 0.16, 0.12 * lv);
        tone('sawtooth', 210, 95, 0.24, 0.2, 0.18 * lv);
      } else if (variant === 'chaos_rebel') {
        tone('sawtooth', 420, 65, 0, 0.28, 0.18 * lv);
        tone('square', 310, 72, 0.06, 0.22, 0.13 * lv);
        tone('sawtooth', 190, 52, 0.14, 0.24, 0.14 * lv);
      } else {
        tone('sine', 261.63, 261.63, 0, 0.42, 0.17 * lv);
        tone('sine', 329.63, 329.63, 0.05, 0.4, 0.15 * lv);
        tone('sine', 392.0, 392.0, 0.1, 0.38, 0.15 * lv);
        tone('sine', 523.25, 523.25, 0.16, 0.44, 0.14 * lv);
      }
    }
  }

  function dispose(): void {
    enabled = false;
    for (const stop of Array.from(activeReelStops)) stop();
    activeReelStops.clear();
    const closing = ctx;
    ctx = null;
    synthBus = null;
    shaperNode = null;
    speakerGain = null;
    recordGain = null;
    mediaDest = null;
    if (closing) void closing.close().catch(() => undefined);
  }

  return { setEnabled, play, playHarmonicScrub, startReelAudio, dispose };
}
