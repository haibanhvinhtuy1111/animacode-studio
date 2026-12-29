import type { CinemaProject, CloudDeployConfig } from './types';

export interface CloudRunInfo {
  id: number;
  name: string;
  status: string;
  conclusion: string | null;
  htmlUrl: string;
  createdAt: string;
}

export interface CloudReleaseItem {
  tag: string;
  name: string;
  publishedAt: string;
  htmlUrl: string;
  mp4Assets: Array<{ name: string; downloadUrl: string; sizeMb: string }>;
  coverUrl?: string;
}

function ghHeaders(token: string) {
  return {
    Authorization: `Bearer ${token.trim()}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'Content-Type': 'application/json',
  };
}

/**
 * Triggers the 20-worker parallel GitHub Actions render workflow directly from the Web UI!
 * Zero server hosting cost, zero credit card required.
 */
export async function dispatchCloudRender(
  project: CinemaProject,
  cfg: CloudDeployConfig
): Promise<{ ok: boolean; jobId: string; error?: string }> {
  const repo = cfg.githubRepo.trim();
  const token = cfg.githubToken.trim();
  if (!repo || !repo.includes('/')) {
    return { ok: false, jobId: '', error: 'Vui lòng nhập tên repo GitHub dạng owner/repo.' };
  }
  if (!token) {
    return {
      ok: false,
      jobId: '',
      error: 'Cần dán GitHub Fine-grained PAT (quyền Actions & Contents) để gọi cụm máy dựng GitHub Actions.',
    };
  }

  const customCharacters = project.characters.filter(
    (c) => c.isAiGenerated || Boolean(c.customCode && c.customCode.trim())
  );
  const voiceDirections = project.beats.map((b) => b.voiceDirection || '');

  const jobId = `am-${Date.now().toString(36)}`;
  const payload = {
    ref: 'main',
    inputs: {
      job_id: jobId,
      engine: project.engine,
      aspect: cfg.dualAspect ? 'both' : project.aspect,
      tts_engine: cfg.ttsEngine,
      quality: cfg.quality,
      job_json: JSON.stringify({
        id: jobId,
        title: project.title,
        engine: project.engine,
        aspect: project.aspect,
        mood: project.mood,
        weather: project.weather || 'auto',
        voiceCloneUrl: cfg.voiceCloneUrl?.trim() || '',
        script: project.scriptText,
        customCharacters,
        customSceneCode: project.customSceneCode || '',
        voiceDirections,
      }),
    },
  };

  try {
    const res = await fetch(
      `https://api.github.com/repos/${repo}/actions/workflows/render-anime.yml/dispatches`,
      {
        method: 'POST',
        headers: ghHeaders(token),
        body: JSON.stringify(payload),
      }
    );
    if (!res.ok) {
      const txt = await res.text();
      return {
        ok: false,
        jobId,
        error: `GitHub Actions trả về ${res.status}: ${txt.slice(0, 180)}`,
      };
    }
    return { ok: true, jobId };
  } catch (err) {
    return {
      ok: false,
      jobId,
      error: `Không gọi được GitHub API: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

export async function fetchCloudRunsAndReleases(cfg: CloudDeployConfig): Promise<{
  runs: CloudRunInfo[];
  releases: CloudReleaseItem[];
}> {
  const repo = cfg.githubRepo.trim();
  if (!repo || !repo.includes('/')) return { runs: [], releases: [] };

  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
  };
  if (cfg.githubToken.trim()) {
    headers.Authorization = `Bearer ${cfg.githubToken.trim()}`;
  }

  try {
    const [runsRes, relRes] = await Promise.all([
      fetch(`https://api.github.com/repos/${repo}/actions/workflows/render-anime.yml/runs?per_page=8`, {
        headers,
      }),
      fetch(`https://api.github.com/repos/${repo}/releases?per_page=10`, { headers }),
    ]);

    const runs: CloudRunInfo[] = [];
    if (runsRes.ok) {
      const data = await runsRes.json();
      for (const r of data.workflow_runs || []) {
        runs.push({
          id: r.id,
          name: r.display_title || r.name,
          status: r.status,
          conclusion: r.conclusion,
          htmlUrl: r.html_url,
          createdAt: r.created_at,
        });
      }
    }

    const releases: CloudReleaseItem[] = [];
    if (relRes.ok) {
      const list = await relRes.json();
      for (const rel of Array.isArray(list) ? list : []) {
        const assets = rel.assets || [];
        const mp4Assets = assets
          .filter((a: { name: string }) => a.name.endsWith('.mp4'))
          .map((a: { name: string; browser_download_url: string; size: number }) => ({
            name: a.name,
            downloadUrl: a.browser_download_url,
            sizeMb: (a.size / (1024 * 1024)).toFixed(1),
          }));
        const cover = assets.find((a: { name: string }) => a.name.endsWith('.jpg'));
        releases.push({
          tag: rel.tag_name,
          name: rel.name || rel.tag_name,
          publishedAt: rel.published_at,
          htmlUrl: rel.html_url,
          mp4Assets,
          coverUrl: cover?.browser_download_url,
        });
      }
    }

    return { runs, releases };
  } catch {
    return { runs: [], releases: [] };
  }
}
