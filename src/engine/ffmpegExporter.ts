import { FFmpeg } from '@ffmpeg/ffmpeg';
import { toBlobURL } from '@ffmpeg/util';
import {
  ExportFormat,
  ExportFps,
  ExportResolution,
  VideoProject,
} from '../types/editor';
import { mixProjectAudioToWav } from '../utils/audioSynth';
import { getDimensionsForProject, getProjectDuration } from '../utils/sampleMedia';
import { WebGLCompositor } from './webglCompositor';

export type RenderSpeedMode = 'turbo' | 'precision';

export interface ExportProgress {
  phase: 'loading' | 'rendering' | 'encoding' | 'done';
  percent: number;
  message: string;
}

export interface ExportResult {
  blob: Blob;
  url: string;
  sizeBytes: number;
  format: ExportFormat;
  filename: string;
  renderMs: number;
}

let sharedFFmpeg: FFmpeg | null = null;
let ffmpegLoaded = false;

async function getFFmpegInstance(onStatus: (msg: string) => void): Promise<FFmpeg> {
  if (sharedFFmpeg && ffmpegLoaded) return sharedFFmpeg;
  const ffmpeg = sharedFFmpeg || new FFmpeg();
  sharedFFmpeg = ffmpeg;

  onStatus('Loading FFmpeg.wasm core...');

  const coreURL = await toBlobURL('/ffmpeg/ffmpeg-core.js', 'text/javascript');
  const wasmURL = await toBlobURL('/ffmpeg/ffmpeg-core.wasm', 'application/wasm');

  await ffmpeg.load({ coreURL, wasmURL });
  ffmpegLoaded = true;
  return ffmpeg;
}

function canvasToJpegBytes(canvas: HTMLCanvasElement, quality = 0.88): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      async (blob) => {
        if (!blob) {
          reject(new Error('Failed to capture WebGL frame'));
          return;
        }
        const buf = await blob.arrayBuffer();
        resolve(new Uint8Array(buf));
      },
      'image/jpeg',
      quality
    );
  });
}

/**
 * Hardware GPU Fast Render via WebGL + captureStream + MediaRecorder + Web Audio mixing.
 * Renders smoothly at full GPU speed with native hardware encoding.
 */
