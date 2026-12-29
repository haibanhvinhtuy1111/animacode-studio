import type { CinemaProject, DialogueBeat, StoryMoodId } from './types';
import type { GeneratedBeatVoice } from './aiStudio';
import { UnifiedCinemaRenderer } from '../engines/UnifiedRenderer';

export function renderStoryBgm(
  ctx: BaseAudioContext,
  mood: StoryMoodId,
  durationSec: number
): AudioBuffer | null {
  if (mood === 'none' || durationSec <= 0) return null;
  const sr = ctx.sampleRate;
  const len = Math.ceil(sr * durationSec);
  const buf = ctx.createBuffer(2, len, sr);
  const L = buf.getChannelData(0);
  const R = buf.getChannelData(1);

  const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
  const pat =
    mood === 'co-tich'
      ? [0, 2, 3, 5, 4, 3, 2, 1, 0, 3, 4, 5, 6, 5, 3, 2]
      : mood === 'kich-tinh'
        ? [0, 0, 3, 2, 0, 0, 4, 3, 1, 1, 3, 2, 0, 2, 1, 0]
        : mood === 'vui-tuoi'
          ? [0, 2, 4, 5, 4, 2, 3, 5, 6, 5, 4, 2, 3, 2, 1, 0]
          : [0, 4, 3, 2, 0, 2, 4, 3, 1, 3, 5, 4, 2, 3, 1, 0];
  const stepSec = mood === 'vui-tuoi' ? 0.34 : mood === 'kich-tinh' ? 0.4 : 0.58;

  // Soft filtered brown-noise room/breeze ambience underneath for organic warmth
  let brown = 0;
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const step = Math.floor(t / stepSec);
    const local = t % stepSec;
    const freq = scale[pat[step % pat.length]];
    const env = Math.min(1, local / 0.024) * Math.exp(-local * 3.1);
    const pluck =
      (Math.sin(2 * Math.PI * freq * t) * 0.62 + Math.sin(4 * Math.PI * freq * t) * 0.16) *
      env *
      0.19;
    const bassFreq = Math.floor(step / 4) % 2 === 0 ? 130.81 : 146.83;
    const pad = Math.sin(2 * Math.PI * bassFreq * t) * 0.1;

    const rnd = Math.sin(i * 12.9898) * 43758.5453;
    const white = (rnd - Math.floor(rnd)) * 2 - 1;
    brown = (brown + 0.02 * white) / 1.02;
    const breeze = brown * (0.045 + Math.sin(t * 0.35) * 0.015);

    const fade = Math.min(1, t / 0.45) * Math.min(1, Math.max(0, (durationSec - t) / 0.65));
    const v = Math.max(-0.9, Math.min(0.9, (pluck + pad + breeze) * fade * 0.72));
    L[i] = v;
    R[i] = v * 0.96;
  }
  return buf;
}

export function renderBeatSfx(
  ctx: BaseAudioContext,
  sfx: NonNullable<DialogueBeat['sfx']>
): AudioBuffer | null {
  if (sfx === 'none') return null;
  const sr = ctx.sampleRate;
  const dur = sfx === 'magic' ? 1.6 : sfx === 'splash' ? 1.3 : 1.0;
  const len = Math.ceil(sr * dur);
  const buf = ctx.createBuffer(2, len, sr);
  const L = buf.getChannelData(0);
  const R = buf.getChannelData(1);

  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const rand = Math.sin(i * 12.9898) * 43758.5453;
    const white = (rand - Math.floor(rand)) * 2 - 1;
    let s = 0;

    if (sfx === 'magic') {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((f, idx) => {
        if (t >= idx * 0.12) {
          const dt = t - idx * 0.12;
          s += Math.sin(2 * Math.PI * f * dt) * Math.exp(-dt * 4) * 0.22;
        }
      });
    } else if (sfx === 'splash') {
      s =
        white * Math.exp(-t * 3.2) * 0.45 +
        Math.sin(2 * Math.PI * (260 + t * 480) * t) * Math.exp(-t * 6) * 0.3;
    } else if (sfx === 'impact') {
      const f = 140 * Math.exp(-t * 11) + 36;
      s = Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 5.2) * 0.8 + white * Math.exp(-t * 10) * 0.35;
    } else if (sfx === 'shock') {
      const p = t / dur;
      s = Math.sin(2 * Math.PI * (90 + p * 280) * t) * Math.pow(p, 1.3) * Math.exp(-Math.max(0, p - 0.78) * 14) * 0.45;
    } else {
      s = white * Math.sin((t / dur) * Math.PI) * 0.25;
    }

    const cl = Math.max(-0.92, Math.min(0.92, s));
    L[i] = cl;
    R[i] = cl;
  }
  return buf;
}

