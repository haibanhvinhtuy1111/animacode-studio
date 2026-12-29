import type { CinemaProject } from '../core/types';
import { Anime3DDirector } from './anime3d/Anime3DDirector';
import { Story2DRenderer } from './story2d/Story2DRenderer';

/**
 * Unified Multi-Engine Renderer Facade.
 * Same exact renderer runs in interactive Browser Studio AND Headless Playwright Chromium!
 */
export class UnifiedCinemaRenderer {
  private anime3d: Anime3DDirector | null = null;
  private story2d: Story2DRenderer | null = null;
  private width: number;
  private height: number;

  constructor(width = 540, height = 960) {
    this.width = width;
    this.height = height;
  }

  resize(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.anime3d?.resize(width, height);
    this.story2d?.resize(width, height);
  }

  renderFrame(
    project: CinemaProject,
    timeSec: number,
    opts: { hideSubtitles?: boolean; coverTitle?: string } = {}
  ): HTMLCanvasElement {
    if (project.engine === 'story2d') {
      if (!this.story2d) this.story2d = new Story2DRenderer(this.width, this.height);
      this.story2d.resize(this.width, this.height);
      return this.story2d.renderFrame(project, timeSec, opts);
    }
    if (!this.anime3d) this.anime3d = new Anime3DDirector(this.width, this.height);
    this.anime3d.resize(this.width, this.height);
    return this.anime3d.renderFrame(project, timeSec, opts);
  }

  renderCoverDataUrl(project: CinemaProject, quality = 0.92): string {
    const pickShot =
      project.shots.find((s) => s.envId !== 'ket-phim' && s.actors.length > 0) ||
      project.shots[0];
    const t = pickShot ? pickShot.startSec + (pickShot.endSec - pickShot.startSec) * 0.45 : 0.5;
    const canvas = this.renderFrame(project, t, {
      hideSubtitles: true,
      coverTitle: project.title,
    });
    return canvas.toDataURL('image/jpeg', quality);
  }

  generateStoryboardFrames(
    project: CinemaProject,
    maxFrames = 16
  ): Array<{ shotId: string; beatIndex: number; timeSec: number; label: string; dataUrl: string }> {
    const prevW = this.width;
    const prevH = this.height;
    const thumbW = project.aspect === '9:16' ? 270 : 384;
    const thumbH = project.aspect === '9:16' ? 480 : 216;
    this.resize(thumbW, thumbH);

    const out: Array<{
      shotId: string;
      beatIndex: number;
      timeSec: number;
      label: string;
      dataUrl: string;
    }> = [];

    const shots = project.shots.slice(0, maxFrames);
    shots.forEach((sh, i) => {
      const sampleT = Number((sh.startSec + (sh.endSec - sh.startSec) * 0.55).toFixed(2));
      const canvas = this.renderFrame(project, sampleT);
      out.push({
        shotId: sh.id,
        beatIndex: i + 1,
        timeSec: sampleT,
        label: `#${i + 1} · ${sh.envId} (${sh.cameraType})`,
        dataUrl: canvas.toDataURL('image/jpeg', 0.84),
      });
    });

    this.resize(prevW, prevH);
    return out;
  }

  dispose() {
    this.anime3d?.dispose();
    this.story2d?.dispose();
    this.anime3d = null;
    this.story2d = null;
  }
}
