import * as THREE from 'three';
import type { EmotionId, VisemeId } from '../../core/types';

export interface FacePaintState {
  emotion: EmotionId;
  viseme: VisemeId;
  openness: number;
  isBlinking: boolean;
  t: number;
}

/**
 * High-resolution 512x512 dynamic Canvas anime face painter mapped cleanly onto the 3D head.
 * Draws glossy multi-specular anime eyes, expressive eyebrows, soft cheek blush, animated tears,
 * and accurate Vietnamese viseme mouths!
 */
export class AnimeFaceTexture {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly texture: THREE.CanvasTexture;
  private eyeColor: string;
  private lastSig = '';

  constructor(_skinColor: string, eyeColor = '#2b1b17') {
    this.eyeColor = eyeColor;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 512;
    this.canvas.height = 512;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.paint({ emotion: 'neutral', viseme: 'closed', openness: 0, isBlinking: false, t: 0 });
  }

  paint(state: FacePaintState) {
    const qOpen = Math.round(state.openness * 10);
    const tearFrame = state.emotion === 'cry' ? Math.floor(state.t * 10) % 10 : 0;
    const sig = `${state.emotion}|${state.viseme}|${qOpen}|${state.isBlinking ? 1 : 0}|${tearFrame}`;
    if (sig === this.lastSig) return;
    this.lastSig = sig;

    const ctx = this.ctx;
    const w = 512;
    const h = 512;
    ctx.clearRect(0, 0, w, h);

    // Transparent background except soft facial features (lets 3D toon lighting shade skin smoothly!)
    const { emotion, viseme, openness, isBlinking, t } = state;

    // 1) Soft warm airbrushed anime cheek blush
    [-1, 1].forEach((side) => {
      const bx = w / 2 + side * 102;
      const by = 294;
      const rg = ctx.createRadialGradient(bx, by, 6, bx, by, 54);
      const intensity = emotion === 'happy' || emotion === 'cry' ? 0.34 : 0.22;
      rg.addColorStop(0, `rgba(242, 114, 118, ${intensity})`);
      rg.addColorStop(1, 'rgba(242, 114, 118, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(bx, by, 54, 0, Math.PI * 2);
      ctx.fill();
    });

    // 2) Expressive Anime Eyes
    const eyeY = 236;
    const eyeOffsetX = 76;

    [-1, 1].forEach((side) => {
      const ex = w / 2 + side * eyeOffsetX;

      if (isBlinking || emotion === 'serene' || emotion === 'happy') {
        // Warm happy / serene curved anime crescent eyes (like Ông Bụt & Nam smiling in phim_anime.jpg!)
        ctx.strokeStyle = '#25171c';
        ctx.lineWidth = 13;
        ctx.lineCap = 'round';
        ctx.beginPath();
        if (emotion === 'serene') {
          ctx.arc(ex, eyeY + 8, 30, Math.PI * 0.12, Math.PI * 0.88);
        } else {
          ctx.arc(ex, eyeY + 14, 30, Math.PI * 1.15, Math.PI * 1.85);
        }
        ctx.stroke();
      } else {
        // Open anime eyes with crisp white sclera, warm brown iris gradient & dual white highlights!
        const rx = emotion === 'shock' ? 35 : 31;
        const ry = emotion === 'shock' ? 40 : emotion === 'sad' || emotion === 'cry' ? 34 : 36;

        // Sclera
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(ex, eyeY, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();

        // Clip inside eye for iris & pupil
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(ex, eyeY, rx, ry, 0, 0, Math.PI * 2);
        ctx.clip();

        const irisR = emotion === 'shock' ? 16 : 23;
        const irisG = ctx.createLinearGradient(ex, eyeY - irisR, ex, eyeY + irisR);
        irisG.addColorStop(0, this.eyeColor);
        irisG.addColorStop(0.65, '#4a2b1d');
        irisG.addColorStop(1, '#7a4b32');
        ctx.fillStyle = irisG;
        ctx.beginPath();
        ctx.ellipse(ex - side * 2, eyeY + 2, irisR, irisR * 1.12, 0, 0, Math.PI * 2);
        ctx.fill();

        // Dark pupil center
        ctx.fillStyle = '#180f12';
        ctx.beginPath();
        ctx.arc(ex - side * 2, eyeY + 2, irisR * 0.48, 0, Math.PI * 2);
        ctx.fill();

        // Dual anime glossy specular highlights!
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex - 9, eyeY - 11, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ex + 9, eyeY + 10, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Thick anime upper eyelash curve
        ctx.strokeStyle = '#221418';
        ctx.lineWidth = 11;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.ellipse(ex, eyeY - 2, rx + 2, ry, 0, Math.PI * 1.08, Math.PI * 1.92);
        ctx.stroke();

        // Subtle lower eyelid line
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(34, 20, 24, 0.55)';
        ctx.beginPath();
        ctx.ellipse(ex, eyeY + 2, rx * 0.78, ry * 0.9, 0, Math.PI * 0.2, Math.PI * 0.8);
        ctx.stroke();
      }

      // Animated glistening tears for crying (like Khoai in CHÀNG TIỀU PHU!)
      if (emotion === 'cry') {
        const dropOffset = ((t * 48) % 68);
        ctx.fillStyle = 'rgba(186, 234, 255, 0.88)';
        ctx.strokeStyle = 'rgba(110, 185, 235, 0.9)';
        ctx.lineWidth = 3;
        // Tear pooling at lower eyelid
        ctx.beginPath();
        ctx.ellipse(ex, eyeY + 30, 22, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        // Streaming teardrop down cheek
        ctx.beginPath();
        ctx.moveTo(ex + side * 8, eyeY + 32);
        ctx.quadraticCurveTo(ex + side * 14, eyeY + 75 + dropOffset * 0.4, ex + side * 10, eyeY + 106 + dropOffset * 0.35);
        ctx.quadraticCurveTo(ex + side * 2, eyeY + 95 + dropOffset * 0.3, ex + side * 4, eyeY + 34);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    });

    // 3) Eyebrows (thick soft anime strokes conveying strong emotion)
    const browY = 176;
    ctx.strokeStyle = '#2b1c18';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    [-1, 1].forEach((side) => {
      const bx = w / 2 + side * eyeOffsetX;
      ctx.beginPath();
      if (emotion === 'angry' || emotion === 'smug') {
        ctx.moveTo(bx - side * 34, browY + 14);
        ctx.quadraticCurveTo(bx, browY - 4, bx + side * 32, browY - 12);
      } else if (emotion === 'sad' || emotion === 'cry' || emotion === 'worried') {
        ctx.moveTo(bx - side * 32, browY - 12);
        ctx.quadraticCurveTo(bx, browY - 2, bx + side * 34, browY + 14);
      } else if (emotion === 'shock' || emotion === 'surprised') {
        ctx.moveTo(bx - side * 30, browY - 18);
        ctx.quadraticCurveTo(bx, browY - 32, bx + side * 30, browY - 14);
      } else {
        ctx.moveTo(bx - side * 30, browY - 2);
        ctx.quadraticCurveTo(bx, browY - 14, bx + side * 32, browY - 2);
      }
      ctx.stroke();
    });

    // 4) Subtle anime nose shadow
    ctx.strokeStyle = 'rgba(130, 74, 52, 0.55)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 4, 276);
    ctx.quadraticCurveTo(w / 2 + 6, 287, w / 2 - 2, 294);
    ctx.stroke();

    // 5) Mouth driven by Vietnamese Visemes + Emotion
    const mouthY = 342;
    ctx.strokeStyle = '#25171c';
    ctx.lineWidth = 8.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const speakingOpen = openness > 0.14 && viseme !== 'closed' && viseme !== 'mm';

    if (speakingOpen) {
      let mw = 36;
      let mh = 22 + openness * 24;
      if (viseme === 'oo') {
        mw = 24;
        mh = 28 + openness * 18;
      } else if (viseme === 'uu') {
        mw = 18;
        mh = 20 + openness * 12;
      } else if (viseme === 'ee') {
        mw = 44;
        mh = 14 + openness * 14;
      }

      // Open anime mouth cavity + pink tongue + top white teeth strip!
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(w / 2, mouthY + 4, mw, mh, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#8b2934';
      ctx.fill();
      ctx.clip();

      // Tongue highlight
      ctx.fillStyle = '#e56b77';
      ctx.beginPath();
      ctx.ellipse(w / 2, mouthY + mh * 0.72, mw * 0.78, mh * 0.58, 0, 0, Math.PI * 2);
      ctx.fill();

      // Crisp upper teeth
      if (viseme === 'aa' || viseme === 'ee') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(w / 2 - mw, mouthY - mh, mw * 2, mh * 0.42);
      }
      ctx.restore();

      ctx.beginPath();
      ctx.ellipse(w / 2, mouthY + 4, mw, mh, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (emotion === 'happy') {
      // Big radiant anime D-smile (like Nam in BA NĂM Ở ĐÀI!)
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(w / 2 - 42, mouthY - 6);
      ctx.quadraticCurveTo(w / 2, mouthY - 2, w / 2 + 42, mouthY - 6);
      ctx.quadraticCurveTo(w / 2 + 34, mouthY + 34, w / 2, mouthY + 34);
      ctx.quadraticCurveTo(w / 2 - 34, mouthY + 34, w / 2 - 42, mouthY - 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (emotion === 'serene') {
      ctx.beginPath();
      ctx.arc(w / 2, mouthY - 12, 32, Math.PI * 0.2, Math.PI * 0.8);
      ctx.stroke();
    } else if (emotion === 'sad' || emotion === 'cry' || emotion === 'worried' || emotion === 'angry') {
      ctx.beginPath();
      ctx.arc(w / 2, mouthY + 26, 28, Math.PI * 1.18, Math.PI * 1.82);
      ctx.stroke();
    } else if (emotion === 'shock' || emotion === 'surprised') {
      ctx.fillStyle = '#8b2934';
      ctx.beginPath();
      ctx.ellipse(w / 2, mouthY + 4, 20, 25, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (emotion === 'smug') {
      ctx.beginPath();
      ctx.moveTo(w / 2 - 26, mouthY + 6);
      ctx.quadraticCurveTo(w / 2 + 6, mouthY + 12, w / 2 + 34, mouthY - 12);
      ctx.stroke();
    } else {
      // Gentle natural anime resting smile
      ctx.beginPath();
      ctx.moveTo(w / 2 - 24, mouthY + 2);
      ctx.quadraticCurveTo(w / 2, mouthY + 14, w / 2 + 24, mouthY + 2);
      ctx.stroke();
    }

    this.texture.needsUpdate = true;
  }

  dispose() {
    this.texture.dispose();
  }
}
