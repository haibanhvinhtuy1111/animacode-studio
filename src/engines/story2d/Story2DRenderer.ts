import type { CinemaProject } from '../../core/types';
import { sampleLipSync } from '../../core/viseme';

/**
 * Pluggable Engine B: 2D Illustrated Storytelling & Clean Infographic Engine.
 * Consumes the exact same CinemaProject / DirectedShot / DialogueBeat structure as Engine A (Anime 3D),
 * proving the unified multi-engine architecture!
 */
export class Story2DRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  constructor(width = 540, height = 960) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;
    this.ctx = this.canvas.getContext('2d')!;
  }

  get outputCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  resize(width: number, height: number) {
    if (this.canvas.width === width && this.canvas.height === height) return;
    this.canvas.width = width;
    this.canvas.height = height;
  }

  renderFrame(
    project: CinemaProject,
    timeSec: number,
    opts: { hideSubtitles?: boolean; coverTitle?: string } = {}
  ): HTMLCanvasElement {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const t = Math.max(0, Math.min(project.totalDurationSec, timeSec));
    const shot =
      project.shots.find((s) => t >= s.startSec && t <= s.endSec) || project.shots[0];
    const beat =
      project.beats.find((b) => t >= b.startSec && t <= b.startSec + b.durationSec) || null;

    // Warm paper sketchbook aesthetic (inspired by ke_chuyen / whiteboard storytelling!)
    const isNight = shot?.timeOfDay === 'dem' || shot?.envId === 'ket-phim';
    ctx.fillStyle = isNight ? '#1b2030' : '#f7f3e9';
    ctx.fillRect(0, 0, w, h);

    // Horizon & clean ink stage floor
    ctx.strokeStyle = isNight ? '#64748b' : '#3b332b';
    ctx.lineWidth = Math.max(3, w * 0.005);
    const groundY = h * 0.72;
    ctx.beginPath();
    ctx.moveTo(w * 0.06, groundY);
    ctx.lineTo(w * 0.94, groundY);
    ctx.stroke();

    // Scene pill badge at top
    if (shot) {
      ctx.fillStyle = isNight ? 'rgba(255,255,255,0.12)' : 'rgba(30,27,24,0.08)';
      ctx.fillRect(w * 0.08, h * 0.05, w * 0.84, h * 0.045);
      ctx.fillStyle = isNight ? '#e2e8f0' : '#292524';
      ctx.font = `700 ${Math.round(w * 0.032)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        `STORY 2D · ${shot.envId.toUpperCase()} · ${shot.cameraType.toUpperCase()}`,
        w / 2,
        h * 0.072
      );
    }

    // Draw expressive stick/2D actors from the exact same shot.actors coordinates
    if (shot) {
      const beatProg = beat ? (t - beat.startSec) / Math.max(0.15, beat.durationSec) : -1;
      shot.actors.forEach((a) => {
        const spec = project.characters.find((c) => c.id === a.characterId);
        if (!spec) return;
        const cx = w / 2 + a.x * (w * 0.25);
        const cy = groundY - h * 0.16;
        const headR = Math.min(w, h) * 0.068;
        const isSpeaker = Boolean(beat && !beat.isNarrator && beat.speakerId === a.characterId);
        const lip = isSpeaker && beat ? sampleLipSync(beat.text, beatProg) : { viseme: 'closed', openness: 0 };

        ctx.save();
        ctx.translate(cx, cy + Math.sin(t * 3) * 4);
        ctx.strokeStyle = isNight ? '#f8fafc' : '#241c17';
        ctx.lineWidth = Math.max(3, w * 0.006);
        ctx.lineCap = 'round';

        // Torso coat
        ctx.fillStyle = spec.shirtColor;
        ctx.beginPath();
        ctx.roundRect(-headR * 0.65, headR * 0.7, headR * 1.3, headR * 1.4, 14);
        ctx.fill();
        ctx.stroke();

        // Legs
        ctx.beginPath();
        ctx.moveTo(-headR * 0.28, headR * 2.1);
        ctx.lineTo(-headR * 0.34, headR * 3.0);
        ctx.moveTo(headR * 0.28, headR * 2.1);
        ctx.lineTo(headR * 0.34, headR * 3.0);
        ctx.stroke();

        // Arms
        const armLift = a.gesture === 'wave' || a.gesture === 'cast-magic' ? -headR * 1.1 : headR * 0.6;
        ctx.beginPath();
        ctx.moveTo(-headR * 0.65, headR * 1.0);
        ctx.lineTo(-headR * 1.15, headR * 1.6);
        ctx.moveTo(headR * 0.65, headR * 1.0);
        ctx.lineTo(headR * 1.2, headR * 1.0 + armLift);
        ctx.stroke();

        // Head
        ctx.fillStyle = spec.skinColor;
        ctx.beginPath();
        ctx.arc(0, 0, headR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Eyes & viseme mouth
        ctx.fillStyle = '#1e1613';
        ctx.beginPath();
        ctx.arc(-headR * 0.32, -headR * 0.05, headR * 0.1, 0, Math.PI * 2);
        ctx.arc(headR * 0.32, -headR * 0.05, headR * 0.1, 0, Math.PI * 2);
        ctx.fill();

        if (lip.openness > 0.15) {
          ctx.fillStyle = '#9f2b38';
          ctx.beginPath();
          ctx.ellipse(0, headR * 0.36, headR * 0.22, headR * (0.1 + lip.openness * 0.18), 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, headR * 0.28, headR * 0.22, 0.15 * Math.PI, 0.85 * Math.PI);
          ctx.stroke();
        }

        // Character name tag
        ctx.fillStyle = isNight ? '#fde047' : '#e11d48';
        ctx.font = `700 ${Math.round(headR * 0.42)}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(spec.name, 0, headR * 3.45);
        ctx.restore();
      });
    }

    // Bottom clean editorial subtitle
    if (!opts.hideSubtitles && project.showSubtitles && beat?.text) {
      const f = Math.round(Math.min(w, h) * 0.044);
      ctx.fillStyle = isNight ? 'rgba(15,23,42,0.88)' : 'rgba(24,24,27,0.9)';
      ctx.fillRect(w * 0.05, h * 0.8, w * 0.9, h * 0.13);
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${f}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(beat.text.slice(0, 56), w / 2, h * 0.865, w * 0.84);
    }

    return this.canvas;
  }

  dispose() {
    // nothing to release
  }
}
