import * as THREE from 'three';
import type { CinemaProject, DirectedShot, SceneEnvId, TimeOfDay } from '../../core/types';
import { sampleLipSync } from '../../core/viseme';
import { AnimeCharacterRig } from './characterRig';
import { buildEnvironment3D, type BuiltEnvironment3D } from './environments';

function drawRoundedBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

/**
 * Unified 3D Anime Cinema Director Engine.
 * Identical code drives:
 *   1) Live interactive 60fps WebGL Browser Studio Preview
 *   2) Multi-angle Storyboard Contact Sheet thumbnails
 *   3) Bold 3D Cover Thumbnail (bia_doc.jpg)
 *   4) Headless Playwright Chromium frame-exact rendering on GitHub Actions 20 workers!
 */
export class Anime3DDirector {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private compositeCanvas: HTMLCanvasElement;
  private compositeCtx: CanvasRenderingContext2D;

  private activeEnvKey = '';
  private activeEnv: BuiltEnvironment3D | null = null;
  private rigs = new Map<string, AnimeCharacterRig>();

  private width: number;
  private height: number;

  constructor(width = 540, height = 960) {
    this.width = width;
    this.height = height;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true, // Required for Playwright frame-exact JPEG capture!
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height, false);
    this.renderer.setPixelRatio(1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 80);
    this.camera.position.set(0, 1.35, 4.4);
    this.camera.lookAt(0, 1.15, 0);