async function exportTurboGPU(
  project: VideoProject,
  resolution: ExportResolution,
  fps: ExportFps,
  format: ExportFormat,
  onProgress: (p: ExportProgress) => void,
  signal?: { cancelled: boolean }
): Promise<ExportResult> {
  const t0 = performance.now();
  const duration = getProjectDuration(project);
  const scaleFactor =
    resolution === '4K' ? 0.65 : resolution === '2K' ? 0.78 : resolution === '1080P' ? 0.88 : 1;
  const { width, height } = getDimensionsForProject(
    project.aspectRatio,
    resolution,
    scaleFactor,
    project.customWidth,
    project.customHeight
  );

  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = width;
  exportCanvas.height = height;

  const compositor = new WebGLCompositor(exportCanvas);
  onProgress({ phase: 'loading', percent: 5, message: 'Warming up GPU WebGL shaders...' });
  await compositor.preloadProjectMedia(project);

  // Mix project audio into an AudioContext stream destination
  const mixedWav = await mixProjectAudioToWav(project.audioClips, duration);
  const videoStream = exportCanvas.captureStream(fps);
  const combinedStream = new MediaStream(videoStream.getVideoTracks());

  let audioCtx: AudioContext | null = null;
  let audioSrcNode: AudioBufferSourceNode | null = null;

  if (mixedWav) {
    try {
      audioCtx = new AudioContext();
      const arr = await mixedWav.arrayBuffer();
      const decoded = await audioCtx.decodeAudioData(arr);
      const dest = audioCtx.createMediaStreamDestination();
      audioSrcNode = audioCtx.createBufferSource();
      audioSrcNode.buffer = decoded;
      audioSrcNode.connect(dest);
      dest.stream.getAudioTracks().forEach((tr) => combinedStream.addTrack(tr));
    } catch {
      // Proceed video-only if audio attach fails
    }
  }

  // Pick fastest supported hardware mimeType
  const mp4Candidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4',
  ];
  const webmCandidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];

  const candidates =
    format === 'MP4' ? [...mp4Candidates, ...webmCandidates] : [...webmCandidates, ...mp4Candidates];
  const mimeType =
    candidates.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) ||
    'video/webm';

  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond:
      resolution === '4K' ? 12_000_000 : resolution === '2K' ? 8_000_000 : 5_000_000,
  });

  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const stoppedPromise = new Promise<Blob>((resolve) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: mimeType.split(';')[0] }));
    };
  });

  recorder.start(200);
  if (audioSrcNode) audioSrcNode.start(0);

  const hasVideos = compositor.hasActiveVideos(project);
  const startWall = performance.now();

  await new Promise<void>((resolve, reject) => {
    const step = async () => {
      if (signal?.cancelled) {
        recorder.stop();
        reject(new Error('Export cancelled'));
        return;
      }
      const elapsed = (performance.now() - startWall) / 1000;
      if (elapsed >= duration) {
        compositor.renderFrame(project, duration, width, height);
        resolve();
        return;
      }
      if (hasVideos) {
        compositor.syncVideosLive(project, elapsed, true);
      }
      compositor.renderFrame(project, elapsed, width, height);
      const pct = 8 + Math.min(89, Math.round((elapsed / duration) * 89));
      onProgress({
        phase: 'rendering',
        percent: pct,
        message: `Turbo GPU Render · ${elapsed.toFixed(1)}s / ${duration.toFixed(1)}s`,
      });
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });

  if (audioSrcNode) {
    try {
      audioSrcNode.stop();
    } catch {
      // ignore
    }
  }
  if (audioCtx) {
    audioCtx.close().catch(() => {});
  }

  onProgress({ phase: 'encoding', percent: 97, message: 'Finalizing video stream...' });
  recorder.stop();
  const rawBlob = await stoppedPromise;

  const actualExt = mimeType.includes('mp4') ? 'mp4' : 'webm';
  const actualFormat: ExportFormat = actualExt === 'mp4' ? 'MP4' : 'WEBM';
  const url = URL.createObjectURL(rawBlob);

  onProgress({ phase: 'done', percent: 100, message: 'Fast Render Complete!' });
  const safeTitle = (project.title || 'cherry_edit').toLowerCase().replace(/[^a-z0-9]+/g, '_');

  return {
    blob: rawBlob,
    url,
    sizeBytes: rawBlob.size,
    format: actualFormat,
    filename: `${safeTitle}_${resolution}.${actualExt}`,
    renderMs: Math.round(performance.now() - t0),
  };
}

/**
 * Pipelined FFmpeg.wasm Frame-Accurate Exporter (with batch parallel frame writes & ultrafast preset).
 */
