/**
 * AnimaCode Studio V2 — Expressive Human-Like Vietnamese TTS API (Gemini 2.5 Flash TTS)
 * Converts raw 24kHz L16 PCM -> standard WAV + exact durationSec + 30Hz RMS lip-sync envelope!
 * Works identically on Vercel Serverless Functions (0đ) and local Vite preview middleware.
 */

const TTS_MODELS = [
  'gemini-2.5-flash-preview-tts',
  'gemini-3.1-flash-tts-preview',
  'gemini-3.8-flash-lite-tts',
];

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function pcm16ToWavAndEnvelope(pcmBuffer, sampleRate = 24000) {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);
  const dataSize = pcmBuffer.length;

  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);

  const wavBuffer = Buffer.concat([header, pcmBuffer]);
  const totalSamples = Math.floor(dataSize / 2);
  const durationSec = Number((totalSamples / sampleRate).toFixed(3));

  const samplesPerBin = Math.max(1, Math.floor(sampleRate / 30));
  const rawBins = [];
  for (let offset = 0; offset + samplesPerBin <= totalSamples; offset += samplesPerBin) {
    let sumSq = 0;
    for (let i = 0; i < samplesPerBin; i++) {
      const s = pcmBuffer.readInt16LE((offset + i) * 2) / 32768;
      sumSq += s * s;
    }
    rawBins.push(Math.sqrt(sumSq / samplesPerBin));
  }
  const sorted = [...rawBins].sort((a, b) => a - b);
  const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] || 0.1;
  const peak = Math.max(0.03, p95);
  const envelope = rawBins.map((v) => Number(Math.min(1, v / peak).toFixed(3)));

  return { wavBuffer, durationSec, envelope };
}

export async function runExpressiveTts(body, apiKey) {
  if (!apiKey) {
    return {
      status: 400,
      payload: {
        error:
          'Chưa có Gemini API Key để đọc giọng diễn xuất tự nhiên. Lấy khóa miễn phí 0đ tại aistudio.google.com/apikey.',
      },
    };
  }

  const text = String(body?.text || '').trim();
  if (!text) return { status: 400, payload: { error: 'Thiếu nội dung lời thoại cần đọc.' } };

  const voiceName = String(body?.voiceName || 'Charon');
  const direction = String(
    body?.direction ||
      'Đọc bằng giọng kể chuyện tiếng Việt tự nhiên, ấm áp, có hơi thở và ngắt nghỉ như diễn viên lồng tiếng thật, tuyệt đối không đọc đều đều máy móc.'
  );

  const prompt = `${direction}\nChỉ đọc đúng lời thoại tiếng Việt sau (không thêm lời mở đầu hay giải thích):\n"${text}"`;

  let lastErr = 'Không gọi được Gemini TTS';
  for (const model of TTS_MODELS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const resp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-GOOG-API-Key': apiKey,
            },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: {
                responseModalities: ['AUDIO'],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName },
                  },
                },
              },
            }),
          }
        );

        if (!resp.ok) {
          const txt = await resp.text();
          lastErr = `${model} (${resp.status}): ${txt.slice(0, 180)}`;
          if (resp.status === 429 || resp.status === 503) {
            await sleep(900 * (attempt + 1));
            continue;
          }
          break; // Try next TTS model on 403/404/400
        }

        const data = await resp.json();
        const inline = data?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
        if (!inline?.data) {
          lastErr = 'Gemini TTS không trả dữ liệu âm thanh.';
          break;
        }

        const rateMatch = String(inline.mimeType || '').match(/rate=(\d+)/);
        const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
        const pcmBuf = Buffer.from(inline.data, 'base64');
        const { wavBuffer, durationSec, envelope } = pcm16ToWavAndEnvelope(pcmBuf, sampleRate);

        return {
          status: 200,
          payload: {
            ok: true,
            model,
            voiceName,
            mimeType: 'audio/wav',
            durationSec,
            envelope,
            audioBase64: wavBuffer.toString('base64'),
          },
        };
      } catch (err) {
        lastErr = err instanceof Error ? err.message : String(err);
        await sleep(500);
      }
    }
  }

  return { status: 502, payload: { error: `Lỗi tạo giọng đọc diễn xuất: ${lastErr}` } };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-gemini-key');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const headerKey = typeof req.headers['x-gemini-key'] === 'string' ? req.headers['x-gemini-key'].trim() : '';
  const apiKey = headerKey || process.env.GEMINI_API_KEY || '';
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};

  const { status, payload } = await runExpressiveTts(body, apiKey);
  return res.status(status).json(payload);
}
