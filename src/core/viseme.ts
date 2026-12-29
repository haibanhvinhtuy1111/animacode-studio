import type { VisemeId } from './types';

/**
 * Vietnamese Phoneme -> Viseme mapper.
 * Maps spoken Vietnamese syllables to mouth shapes (aa, oo, ee, uu, mm, closed)
 * so 3D anime characters lip-sync accurately to every spoken word!
 */
export function vietnameseWordToViseme(word: string, phaseInWord: number): VisemeId {
  const clean = word
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zđ]/g, '');

  if (!clean) return 'closed';

  // Bilabial consonants at word onset briefly close lips
  if (phaseInWord < 0.18 && /^[mbp]/.test(clean)) {
    return 'mm';
  }
  if (phaseInWord > 0.88) {
    return /[mp]$/.test(clean) ? 'mm' : 'closed';
  }

  // Primary vowel nucleus shapes
  if (/[ouôơ]/.test(clean)) {
    if (clean.includes('u') && !clean.includes('o')) return 'uu';
    return 'oo';
  }
  if (/[ieêy]/.test(clean)) {
    return 'ee';
  }
  if (/[aăâ]/.test(clean)) {
    return 'aa';
  }
  return 'aa';
}

export function sampleLipSync(
  text: string,
  progressInBeat: number,
  envelopeValue?: number
): { viseme: VisemeId; openness: number } {
  // If audio envelope is explicitly silent (from Python Voice-First pipeline), keep mouth closed
  if (typeof envelopeValue === 'number' && envelopeValue < 0.06) {
    return { viseme: 'closed', openness: 0 };
  }

  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0 || progressInBeat < 0 || progressInBeat > 1) {
    return { viseme: 'closed', openness: 0 };
  }

  const fIdx = progressInBeat * words.length;
  const wordIdx = Math.min(words.length - 1, Math.floor(fIdx));
  const phase = fIdx - wordIdx;
  const viseme = vietnameseWordToViseme(words[wordIdx], phase);

  // Smooth syllable bell curve multiplied by real envelope when available
  const syllableWave = Math.sin(Math.min(1, Math.max(0, phase)) * Math.PI);
  const envBoost = typeof envelopeValue === 'number' ? Math.min(1, envelopeValue * 1.45) : 0.9;
  const openness = viseme === 'closed' || viseme === 'mm' ? 0.05 : syllableWave * envBoost;

  return { viseme, openness };
}
