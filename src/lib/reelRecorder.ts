import type { ReelAudioSession } from '../core/types';

export interface ReelCaptureResult {
  readonly blob: Blob;
  readonly ext: 'mp4' | 'webm';
}

export interface ReelCaptureHandle {
  stop(): void;
  abort(): void;
}

const MIME_WITH_AUDIO = [
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/mp4',
  'video/webm',
] as const;

const MIME_VIDEO_ONLY = [
  'video/mp4;codecs=avc1.42E01E',
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/mp4',
  'video/webm',
] as const;

export function isReelRecordingSupported(): boolean {
  return (
    typeof MediaRecorder !== 'undefined' &&
    typeof HTMLCanvasElement !== 'undefined' &&
    typeof HTMLCanvasElement.prototype.captureStream === 'function'
  );
}

function pickSupportedMime(candidates: readonly string[]): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  for (const mime of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) return mime;
    } catch {
      /* ignore unsupported probe */
    }
  }
  return '';
}

function createRecorder(stream: MediaStream, mimeCandidates: readonly string[]): MediaRecorder {
  const mime = pickSupportedMime(mimeCandidates);
  const options: MediaRecorderOptions = { videoBitsPerSecond: 6_000_000 };
  if (mime) options.mimeType = mime;
  return new MediaRecorder(stream, options);
}

export function startCanvasReelCapture(
  canvas: HTMLCanvasElement,
  audio: ReelAudioSession | null,
  onFinish: (result: ReelCaptureResult | null) => void,
): ReelCaptureHandle | null {
  if (!isReelRecordingSupported()) {
    audio?.stop();
    return null;
  }

  let videoStream: MediaStream;
  try {
    videoStream = canvas.captureStream(60);
  } catch {
    audio?.stop();
    return null;
  }

  const videoTracks = videoStream.getVideoTracks();
  if (videoTracks.length === 0) {
    audio?.stop();
    return null;
  }

  const audioTracks = audio?.stream.getAudioTracks() ?? [];
  let activeAudio = audio;
  let combinedStream = new MediaStream([...videoTracks, ...audioTracks]);
  let recorder: MediaRecorder;

  try {
    recorder = createRecorder(
      combinedStream,
      audioTracks.length > 0 ? MIME_WITH_AUDIO : MIME_VIDEO_ONLY,
    );
  } catch {
    // Fallback cleanly to video-only stream if codec+audio pair throws NotSupportedError
    activeAudio?.stop();
    activeAudio = null;
    combinedStream = new MediaStream(videoTracks);
    try {
      recorder = createRecorder(combinedStream, MIME_VIDEO_ONLY);
    } catch {
      for (const t of videoTracks) t.stop();
      return null;
    }
  }

  const chunks: BlobPart[] = [];
  let finished = false;
  let aborted = false;

  const cleanupTracks = () => {
    for (const t of videoTracks) {
      try {
        t.stop();
      } catch {
        /* ignore */
      }
    }
    activeAudio?.stop();
  };

  const watchdog = window.setTimeout(() => {
    if (!finished && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        cleanupTracks();
        if (!finished) {
          finished = true;
          onFinish(null);
        }
      }
    }
  }, 7500);

  recorder.ondataavailable = (ev: BlobEvent) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  recorder.onerror = () => {
    window.clearTimeout(watchdog);
    cleanupTracks();
    if (!finished) {
      finished = true;
      onFinish(null);
    }
  };

  recorder.onstop = () => {
    window.clearTimeout(watchdog);
    cleanupTracks();
    if (finished) return;
    finished = true;
    if (aborted || chunks.length === 0) {
      onFinish(null);
      return;
    }
    const actualMime = (recorder.mimeType || 'video/webm').toLowerCase();
    const ext: 'mp4' | 'webm' = actualMime.includes('mp4') ? 'mp4' : 'webm';
    const blob = new Blob(chunks, { type: recorder.mimeType || 'video/webm' });
    onFinish(blob.size > 0 ? { blob, ext } : null);
  };

  try {
    recorder.start();
  } catch {
    window.clearTimeout(watchdog);
    cleanupTracks();
    return null;
  }

  return {
    stop() {
      if (finished || recorder.state === 'inactive') return;
      try {
        recorder.stop();
      } catch {
        cleanupTracks();
        finished = true;
        onFinish(null);
      }
    },
    abort() {
      aborted = true;
      window.clearTimeout(watchdog);
      if (recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch {
          cleanupTracks();
          if (!finished) {
            finished = true;
            onFinish(null);
          }
        }
      } else {
        cleanupTracks();
        if (!finished) {
          finished = true;
          onFinish(null);
        }
      }
    },
  };
}