/**
 * Browser-side quick video export with real Expressive Gemini TTS voices + auto-ducked BGM + SFX!
 * Works directly on phones and desktops without waiting for Cloud render.
 */
export async function exportQuickBrowserVideo(
  project: CinemaProject,
  onProgress: (pct: number, stage: string) => void,
  voicesByBeatId?: Record<string, GeneratedBeatVoice>,
  signal?: AbortSignal
): Promise<{ blob: Blob; ext: 'mp4' | 'webm' }> {
  const width = project.aspect === '9:16' ? 540 : 960;
  const height = project.aspect === '9:16' ? 960 : 540;
  const renderer = new UnifiedCinemaRenderer(width, height);
  const canvas = renderer.renderFrame(project, 0);

  const audioCtx = new AudioContext();
  if (audioCtx.state === 'suspended') await audioCtx.resume();
  const dest = audioCtx.createMediaStreamDestination();
  const nodes: AudioBufferSourceNode[] = [];
  const baseT = audioCtx.currentTime + 0.06;
  const hasRealVoices = Boolean(voicesByBeatId && Object.keys(voicesByBeatId).length > 0);

  const bgm = renderStoryBgm(audioCtx, project.mood, project.totalDurationSec + 0.4);
  if (bgm) {
    const src = audioCtx.createBufferSource();
    const g = audioCtx.createGain();
    g.gain.value = hasRealVoices ? 0.14 : 0.25;
    src.buffer = bgm;
    src.connect(g).connect(dest);
    src.start(baseT);
    nodes.push(src);
  }

  for (const b of project.beats) {
    // Schedule real Gemini expressive WAV voice if generated!
    const v = voicesByBeatId?.[b.id];
    if (v?.audioBuffer) {
      const vSrc = audioCtx.createBufferSource();
      const vGain = audioCtx.createGain();
      vGain.gain.value = 1.0;
      vSrc.buffer = v.audioBuffer;
      vSrc.connect(vGain).connect(dest);
      vSrc.start(baseT + b.startSec);
      nodes.push(vSrc);
    }

    if (b.sfx && b.sfx !== 'none') {
      const sb = renderBeatSfx(audioCtx, b.sfx);
      if (sb) {
        const src = audioCtx.createBufferSource();
        const sg = audioCtx.createGain();
        sg.gain.value = 0.6;
        src.buffer = sb;
        src.connect(sg).connect(dest);
        src.start(baseT + b.startSec);
        nodes.push(src);
      }
    }
  }

  const stream = new MediaStream([
    ...canvas.captureStream(project.fps).getVideoTracks(),
    ...dest.stream.getAudioTracks(),
  ]);

  const mimeCandidates: Array<{ mime: string; ext: 'mp4' | 'webm' }> = [
    { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
    { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mime: 'video/webm', ext: 'webm' },
  ];
  const picked =
    mimeCandidates.find((c) => MediaRecorder.isTypeSupported(c.mime)) || mimeCandidates[2];

  const recorder = new MediaRecorder(stream, {
    mimeType: picked.mime,
    videoBitsPerSecond: 4_800_000,
  });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };
  const done = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: picked.mime }));
  });

  recorder.start(250);
  const startWall = performance.now();

  await new Promise<void>((resolve, reject) => {
    const step = () => {
      if (signal?.aborted) {
        reject(new Error('Đã hủy xuất video'));
        return;
      }
      const t = Math.min(project.totalDurationSec, (performance.now() - startWall) / 1000);
      renderer.renderFrame(project, t);
      onProgress(
        Math.min(97, Math.round((t / project.totalDurationSec) * 95)),
        `Đang xuất phim mượt (${t.toFixed(1)}s / ${project.totalDurationSec.toFixed(1)}s)...`
      );
      if (t >= project.totalDurationSec) {
        resolve();
        return;
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }).finally(() => {
    nodes.forEach((n) => {
      try {
        n.stop();
      } catch {
        // ignore
      }
    });
    if (recorder.state !== 'inactive') recorder.stop();
    stream.getTracks().forEach((tr) => tr.stop());
    renderer.dispose();
    audioCtx.close().catch(() => undefined);
  });

  onProgress(100, 'Đã xuất xong video có giọng diễn xuất thật!');
  return { blob: await done, ext: picked.ext };
}