    this.compositeCanvas = document.createElement('canvas');
    this.compositeCanvas.width = width;
    this.compositeCanvas.height = height;
    this.compositeCtx = this.compositeCanvas.getContext('2d')!;
  }

  get outputCanvas(): HTMLCanvasElement {
    return this.compositeCanvas;
  }

  resize(width: number, height: number) {
    if (this.width === width && this.height === height) return;
    this.width = width;
    this.height = height;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.compositeCanvas.width = width;
    this.compositeCanvas.height = height;
  }

  private ensureEnvironment(envId: SceneEnvId, tod: TimeOfDay) {
    const key = `${envId}:${tod}`;
    if (key === this.activeEnvKey && this.activeEnv) return;
    if (this.activeEnv) {
      this.scene.remove(this.activeEnv.group);
      this.activeEnv.skyTexture.dispose();
    }
    this.activeEnv = buildEnvironment3D(envId, tod);
    this.scene.add(this.activeEnv.group);
    this.scene.background = this.activeEnv.skyTexture;
    this.activeEnvKey = key;
  }

  private ensureRig(project: CinemaProject, charId: string): AnimeCharacterRig | null {
    const hit = this.rigs.get(charId);
    if (hit) return hit;
    const spec = project.characters.find((c) => c.id === charId);
    if (!spec) return null;
    const rig = new AnimeCharacterRig(spec);
    this.rigs.set(charId, rig);
    this.scene.add(rig.root);
    return rig;
  }

  private positionCameraForShot(shot: DirectedShot, project: CinemaProject, localT: number, globalT: number) {
    const isVert = project.aspect === '9:16';
    const focusActor =
      shot.actors.find((a) => a.characterId === shot.focusActorId) || shot.actors[0];
    const fx = focusActor?.x ?? 0;
    const fz = focusActor?.z ?? 0;

    // Gentle cinematic push-in & breathing micro-motion
    const push = Math.min(0.24, localT * 0.045);
    const swayX = Math.sin(globalT * 0.85) * 0.03;
    const swayY = Math.cos(globalT * 0.7) * 0.015;

    if (shot.cameraType === 'closeup' && focusActor) {
      this.camera.fov = isVert ? 33 : 28;
      this.camera.position.set(fx * 0.88 + swayX, 1.48 + swayY, fz + (isVert ? 2.55 : 2.15) - push);
      this.camera.lookAt(fx, 1.38, fz);
    } else if (shot.cameraType === 'low-hero' && focusActor) {
      this.camera.fov = isVert ? 36 : 30;
      this.camera.position.set(fx * 0.6 + swayX, 0.92 + swayY, fz + (isVert ? 3.5 : 2.9) - push);
      this.camera.lookAt(fx, 1.32, fz);
    } else if (shot.cameraType === 'two-shot') {
      this.camera.fov = isVert ? 42 : 32;
      this.camera.position.set(swayX, 1.38 + swayY, (isVert ? 4.95 : 3.75) - push);
      this.camera.lookAt(0, 1.22, 0);
    } else {
      // Wide establishing shot
      this.camera.fov = isVert ? 43 : 34;
      this.camera.position.set(swayX, 1.42 + swayY, (isVert ? 5.15 : 4.1) - push);
      this.camera.lookAt(0, 1.2, -0.12);
    }

    // Impact shake if any actor is executing drop-crack or shake-shock!
    const shaking = shot.actors.some(
      (a) =>
        (a.motionPreset === 'drop-crack' && localT > 0.36 && localT < 0.75) ||
        (a.motionPreset === 'shake-shock' && localT < 0.9)
    );
    if (shaking) {
      this.camera.position.x += Math.sin(globalT * 62) * 0.055;
      this.camera.position.y += Math.cos(globalT * 74) * 0.04;
    }
    this.camera.updateProjectionMatrix();
  }

  /**
   * Renders 1 exact frame at timestamp `timeSec` onto `this.outputCanvas` (WebGL 3D + 2D Subtitles/Titles).
   */
  renderFrame(
    project: CinemaProject,
    timeSec: number,
    opts: { hideSubtitles?: boolean; coverTitle?: string } = {}
  ): HTMLCanvasElement {
    const t = Math.max(0, Math.min(project.totalDurationSec, timeSec));
    const shot =
      project.shots.find((s) => t >= s.startSec && t <= s.endSec) ||
      project.shots[project.shots.length - 1] ||
      project.shots[0];
    const beat =
      project.beats.find((b) => t >= b.startSec && t <= b.startSec + b.durationSec) || null;

    if (!shot) return this.compositeCanvas;

    this.ensureEnvironment(shot.envId, shot.timeOfDay);
    this.activeEnv?.animatedParts.forEach((fn) => fn(t));

    // Hide all rigs first, then position only actors present in this shot
    this.rigs.forEach((r) => {
      r.root.visible = false;
    });

    const localShotT = Math.max(0, t - shot.startSec);
    const beatProg = beat ? (t - beat.startSec) / Math.max(0.15, beat.durationSec) : -1;
    const envVal =
      project.audioEnvelope && project.audioEnvelope.length > 0
        ? project.audioEnvelope[Math.min(project.audioEnvelope.length - 1, Math.floor(t * 30))]
        : undefined;

    for (const actorPose of shot.actors) {
      const rig = this.ensureRig(project, actorPose.characterId);
      if (!rig) continue;
      rig.root.visible = true;
      const isSpeaker = Boolean(beat && !beat.isNarrator && beat.speakerId === actorPose.characterId);
      const lip = isSpeaker && beat
        ? sampleLipSync(beat.text, beatProg, envVal)
        : { viseme: 'closed' as const, openness: 0 };
      rig.updatePose(actorPose, lip, t, localShotT);
    }

    this.positionCameraForShot(shot, project, localShotT, t);
    this.renderer.render(this.scene, this.camera);

    // Composite WebGL 3D frame -> 2D Broadcast Overlay Canvas
    const ctx = this.compositeCtx;
    const w = this.width;
    const h = this.height;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(this.renderer.domElement, 0, 0, w, h);

    // Subtle film vignette for studio depth
    const vig = ctx.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.28, w / 2, h * 0.5, Math.max(w, h) * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(18, 12, 24, 0.34)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    // Optional Cover Title (phim_anime.jpg bold double-outlined white & gold cover style!)
    if (opts.coverTitle) {
      this.drawCoverTypography(ctx, opts.coverTitle, w, h);
      return this.compositeCanvas;
    }

    // Ending Card Typography (KẾT:)
    if (shot.envId === 'ket-phim' && shot.headlineTop) {
      this.drawEndingCard(ctx, shot.headlineTop, shot.headlineBottom || '', w, h);
      return this.compositeCanvas;
    }

    // Crisp Karaoke Vietnamese Subtitles (word-by-word highlight!)
    if (!opts.hideSubtitles && project.showSubtitles && beat?.text) {
      this.drawKaraokeSubtitle(ctx, beat.speakerName, beat.isNarrator, beat.text, beatProg, w, h);
    }

    return this.compositeCanvas;
  }

  private drawCoverTypography(
    ctx: CanvasRenderingContext2D,
    title: string,
    w: number,
    h: number
  ) {
    const words = title.toUpperCase().split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let cur = '';
    for (const wd of words) {
      const cand = cur ? `${cur} ${wd}` : wd;
      if (cand.length > 13 && cur) {
        lines.push(cur);
        cur = wd;
      } else {
        cur = cand;
      }
    }
    if (cur) lines.push(cur);

    const fontSize = Math.round(w * 0.115);
    const lh = fontSize * 1.16;
    const startY = h * 0.67 - ((lines.length - 1) * lh) / 2;

    ctx.save();
    ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';

    lines.forEach((line, idx) => {
      const y = startY + idx * lh;
      ctx.lineWidth = Math.max(10, fontSize * 0.24);
      ctx.strokeStyle = '#1f1628';
      ctx.strokeText(line, w / 2, y);
      ctx.fillStyle = idx % 2 === 1 ? '#fde047' : '#ffffff';
      ctx.fillText(line, w / 2, y);
    });
    ctx.restore();
  }

  private drawEndingCard(
    ctx: CanvasRenderingContext2D,
    top: string,
    bottom: string,
    w: number,
    h: number
  ) {
    ctx.save();
    ctx.fillStyle = 'rgba(14, 15, 26, 0.56)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const f1 = Math.round(Math.min(w, h) * 0.08);
    ctx.font = `800 ${f1}px "Plus Jakarta Sans", sans-serif`;
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(7, f1 * 0.18);
    ctx.strokeStyle = '#181220';
    ctx.strokeText(top, w / 2, h * 0.44, w * 0.88);
    ctx.fillStyle = '#fde047';
    ctx.fillText(top, w / 2, h * 0.44, w * 0.88);

    if (bottom) {
      const f2 = Math.round(Math.min(w, h) * 0.062);
      ctx.font = `800 ${f2}px "Plus Jakarta Sans", sans-serif`;
      ctx.strokeText(bottom, w / 2, h * 0.54, w * 0.88);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(bottom, w / 2, h * 0.54, w * 0.88);
    }
    ctx.restore();
  }

  private drawKaraokeSubtitle(
    ctx: CanvasRenderingContext2D,
    speaker: string,
    isNarrator: boolean,
    text: string,
    prog: number,
    w: number,
    h: number
  ) {
    const words = text.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return;

    const activeIdx = Math.min(words.length - 1, Math.floor(Math.max(0, prog) * words.length));
    const isVert = h > w;
    const chunkSize = isVert ? 6 : 11;
    const chunkIndex = Math.floor(activeIdx / chunkSize);
    const chunkWords = words.slice(chunkIndex * chunkSize, (chunkIndex + 1) * chunkSize);
    const localActive = activeIdx - chunkIndex * chunkSize;

    const fontSize = Math.round(Math.min(w, h) * (isVert ? 0.05 : 0.044));
    ctx.save();
    ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    // Wrap into max 2 crisp lines
    const maxLineW = w * 0.84;
    const lines: Array<{ words: string[]; offset: number }> = [];
    let cur: string[] = [];
    let off = 0;
    chunkWords.forEach((wd, wi) => {
      const cand = [...cur, wd].join(' ');
      if (cur.length > 0 && ctx.measureText(cand).width > maxLineW) {
        lines.push({ words: cur, offset: off });
        cur = [wd];
        off = wi;
      } else {
        cur.push(wd);
      }
    });
    if (cur.length) lines.push({ words: cur, offset: off });

    const lh = fontSize * 1.38;
    const blockH = lines.length * lh + fontSize * 0.7;
    const widest = Math.max(...lines.map((l) => ctx.measureText(l.words.join(' ')).width));
    const boxW = Math.min(w * 0.92, widest + fontSize * 1.4);
    const boxX = (w - boxW) / 2;
    const boxY = h - blockH - (isVert ? h * 0.1 : h * 0.06);

    // Optional speaker badge pill
    if (!isNarrator && speaker) {
      const spFont = Math.round(fontSize * 0.62);
      ctx.font = `800 ${spFont}px "Plus Jakarta Sans", sans-serif`;
      const spW = ctx.measureText(speaker).width + spFont * 1.4;
      drawRoundedBox(ctx, boxX + 8, boxY - spFont * 1.45, spW, spFont * 1.35, 8);
      ctx.fillStyle = '#e11d48';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(speaker, boxX + 8 + spFont * 0.7, boxY - spFont * 0.78);
    }

    // Translucent dark-glass pill for razor-sharp legibility
    drawRoundedBox(ctx, boxX, boxY, boxW, blockH, 14);
    ctx.fillStyle = 'rgba(18, 16, 26, 0.76)';
    ctx.fill();

    ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
    const spaceW = ctx.measureText(' ').width;
    const firstY = boxY + blockH / 2 - ((lines.length - 1) * lh) / 2;

    lines.forEach((ln, li) => {
      const lw = ctx.measureText(ln.words.join(' ')).width;
      let cx = (w - lw) / 2;
      const cy = firstY + li * lh;
      ln.words.forEach((wd, wi) => {
        const ww = ctx.measureText(wd).width;
        const isSpoken = ln.offset + wi === localActive;
        ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(4, fontSize * 0.16);
        ctx.strokeStyle = 'rgba(18, 12, 24, 0.9)';
        ctx.strokeText(wd, cx, cy);
        ctx.fillStyle = isSpoken ? '#fde047' : '#ffffff';
        ctx.fillText(wd, cx, cy);
        cx += ww + spaceW;
      });
    });

    ctx.restore();
  }

  dispose() {
    this.rigs.forEach((r) => r.dispose());
    this.rigs.clear();
    if (this.activeEnv) this.activeEnv.skyTexture.dispose();
    this.renderer.dispose();
  }
}
