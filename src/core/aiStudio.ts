import type { CharacterSpec, CinemaProject, WeatherEffectId } from './types';

export interface AiFilmGenerationResult {
  title: string;
  weather: WeatherEffectId;
  mood: CinemaProject['mood'];
  script: string;
  customCharacters: CharacterSpec[];
  customSceneCode: string;
  voiceDirections: string[];
  modelUsed?: string;
}

export interface GeneratedBeatVoice {
  beatId: string;
  blobUrl: string;
  audioBuffer: AudioBuffer | null;
  durationSec: number;
  envelope: number[];
}

function base64ToUint8Array(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function buildHeaders(geminiKey: string): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  if (geminiKey.trim()) h['x-gemini-key'] = geminiKey.trim();
  return h;
}

/**
 * Checks whether the server/Vercel proxy already has a configured GEMINI_API_KEY.
 */
export async function checkServerAiStatus(): Promise<{ hasServerKey: boolean }> {
  try {
    const res = await fetch('/api/status');
    if (res.ok) return (await res.json()) as { hasServerKey: boolean };
  } catch {
    // Pure static deployment without serverless status endpoint
  }
  return { hasServerKey: false };
}

/**
 * Autonomous AI Director: turns 1 single user idea into a full Vietnamese script,
 * bespoke Three.js procedural character code (`customCharacters`), bespoke 3D scene props
 * (`customSceneCode`), weather atmosphere, and natural Vietnamese voice acting cues!
 */
export async function generateFullFilmWithAi(params: {
  idea: string;
  aspect: '9:16' | '16:9';
  durationSec: number;
  geminiKey: string;
}): Promise<AiFilmGenerationResult> {
  const res = await fetch('/api/ai-director', {
    method: 'POST',
    headers: buildHeaders(params.geminiKey),
    body: JSON.stringify({
      mode: 'full-film',
      idea: params.idea,
      aspect: params.aspect,
      durationSec: params.durationSec,
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.ok || !json.data) {
    throw new Error(json.error || `AI Đạo diễn báo lỗi (${res.status}).`);
  }
  const d = json.data;
  return {
    title: String(d.title || 'Phim Anime 3D AI'),
    weather: (d.weather || 'auto') as WeatherEffectId,
    mood: d.mood || 'co-tich',
    script: String(d.script || ''),
    customCharacters: Array.isArray(d.customCharacters)
      ? d.customCharacters.map((c: CharacterSpec) => ({ ...c, isAiGenerated: true }))
      : [],
    customSceneCode: String(d.customSceneCode || ''),
    voiceDirections: Array.isArray(d.voiceDirections) ? d.voiceDirections : [],
    modelUsed: json.model,
  };
}

/**
 * Autonomous AI 3D Character Coder: writes custom Three.js procedural character code
 * for any single character description!
 */
export async function generateCharacterCodeWithAi(params: {
  characterName: string;
  description: string;
  geminiKey: string;
}): Promise<CharacterSpec> {
  const res = await fetch('/api/ai-director', {
    method: 'POST',
    headers: buildHeaders(params.geminiKey),
    body: JSON.stringify({
      mode: 'character-code',
      characterName: params.characterName,
      description: params.description,
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.ok || !json.data) {
    throw new Error(json.error || `AI chưa code được nhân vật (${res.status}).`);
  }
  return { ...json.data, isAiGenerated: true } as CharacterSpec;
}

/**
 * Generates real expressive human-like Vietnamese WAV voice acting for all beats in a project
 * using Gemini 2.5 Flash TTS, measures exact real audio durations, and computes a unified 30Hz
 * amplitude envelope for true audio-driven Viseme lip-sync!
 */
export async function synthesizeProjectExpressiveVoices(
  project: CinemaProject,
  geminiKey: string,
  onProgress?: (done: number, total: number, label: string) => void
): Promise<{
  voices: Record<string, GeneratedBeatVoice>;
  beatDurations: number[];
  audioEnvelope: number[];
  failedCount: number;
  lastError?: string;
}> {
  const voices: Record<string, GeneratedBeatVoice> = {};
  const beatDurations: number[] = [];
  const fullEnvelope: number[] = [];
  let failedCount = 0;
  let lastError: string | undefined;

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const decodeCtx = AudioCtx ? new AudioCtx() : null;

  const total = project.beats.length;
  for (let i = 0; i < total; i++) {
    const beat = project.beats[i];
    onProgress?.(i, total, `Đang thu giọng thật câu ${i + 1}/${total} (${beat.speakerName})...`);
    if (i > 0) await new Promise((r) => setTimeout(r, 380));

    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: buildHeaders(geminiKey),
        body: JSON.stringify({
          text: beat.text,
          voiceName: beat.voiceGemini || (beat.isNarrator ? 'Charon' : 'Puck'),
          direction: beat.voiceDirection,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok || !json.audioBase64) {
        throw new Error(json.error || `Lỗi thu giọng câu ${i + 1} (${res.status}).`);
      }

      const wavBytes = base64ToUint8Array(json.audioBase64);
      const wavBlob = new Blob([wavBytes.buffer as ArrayBuffer], { type: 'audio/wav' });
      const blobUrl = URL.createObjectURL(wavBlob);

      let audioBuffer: AudioBuffer | null = null;
      if (decodeCtx) {
        try {
          audioBuffer = await decodeCtx.decodeAudioData(wavBytes.buffer.slice(0) as ArrayBuffer);
        } catch {
          audioBuffer = null;
        }
      }

      const pauseSec = 0.22;
      const realDur = Number(((json.durationSec || beat.durationSec) + pauseSec).toFixed(2));
      const env: number[] = Array.isArray(json.envelope) ? json.envelope : [];
      const pauseBins = Math.round(pauseSec * 30);

      voices[beat.id] = {
        beatId: beat.id,
        blobUrl,
        audioBuffer,
        durationSec: realDur,
        envelope: env,
      };
      beatDurations.push(realDur);
      fullEnvelope.push(...env, ...new Array(pauseBins).fill(0));
    } catch (err) {
      failedCount++;
      lastError = err instanceof Error ? err.message : String(err);
      beatDurations.push(beat.durationSec);
      fullEnvelope.push(...new Array(Math.round(beat.durationSec * 30)).fill(0));
    }
  }

  onProgress?.(total, total, 'Hoàn tất phiên thu giọng!');
  if (decodeCtx) decodeCtx.close().catch(() => undefined);

  if (Object.keys(voices).length === 0 && lastError) {
    throw new Error(lastError);
  }

  return { voices, beatDurations, audioEnvelope: fullEnvelope, failedCount, lastError };
}
