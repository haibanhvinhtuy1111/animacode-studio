import { compileCinemaScript } from './core/scriptCompiler';
import type { CinemaProject, RenderEngineId } from './core/types';
import { UnifiedCinemaRenderer } from './engines/UnifiedRenderer';

export interface HeadlessAnimaApi {
  load: (params: {
    script: string;
    engine?: RenderEngineId;
    aspect?: '9:16' | '16:9';
    weather?: CinemaProject['weather'];
    customCharacters?: CinemaProject['characters'];
    customSceneCode?: string;
    voiceDirections?: string[];
    beatDurations?: number[];
    audioEnvelope?: number[];
    width: number;
    height: number;
  }) => {
    title: string;
    totalDurationSec: number;
    beats: CinemaProject['beats'];
    shotsCount: number;
  };
  renderFrameJpeg: (timeSec: number, quality?: number) => string;
  renderCoverJpeg: (quality?: number) => string;
}

declare global {
  interface Window {
    __ANIMA_PLAYER?: HeadlessAnimaApi;
  }
}

/**
 * Mounts the zero-chrome Headless Chromium Render Bridge (?render=1)
 * used by `render/lam_phim.py` on GitHub Actions 20 parallel workers or local PC.
 * Guarantees 100% identical frames between Browser Preview and Cloud MP4 Render!
 */
export function mountHeadlessRenderBridge(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  if (params.get('render') !== '1') return false;

  document.body.style.margin = '0';
  document.body.style.background = '#000';
  document.body.style.overflow = 'hidden';

  let renderer: UnifiedCinemaRenderer | null = null;
  let activeProject: CinemaProject | null = null;

  window.__ANIMA_PLAYER = {
    load({
      script,
      engine = 'anime3d',
      aspect,
      weather,
      customCharacters,
      customSceneCode,
      voiceDirections,
      beatDurations,
      audioEnvelope,
      width,
      height,
    }) {
      const { project } = compileCinemaScript(script, {
        engine,
        weather,
        customCharacters,
        customSceneCode,
        voiceDirections,
        beatDurations,
        audioEnvelope,
      });
      if (aspect) project.aspect = aspect;
      activeProject = project;
      if (!renderer) {
        renderer = new UnifiedCinemaRenderer(width, height);
      } else {
        renderer.resize(width, height);
      }

      const root = document.getElementById('root');
      if (root) {
        root.innerHTML = '';
        const c = renderer.renderFrame(project, 0);
        c.style.display = 'block';
        root.appendChild(c);
      }

      return {
        title: project.title,
        totalDurationSec: project.totalDurationSec,
        beats: project.beats,
        shotsCount: project.shots.length,
      };
    },
    renderFrameJpeg(timeSec: number, quality = 0.93) {
      if (!renderer || !activeProject) throw new Error('Player not loaded');
      const canvas = renderer.renderFrame(activeProject, timeSec);
      return canvas.toDataURL('image/jpeg', quality);
    },
    renderCoverJpeg(quality = 0.92) {
      if (!renderer || !activeProject) throw new Error('Player not loaded');
      return renderer.renderCoverDataUrl(activeProject, quality);
    },
  };

  return true;
}