export async function exportProjectWithFFmpeg(
  project: VideoProject,
  resolution: ExportResolution,
  fps: ExportFps,
  format: ExportFormat,
  onProgress: (p: ExportProgress) => void,
  signal?: { cancelled: boolean },
  speedMode: RenderSpeedMode = 'turbo'
): Promise<ExportResult> {
  if (speedMode === 'turbo' && format !== 'GIF') {
    return exportTurboGPU(project, resolution, fps, format, onProgress, signal);
  }

  const t0 = performance.now();
  const duration = getProjectDuration(project);
  const scaleFactor =
    resolution === '4K' ? 0.55 : resolution === '2K' ? 0.65 : resolution === '1080P' ? 0.78 : 0.92;
  const { width, height } = getDimensionsForProject(
    project.aspectRatio,
    resolution,
    scaleFactor,
    project.customWidth,
    project.customHeight
  );

  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = width;
  exportCanvas.height = height;

  const compositor = new WebGLCompositor(exportCanvas);
  onProgress({ phase: 'loading', percent: 4, message: 'Preparing media & WebGL shaders...' });
  await compositor.preloadProjectMedia(project);

  const ffmpeg = await getFFmpegInstance((msg) =>
    onProgress({ phase: 'loading', percent: 8, message: msg })
  );

  const hasVideos = compositor.hasActiveVideos(project);
  const effectiveFps = Math.min(60, fps);
  const totalFrames = Math.max(1, Math.ceil(duration * effectiveFps));
  const writtenFiles: string[] = [];
  const writeQueue: Promise<void>[] = [];

  for (let i = 0; i < totalFrames; i++) {
    if (signal?.cancelled) {
      throw new Error('Export cancelled');
    }
    const t = i / effectiveFps;
    if (hasVideos) {
      await compositor.seekVideosForExport(project, t);
    }
    compositor.renderFrame(project, t, width, height);

    const frameName = `frame_${String(i + 1).padStart(5, '0')}.jpg`;
    const bytes = await canvasToJpegBytes(exportCanvas, 0.86);
    writtenFiles.push(frameName);

    // Pipeline MEMFS write calls in batches of 8 for faster rendering
    writeQueue.push(ffmpeg.writeFile(frameName, bytes).then(() => {}));
    if (writeQueue.length >= 8) {
      await Promise.all(writeQueue.splice(0, writeQueue.length));
    }

    const pct = 10 + Math.round(((i + 1) / totalFrames) * 55);
    onProgress({
      phase: 'rendering',
      percent: pct,
      message: `Rendering frame ${i + 1} / ${totalFrames}`,
    });
  }
  if (writeQueue.length > 0) {
    await Promise.all(writeQueue);
  }

  onProgress({ phase: 'encoding', percent: 68, message: 'Mixing audio tracks...' });
  const mixedAudio = await mixProjectAudioToWav(project.audioClips, duration);
  let hasAudio = false;
  if (mixedAudio) {
    const audioBytes = new Uint8Array(await mixedAudio.arrayBuffer());
    await ffmpeg.writeFile('audio.wav', audioBytes);
    writtenFiles.push('audio.wav');
    hasAudio = true;
  }

  const ext = format.toLowerCase();
  const outputName = `cherry_export.${ext}`;

  const progressHandler = ({ progress }: { progress: number }) => {
    const encPct = 70 + Math.min(28, Math.round(progress * 28));
    onProgress({
      phase: 'encoding',
      percent: encPct,
      message: `FFmpeg.wasm encoding ${format}...`,
    });
  };
  ffmpeg.on('progress', progressHandler);

  try {
    const args: string[] = ['-framerate', String(effectiveFps), '-i', 'frame_%05d.jpg'];
    if (hasAudio && format !== 'GIF') {
      args.push('-i', 'audio.wav');
    }

    if (format === 'MP4') {
      args.push(
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-preset',
        'ultrafast',
        '-tune',
        'zerolatency',
        '-crf',
        '24'
      );
      if (hasAudio) {
        args.push('-c:a', 'aac', '-b:a', '128k', '-shortest');
      }
      args.push('-movflags', '+faststart');
    } else if (format === 'WEBM') {
      args.push('-c:v', 'libvpx', '-b:v', '2M', '-deadline', 'realtime', '-cpu-used', '8');
      if (hasAudio) {
        args.push('-c:a', 'libvorbis', '-shortest');
      }
    } else {
      args.push('-vf', `fps=${Math.min(20, effectiveFps)},scale=480:-1:flags=lanczos`);
    }

    args.push('-y', outputName);
    await ffmpeg.exec(args);
  } finally {
    ffmpeg.off('progress', progressHandler);
  }

  const rawData = await ffmpeg.readFile(outputName);
  const mime =
    format === 'MP4' ? 'video/mp4' : format === 'WEBM' ? 'video/webm' : 'image/gif';

  const byteArray = rawData instanceof Uint8Array ? rawData : new Uint8Array();
  const safeCopy = new Uint8Array(byteArray.length);
  safeCopy.set(byteArray);
  const blob = new Blob([safeCopy.buffer], { type: mime });
  const url = URL.createObjectURL(blob);

  for (const f of [...writtenFiles, outputName]) {
    try {
      await ffmpeg.deleteFile(f);
    } catch {
      // Ignore cleanup errors
    }
  }

  onProgress({ phase: 'done', percent: 100, message: 'Export Complete!' });
  const safeTitle = (project.title || 'cherry_edit').toLowerCase().replace(/[^a-z0-9]+/g, '_');

  return {
    blob,
    url,
    sizeBytes: blob.size,
    format,
    filename: `${safeTitle}_${resolution}.${ext}`,
    renderMs: Math.round(performance.now() - t0),
  };
}
