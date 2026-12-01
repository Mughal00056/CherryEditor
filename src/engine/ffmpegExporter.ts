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

  await ffmpeg.load({
    coreURL,
    wasmURL,
  });

  ffmpegLoaded = true;
  return ffmpeg;
}

function canvasToJpegBytes(canvas: HTMLCanvasElement, quality = 0.92): Promise<Uint8Array> {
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

export async function exportProjectWithFFmpeg(
  project: VideoProject,
  resolution: ExportResolution,
  fps: ExportFps,
  format: ExportFormat,
  onProgress: (p: ExportProgress) => void,
  signal?: { cancelled: boolean }
): Promise<ExportResult> {
  const duration = getProjectDuration(project);
  // Keep canvas dimensions crisp & practical for browser WASM memory
  const scaleFactor =
    resolution === '4K' ? 0.65 : resolution === '2K' ? 0.75 : resolution === '1080P' ? 0.85 : 1;
  const { width, height } = getDimensionsForProject(project.aspectRatio, resolution, scaleFactor);

  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = width;
  exportCanvas.height = height;

  const compositor = new WebGLCompositor(exportCanvas);
  onProgress({ phase: 'loading', percent: 4, message: 'Preparing media & WebGL shaders...' });
  await compositor.preloadProjectMedia(project);

  const ffmpeg = await getFFmpegInstance((msg) =>
    onProgress({ phase: 'loading', percent: 8, message: msg })
  );

  const totalFrames = Math.max(1, Math.ceil(duration * fps));
  const writtenFiles: string[] = [];

  for (let i = 0; i < totalFrames; i++) {
    if (signal?.cancelled) {
      throw new Error('Export cancelled');
    }
    const t = i / fps;
    await compositor.seekVideosForExport(project, t);
    compositor.renderFrame(project, t, width, height);

    const frameName = `frame_${String(i + 1).padStart(5, '0')}.jpg`;
    const bytes = await canvasToJpegBytes(exportCanvas, 0.92);
    await ffmpeg.writeFile(frameName, bytes);
    writtenFiles.push(frameName);

    const pct = 10 + Math.round(((i + 1) / totalFrames) * 55);
    onProgress({
      phase: 'rendering',
      percent: pct,
      message: `Rendering WebGL frame ${i + 1} / ${totalFrames}`,
    });
  }

  // Mix project audio tracks into WAV if present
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
    const args: string[] = ['-framerate', String(fps), '-i', 'frame_%05d.jpg'];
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
        '-crf',
        '22'
      );
      if (hasAudio) {
        args.push('-c:a', 'aac', '-b:a', '128k', '-shortest');
      }
      args.push('-movflags', '+faststart');
    } else if (format === 'WEBM') {
      args.push('-c:v', 'libvpx', '-b:v', '2M', '-deadline', 'realtime');
      if (hasAudio) {
        args.push('-c:a', 'libvorbis', '-shortest');
      }
    } else {
      args.push('-vf', `fps=${Math.min(20, fps)},scale=480:-1:flags=lanczos`);
    }

    args.push('-y', outputName);
    await ffmpeg.exec(args);
  } finally {
    ffmpeg.off('progress', progressHandler);
  }

  const rawData = await ffmpeg.readFile(outputName);
  const mime =
    format === 'MP4'
      ? 'video/mp4'
      : format === 'WEBM'
      ? 'video/webm'
      : 'image/gif';

  const byteArray = rawData instanceof Uint8Array ? rawData : new Uint8Array();
  const safeCopy = new Uint8Array(byteArray.length);
  safeCopy.set(byteArray);
  const blob = new Blob([safeCopy.buffer], { type: mime });
  const url = URL.createObjectURL(blob);

  // Clean up MEMFS
  for (const f of [...writtenFiles, outputName]) {
    try {
      await ffmpeg.deleteFile(f);
    } catch {
      // Ignore cleanup errors
    }
  }

  onProgress({ phase: 'done', percent: 100, message: 'Export Complete!' });

  const safeTitle = (project.title || 'cherry_edit')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_');

  return {
    blob,
    url,
    sizeBytes: blob.size,
    format,
    filename: `${safeTitle}_${resolution}.${ext}`,
  };
}
