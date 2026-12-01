import { AudioClip } from '../types/editor';

export function formatTimecode(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatPreciseTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const cs = Math.floor((safe % 1) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function encodeWavFromAudioBuffer(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const length = buffer.length;
  const bytesPerSample = 2;
  const dataSize = length * numChannels * bytesPerSample;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
  view.setUint16(32, numChannels * bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  for (let i = 0; i < length; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

export async function extractWaveformFromSrc(
  src: string,
  buckets = 64
): Promise<{ waveform: number[]; duration: number; beatMarkers: number[] }> {
  try {
    const res = await fetch(src);
    const buf = await res.arrayBuffer();
    const ctx = new AudioContext();
    const decoded = await ctx.decodeAudioData(buf);
    const data = decoded.getChannelData(0);
    const step = Math.max(1, Math.floor(data.length / buckets));
    const waveform: number[] = [];
    const beatMarkers: number[] = [];

    for (let i = 0; i < buckets; i++) {
      let peak = 0;
      const start = i * step;
      for (let j = 0; j < step && start + j < data.length; j++) {
        const val = Math.abs(data[start + j]);
        if (val > peak) peak = val;
      }
      waveform.push(Math.min(1, Math.max(0.08, peak)));
      if (peak > 0.65 && i > 0 && (beatMarkers.length === 0 || (i / buckets) * decoded.duration - beatMarkers[beatMarkers.length - 1] > 0.35)) {
        beatMarkers.push(Number(((i / buckets) * decoded.duration).toFixed(2)));
      }
    }
    await ctx.close();
    return { waveform, duration: decoded.duration, beatMarkers };
  } catch {
    const fallback = Array.from({ length: buckets }, (_, idx) =>
      0.25 + 0.6 * Math.abs(Math.sin(idx * 0.45) * Math.cos(idx * 0.17))
    );
    return { waveform: fallback, duration: 15, beatMarkers: [0.5, 1.5, 2.5, 3.5, 4.5, 6.0, 7.5, 9.0] };
  }
}

/**
 * Generates real playable WAV audio loops via OfflineAudioContext for built-in Cherry Editor tracks.
 */
export async function synthesizePresetTrack(
  style: 'crimsonPulse' | 'neonPhonk' | 'lofiDrift',
  durationSeconds = 16
): Promise<{ url: string; waveform: number[]; beatMarkers: number[] }> {
  const sampleRate = 22050;
  const offline = new OfflineAudioContext(1, sampleRate * durationSeconds, sampleRate);
  const bpm = style === 'neonPhonk' ? 132 : style === 'crimsonPulse' ? 120 : 88;
  const beatDur = 60 / bpm;
  const beatMarkers: number[] = [];

  const chords =
    style === 'crimsonPulse'
      ? [220, 261.63, 329.63, 196]
      : style === 'neonPhonk'
      ? [146.83, 174.61, 220, 164.81]
      : [261.63, 329.63, 392, 293.66];

  for (let t = 0; t < durationSeconds; t += beatDur) {
    beatMarkers.push(Number(t.toFixed(2)));

    // Kick drum on every beat
    const kickOsc = offline.createOscillator();
    const kickGain = offline.createGain();
    kickOsc.type = 'sine';
    kickOsc.frequency.setValueAtTime(style === 'neonPhonk' ? 145 : 120, t);
    kickOsc.frequency.exponentialRampToValueAtTime(38, t + 0.14);
    kickGain.gain.setValueAtTime(0.55, t);
    kickGain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    kickOsc.connect(kickGain).connect(offline.destination);
    kickOsc.start(t);
    kickOsc.stop(t + 0.23);

    // Synth chord / bass arp
    const chordIdx = Math.floor(t / (beatDur * 4)) % chords.length;
    const freq = chords[chordIdx];
    const synthOsc = offline.createOscillator();
    const synthGain = offline.createGain();
    synthOsc.type = style === 'lofiDrift' ? 'triangle' : 'sawtooth';
    synthOsc.frequency.setValueAtTime(freq, t);

    const filter = offline.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(style === 'lofiDrift' ? 750 : 1800, t);

    synthGain.gain.setValueAtTime(0.14, t);
    synthGain.gain.exponentialRampToValueAtTime(0.005, t + beatDur * 0.9);
    synthOsc.connect(filter).connect(synthGain).connect(offline.destination);
    synthOsc.start(t);
    synthOsc.stop(t + beatDur * 0.92);
  }

  const rendered = await offline.startRendering();
  const wavBlob = encodeWavFromAudioBuffer(rendered);
  const url = URL.createObjectURL(wavBlob);

  const data = rendered.getChannelData(0);
  const buckets = 64;
  const step = Math.floor(data.length / buckets);
  const waveform: number[] = [];
  for (let i = 0; i < buckets; i++) {
    let peak = 0;
    for (let j = 0; j < step; j++) {
      const v = Math.abs(data[i * step + j] || 0);
      if (v > peak) peak = v;
    }
    waveform.push(Math.min(1, Math.max(0.12, peak)));
  }

  return { url, waveform, beatMarkers };
}

/**
 * Mixes all active AudioClips into a single WAV Blob for FFmpeg.wasm muxing.
 */
export async function mixProjectAudioToWav(
  audioClips: AudioClip[],
  totalDuration: number
): Promise<Blob | null> {
  const active = audioClips.filter((a) => !a.muted && a.volume > 0);
  if (active.length === 0 || totalDuration <= 0) return null;

  const sampleRate = 44100;
  const totalSamples = Math.max(1, Math.ceil(totalDuration * sampleRate));
  const offline = new OfflineAudioContext(2, totalSamples, sampleRate);
  let hasAnySource = false;

  for (const clip of active) {
    try {
      const res = await fetch(clip.src);
      const arr = await res.arrayBuffer();
      const decoded = await offline.decodeAudioData(arr);

      const src = offline.createBufferSource();
      src.buffer = decoded;

      const gain = offline.createGain();
      const baseVol = Math.min(1, Math.max(0, clip.volume / 100));
      gain.gain.setValueAtTime(baseVol, clip.startTime);

      if (clip.fadeIn > 0) {
        gain.gain.setValueAtTime(0.001, clip.startTime);
        gain.gain.linearRampToValueAtTime(baseVol, clip.startTime + clip.fadeIn);
      }
      if (clip.fadeOut > 0 && clip.duration > clip.fadeOut) {
        const fadeStart = clip.startTime + clip.duration - clip.fadeOut;
        gain.gain.setValueAtTime(baseVol, fadeStart);
        gain.gain.linearRampToValueAtTime(0.001, clip.startTime + clip.duration);
      }

      src.connect(gain).connect(offline.destination);
      src.start(clip.startTime, clip.trimStart, clip.duration);
      hasAnySource = true;
    } catch {
      // Skip unreadable audio clip
    }
  }

  if (!hasAnySource) return null;
  const mixed = await offline.startRendering();
  return encodeWavFromAudioBuffer(mixed);
}
