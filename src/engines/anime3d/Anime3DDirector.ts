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
  private rigs = new Map<string, { sig: string; rig: AnimeCharacterRig }>();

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
    this.renderer.toneMappingExposure = 1.09;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 80);
    this.camera.position.set(0, 1.38, 4.4);
    this.camera.lookAt(0, 1.18, 0);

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

  private ensureEnvironment(
    envId: SceneEnvId,
    tod: TimeOfDay,
    weather: CinemaProject['weather'] = 'auto',
    customSceneCode = ''
  ) {
    const key = `${envId}:${tod}:${weather || 'auto'}:${customSceneCode}`;
    if (key === this.activeEnvKey && this.activeEnv) return;
    if (this.activeEnv) {
      this.scene.remove(this.activeEnv.group);
      this.activeEnv.skyTexture.dispose();
    }
    this.activeEnv = buildEnvironment3D(envId, tod, weather || 'auto', customSceneCode);
    this.scene.add(this.activeEnv.group);
    this.scene.background = this.activeEnv.skyTexture;
    this.activeEnvKey = key;
  }

  private ensureRig(project: CinemaProject, charId: string): AnimeCharacterRig | null {
    const spec = project.characters.find((c) => c.id === charId);
    if (!spec) return null;
    const sig = JSON.stringify([
      spec.hairStyle,
      spec.outfit,
      spec.skinColor,
      spec.hairColor,
      spec.eyeColor,
      spec.shirtColor,
      spec.accentColor,
      spec.pantsColor,
      spec.hasBeard,
      spec.hasConicalHat,
      spec.scaleHeight,
      spec.customCode || '',
    ]);
    const hit = this.rigs.get(charId);
    if (hit && hit.sig === sig) return hit.rig;
    if (hit) {
      this.scene.remove(hit.rig.root);
      hit.rig.dispose();
    }
    const rig = new AnimeCharacterRig(spec);
    this.rigs.set(charId, { sig, rig });
    this.scene.add(rig.root);
    return rig;
  }

  private positionCameraForShot(
    shot: DirectedShot,
    project: CinemaProject,
    localT: number,
    globalT: number
  ) {
    const isVert = project.aspect === '9:16';
    const focusActor =
      shot.actors.find((a) => a.characterId === shot.focusActorId) || shot.actors[0];
    const fx = focusActor?.x ?? 0;
    const fz = focusActor?.z ?? 0;
    const dur = Math.max(0.5, shot.endSec - shot.startSec);
    const p = Math.max(0, Math.min(1, localT / dur));
    // Smooth ease-in-out S-curve for fluid cinema camera motion
    const ease = p * p * (3 - 2 * p);

    const motion = shot.cameraMotion || 'dolly';
    const push = motion === 'dolly' ? ease * 0.34 : ease * 0.16;
    const panX = motion === 'pan' ? (ease - 0.5) * 0.45 : 0;
    const orbitAng = motion === 'orbit' ? (ease - 0.5) * 0.24 : 0;
    const craneY = motion === 'crane' ? (ease - 0.5) * 0.26 : 0;
    const swayMult = motion === 'handheld' ? 1.8 : 1.0;
    const swayX = Math.sin(globalT * 0.85) * 0.032 * swayMult;
    const swayY = Math.cos(globalT * 0.72) * 0.016 * swayMult;

    let camX = swayX + panX;
    let camY = 1.4 + swayY + craneY;
    let camZ = (isVert ? 5.15 : 4.1) - push;
    let lookX = 0;
    let lookY = 1.24;
    let lookZ = -0.08;
    let fov = isVert ? 43 : 34;

    if (shot.cameraType === 'closeup' && focusActor) {
      fov = isVert ? 33 : 28;
      camX = fx * 0.88 + swayX + panX * 0.4;
      camY = 1.52 + swayY + craneY * 0.4;
      camZ = fz + (isVert ? 2.55 : 2.15) - push * 0.8;
      lookX = fx;
      lookY = 1.42;
      lookZ = fz;
    } else if (shot.cameraType === 'low-hero' && focusActor) {
      fov = isVert ? 36 : 30;
      camX = fx * 0.6 + swayX + panX * 0.5;
      camY = 0.94 + swayY + craneY * 0.5;
      camZ = fz + (isVert ? 3.55 : 2.95) - push;
      lookX = fx;
      lookY = 1.36;
      lookZ = fz;
    } else if (shot.cameraType === 'two-shot') {
      fov = isVert ? 42 : 32;
      camX = swayX + panX * 0.6;
      camY = 1.4 + swayY + craneY * 0.5;
      camZ = (isVert ? 4.98 : 3.78) - push;
      lookX = 0;
      lookY = 1.26;
      lookZ = 0;
    }

    if (orbitAng !== 0) {
      const dx = camX - lookX;
      const dz = camZ - lookZ;
      camX = lookX + dx * Math.cos(orbitAng) + dz * Math.sin(orbitAng);
      camZ = lookZ - dx * Math.sin(orbitAng) + dz * Math.cos(orbitAng);
    }

    // Optional AI-generated custom camera choreography JS!
    if (shot.cameraCode && shot.cameraCode.trim()) {
      try {
        const cam = { x: camX, y: camY, z: camZ, lookX, lookY, lookZ, fov };
        const fn = new Function('t', 'p', 'gt', 'cam', `"use strict";\n${shot.cameraCode}\nreturn cam;`);
        const out = fn(localT, p, globalT, cam);
        if (out && typeof out === 'object') {
          camX = Number(out.x) || camX;
          camY = Number(out.y) || camY;
          camZ = Number(out.z) || camZ;
          lookX = Number(out.lookX) || lookX;
          lookY = Number(out.lookY) || lookY;
          lookZ = Number(out.lookZ) || lookZ;
          fov = Math.max(20, Math.min(62, Number(out.fov) || fov));
        }
      } catch {
        // Ignore invalid code while editing
      }
    }

    this.camera.fov = fov;
    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(lookX, lookY, lookZ);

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
   * Renders 1 exact cinematic frame at `timeSec` onto `this.outputCanvas`.
   */
  renderFrame(
    project: CinemaProject,
    timeSec: number,
    opts: { hideSubtitles?: boolean; coverTitle?: string } = {}
  ): HTMLCanvasElement {
    const t = Math.max(0, Math.min(project.totalDurationSec, timeSec));
    let shotIdx = project.shots.findIndex((s) => t >= s.startSec && t <= s.endSec);
    if (shotIdx < 0) shotIdx = Math.max(0, project.shots.length - 1);
    const shot = project.shots[shotIdx];
    const prevShot = shotIdx > 0 ? project.shots[shotIdx - 1] : null;
    const beat =
      project.beats.find((b) => t >= b.startSec && t <= b.startSec + b.durationSec) || null;

    if (!shot) return this.compositeCanvas;

    this.ensureEnvironment(shot.envId, shot.timeOfDay, project.weather, project.customSceneCode);
    this.activeEnv?.animatedParts.forEach((fn) => fn(t));

    this.rigs.forEach(({ rig }) => {
      rig.root.visible = false;
    });

    const localShotT = Math.max(0, t - shot.startSec);
    const beatProg = beat ? (t - beat.startSec) / Math.max(0.15, beat.durationSec) : -1;
    const envVal =
      project.audioEnvelope && project.audioEnvelope.length > 0
        ? project.audioEnvelope[Math.min(project.audioEnvelope.length - 1, Math.floor(t * 30))]
        : undefined;

    const sameEnvAsPrev = Boolean(prevShot && prevShot.envId === shot.envId);

    for (const actorPose of shot.actors) {
      const rig = this.ensureRig(project, actorPose.characterId);
      if (!rig) continue;
      rig.root.visible = true;
      const isSpeaker = Boolean(beat && !beat.isNarrator && beat.speakerId === actorPose.characterId);
      const lip = isSpeaker && beat
        ? sampleLipSync(beat.text, beatProg, envVal)
        : { viseme: 'closed' as const, openness: 0 };
      const prevPose = sameEnvAsPrev
        ? prevShot?.actors.find((a) => a.characterId === actorPose.characterId) || null
        : null;
      rig.updatePose(actorPose, lip, t, localShotT, prevPose);
    }

    this.positionCameraForShot(shot, project, localShotT, t);
    this.renderer.render(this.scene, this.camera);

    const ctx = this.compositeCtx;
    const w = this.width;
    const h = this.height;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(this.renderer.domElement, 0, 0, w, h);

    // Warm atmospheric anime lens bloom (top sunlight glow) + soft cinema vignette
    if (shot.timeOfDay !== 'dem' && shot.envId !== 'ket-phim') {
      const bloom = ctx.createRadialGradient(w * 0.65, h * 0.14, 10, w * 0.65, h * 0.14, w * 0.72);
      bloom.addColorStop(
        0,
        shot.timeOfDay === 'chieu' ? 'rgba(255, 214, 165, 0.20)' : 'rgba(255, 250, 232, 0.14)'
      );
      bloom.addColorStop(1, 'rgba(255, 214, 165, 0)');
      ctx.fillStyle = bloom;
      ctx.fillRect(0, 0, w, h);
    }

    const vig = ctx.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.3, w / 2, h * 0.5, Math.max(w, h) * 0.74);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(18, 12, 24, 0.32)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    // Smooth cinema dissolve fade-in on scene/environment changes
    if (prevShot && prevShot.envId !== shot.envId && localShotT < 0.32 && !opts.coverTitle) {
      const fadeAlpha = 1 - localShotT / 0.32;
      ctx.fillStyle = `rgba(12, 10, 18, ${(fadeAlpha * 0.78).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    if (opts.coverTitle) {
      this.drawCoverTypography(ctx, opts.coverTitle, w, h);
      return this.compositeCanvas;
    }

    if (shot.envId === 'ket-phim' && shot.headlineTop) {
      this.drawEndingCard(ctx, shot.headlineTop, shot.headlineBottom || '', w, h);
      return this.compositeCanvas;
    }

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
    this.rigs.forEach(({ rig }) => rig.dispose());
    this.rigs.clear();
    if (this.activeEnv) this.activeEnv.skyTexture.dispose();
    this.renderer.dispose();
  }
}
