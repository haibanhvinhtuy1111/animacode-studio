import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Sparkles,
  BookOpen,
  SlidersHorizontal,
  CloudUpload,
  Play,
  Pause,
  RotateCcw,
  Copy,
  Check,
  Download,
  RefreshCw,
  ExternalLink,
  Film,
  Grid,
  Image as ImageIcon,
} from 'lucide-react';
import type {
  AspectRatio,
  CameraShotType,
  CinemaProject,
  CloudDeployConfig,
  EmotionId,
  GestureId,
  Prop3DId,
  RenderEngineId,
  StoryMoodId,
} from './core/types';
import {
  SAMPLE_CINEMA_SCRIPTS,
  buildAiScriptPrompt,
  compileCinemaScript,
} from './core/scriptCompiler';
import { UnifiedCinemaRenderer } from './engines/UnifiedRenderer';
import {
  exportQuickBrowserVideo,
  renderBeatSfx,
  renderStoryBgm,
} from './core/audioEngine';
import {
  dispatchCloudRender,
  fetchCloudRunsAndReleases,
  type CloudReleaseItem,
  type CloudRunInfo,
} from './core/githubCloud';

type NavView = 'anime3d' | 'story2d' | 'nle' | 'cloud';
type PreviewTab = 'live' | 'storyboard' | 'cover';

const CLOUD_CFG_KEY = 'animacode_cloud_cfg_v1';

function loadCloudConfig(): CloudDeployConfig {
  try {
    const raw = localStorage.getItem(CLOUD_CFG_KEY);
    if (raw) return JSON.parse(raw) as CloudDeployConfig;
  } catch {
    // default
  }
  return {
    githubRepo: 'haibanhvinhtuy1111/animacode-studio',
    githubToken: '',
    ttsEngine: 'vieneu',
    quality: '1080p',
    dualAspect: false,
  };
}

export function App() {
  const [nav, setNav] = useState<NavView>('anime3d');
  const [engine, setEngine] = useState<RenderEngineId>('anime3d');
  const [selectedSampleId, setSelectedSampleId] = useState(SAMPLE_CINEMA_SCRIPTS[0].id);
  const [scriptText, setScriptText] = useState(SAMPLE_CINEMA_SCRIPTS[0].script);

  const initialCompile = useMemo(
    () => compileCinemaScript(SAMPLE_CINEMA_SCRIPTS[0].script, { engine: 'anime3d' }),
    []
  );
  const [project, setProject] = useState<CinemaProject>(initialCompile.project);
  const [warnings, setWarnings] = useState(initialCompile.warnings);

  const [previewTab, setPreviewTab] = useState<PreviewTab>('live');
  const [currentTime, setCurrentTime] = useState(2.2);
  const [isPlaying, setIsPlaying] = useState(false);
  const [selectedShotIdx, setSelectedShotIdx] = useState(0);
  const [selectedActorIdx, setSelectedActorIdx] = useState(0);

  const [storyboard, setStoryboard] = useState<
    Array<{ shotId: string; beatIndex: number; timeSec: number; label: string; dataUrl: string }>
  >([]);
  const [coverDataUrl, setCoverDataUrl] = useState<string>('');
  const [isExportingLocal, setIsExportingLocal] = useState(false);
  const [exportPct, setExportPct] = useState(0);
  const [exportStage, setExportStage] = useState('');
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Cloud GitHub Actions state
  const [cloudCfg, setCloudCfg] = useState<CloudDeployConfig>(() => loadCloudConfig());
  const [cloudRuns, setCloudRuns] = useState<CloudRunInfo[]>([]);
  const [cloudReleases, setCloudReleases] = useState<CloudReleaseItem[]>([]);
  const [isDispatchingCloud, setIsDispatchingCloud] = useState(false);
  const [isRefreshingCloud, setIsRefreshingCloud] = useState(false);

  const liveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<UnifiedCinemaRenderer | null>(null);
  const rafRef = useRef<number | null>(null);
  const playWallRef = useRef(0);
  const playOffsetRef = useRef(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioNodesRef = useRef<AudioBufferSourceNode[]>([]);
  const lastSpokenIdRef = useRef<string | null>(null);

  const notify = useCallback((msg: string) => setToast(msg), []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    try {
      localStorage.setItem(CLOUD_CFG_KEY, JSON.stringify(cloudCfg));
    } catch {
      // ignore
    }
  }, [cloudCfg]);

  // Initialize unified WebGL/2D renderer once
  const getRenderer = useCallback(() => {
    if (!rendererRef.current) {
      rendererRef.current = new UnifiedCinemaRenderer(540, 960);
    }
    return rendererRef.current;
  }, []);

  useEffect(() => {
    return () => {
      rendererRef.current?.dispose();
      rendererRef.current = null;
    };
  }, []);

  const drawLiveFrame = useCallback(
    (tSec: number, proj = project) => {
      const target = liveCanvasRef.current;
      if (!target) return;
      const r = getRenderer();
      const w = proj.aspect === '9:16' ? 540 : 960;
      const h = proj.aspect === '9:16' ? 960 : 540;
      if (target.width !== w || target.height !== h) {
        target.width = w;
        target.height = h;
      }
      r.resize(w, h);
      const rendered = r.renderFrame(proj, tSec);
      const ctx = target.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(rendered, 0, 0, w, h);
      }
    },
    [getRenderer, project]
  );

  // Recompile whenever script or engine switches
  const recompile = useCallback(
    (nextScript: string, nextEngine: RenderEngineId, showToast = false) => {
      setIsPlaying(false);
      const { project: compiled, warnings: w } = compileCinemaScript(nextScript, {
        engine: nextEngine,
      });
      setProject(compiled);
      setWarnings(w);
      setSelectedShotIdx(0);
      setSelectedActorIdx(0);
      const previewT = Math.min(compiled.totalDurationSec * 0.15, 2.2);
      setCurrentTime(previewT);
      if (showToast) {
        notify(
          `Đã dựng lại kịch bản (${compiled.shots.length} góc máy · ${compiled.totalDurationSec.toFixed(0)}s)!`
        );
      }
    },
    [notify]
  );

  // Render live canvas frame when paused or project changes
  useEffect(() => {
    if (!isPlaying && (previewTab === 'live' || nav === 'nle')) {
      drawLiveFrame(currentTime, project);
    }
  }, [currentTime, project, isPlaying, previewTab, nav, drawLiveFrame]);

  // Generate Storyboard grid or 3D Cover thumbnail when user opens those tabs
  const rebuildStoryboardAndCover = useCallback(
    (proj = project) => {
      const r = getRenderer();
      setStoryboard(r.generateStoryboardFrames(proj, 15));
      const cw = proj.aspect === '9:16' ? 540 : 960;
      const ch = proj.aspect === '9:16' ? 960 : 540;
      r.resize(cw, ch);
      setCoverDataUrl(r.renderCoverDataUrl(proj, 0.92));
      drawLiveFrame(currentTime, proj);
    },
    [getRenderer, project, currentTime, drawLiveFrame]
  );

  useEffect(() => {
    if (previewTab === 'storyboard' || previewTab === 'cover') {
      rebuildStoryboardAndCover(project);
    }
  }, [previewTab, project, rebuildStoryboardAndCover]);

  const stopPreviewAudio = () => {
    audioNodesRef.current.forEach((n) => {
      try {
        n.stop();
      } catch {
        // ignore
      }
    });
    audioNodesRef.current = [];
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    lastSpokenIdRef.current = null;
  };

  // Real-time 60fps 3D Cinema playback + procedural BGM/SFX + Web Speech preview
  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      stopPreviewAudio();
      return;
    }

    const offset = currentTime >= project.totalDurationSec - 0.08 ? 0 : currentTime;
    playWallRef.current = performance.now();
    playOffsetRef.current = offset;

    try {
      const ctx = audioCtxRef.current || new AudioContext();
      audioCtxRef.current = ctx;
      if (ctx.state === 'suspended') ctx.resume();
      const baseT = ctx.currentTime + 0.03;

      const bgm = renderStoryBgm(ctx, project.mood, project.totalDurationSec + 0.5);
      if (bgm) {
        const src = ctx.createBufferSource();
        const gain = ctx.createGain();
        gain.gain.value = 0.22;
        src.buffer = bgm;
        src.connect(gain).connect(ctx.destination);
        src.start(baseT, offset);
        audioNodesRef.current.push(src);
      }

      project.beats.forEach((b) => {
        if (b.sfx && b.sfx !== 'none' && b.startSec + 1.5 > offset) {
          const sb = renderBeatSfx(ctx, b.sfx);
          if (sb) {
            const src = ctx.createBufferSource();
            src.buffer = sb;
            src.connect(ctx.destination);
            src.start(baseT + Math.max(0, b.startSec - offset), Math.max(0, offset - b.startSec));
            audioNodesRef.current.push(src);
          }
        }
      });
    } catch {
      // autoplay guard
    }

    const tick = () => {
      const elapsed = (performance.now() - playWallRef.current) / 1000;
      const t = playOffsetRef.current + elapsed;
      if (t >= project.totalDurationSec) {
        setCurrentTime(project.totalDurationSec);
        drawLiveFrame(project.totalDurationSec, project);
        setIsPlaying(false);
        return;
      }

      const activeBeat = project.beats.find(
        (b) => t >= b.startSec && t <= b.startSec + b.durationSec
      );
      if (
        activeBeat &&
        activeBeat.id !== lastSpokenIdRef.current &&
        typeof window !== 'undefined' &&
        'speechSynthesis' in window
      ) {
        lastSpokenIdRef.current = activeBeat.id;
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(activeBeat.text);
        u.lang = 'vi-VN';
        u.rate = 1.1;
        window.speechSynthesis.speak(u);
      }

      setCurrentTime(t);
      drawLiveFrame(t, project);
      const sIdx = project.shots.findIndex((s) => t >= s.startSec && t <= s.endSec);
      if (sIdx >= 0) setSelectedShotIdx(sIdx);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      stopPreviewAudio();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying]);

  const handleSelectNav = (target: NavView) => {
    setNav(target);
    if (target === 'anime3d' || target === 'story2d') {
      setEngine(target);
      recompile(scriptText, target);
    }
    if (target === 'cloud') {
      refreshCloudStatus();
    }
  };

  const handlePickSample = (sampleId: string) => {
    const sp = SAMPLE_CINEMA_SCRIPTS.find((s) => s.id === sampleId);
    if (!sp) return;
    setSelectedSampleId(sampleId);
    setScriptText(sp.script);
    recompile(sp.script, engine, true);
  };

  const handleQuickBrowserExport = async () => {
    if (isExportingLocal) return;
    setIsPlaying(false);
    setIsExportingLocal(true);
    setExportPct(2);
    setExportStage('Đang khởi tạo bộ xuất video...');
    try {
      const { blob, ext } = await exportQuickBrowserVideo(project, (pct, stage) => {
        setExportPct(pct);
        setExportStage(stage);
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `animacode-${project.engine}-${Date.now()}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      notify(`Đã xuất thành công video ${project.aspect} (.${ext.toUpperCase()}) ngay trên trình duyệt!`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi xuất video');
    } finally {
      setIsExportingLocal(false);
    }
  };

  const refreshCloudStatus = useCallback(async () => {
    setIsRefreshingCloud(true);
    try {
      const { runs, releases } = await fetchCloudRunsAndReleases(cloudCfg);
      setCloudRuns(runs);
      setCloudReleases(releases);
    } finally {
      setIsRefreshingCloud(false);
    }
  }, [cloudCfg]);

  const handleTriggerCloudRender = async () => {
    setIsDispatchingCloud(true);
    try {
      const res = await dispatchCloudRender(project, cloudCfg);
      if (res.ok) {
        notify(
          `Đã gửi lệnh dựng phim 1080p lên 20 máy GitHub Actions (mã ${res.jobId})! Tắt máy vẫn dựng tiếp.`
        );
        setNav('cloud');
        setTimeout(() => refreshCloudStatus(), 2500);
      } else {
        notify(res.error || 'Chưa gửi được lệnh dựng lên GitHub Actions.');
        setNav('cloud');
      }
    } finally {
      setIsDispatchingCloud(false);
    }
  };

  // NLE shot / actor mutation helpers
  const activeShot = project.shots[selectedShotIdx] || project.shots[0];
  const activeActor = activeShot?.actors[selectedActorIdx] || activeShot?.actors[0];

  const updateShot = (idx: number, patch: Partial<typeof activeShot>) => {
    const nextShots = project.shots.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    setProject({ ...project, shots: nextShots, updatedAt: Date.now() });
  };

  const updateActorInShot = (
    shotIdx: number,
    actorIdx: number,
    patch: Partial<NonNullable<typeof activeActor>>
  ) => {
    const nextShots = project.shots.map((s, si) => {
      if (si !== shotIdx) return s;
      return {
        ...s,
        actors: s.actors.map((a, ai) => (ai === actorIdx ? { ...a, ...patch } : a)),
      };
    });
    setProject({ ...project, shots: nextShots, updatedAt: Date.now() });
  };

  const wordCount = useMemo(
    () => project.beats.reduce((sum, b) => sum + b.text.split(/\s+/).filter(Boolean).length, 0),
    [project.beats]
  );

  return (
    <div className="app-layout">
      {/* Left Dark Studio Sidebar (clean kenhgt247-inspired navigation) */}
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-badge">AC</div>
          <div>
            <div className="brand-name">AnimaCode</div>
            <span className="brand-tag">Xưởng Phim Thuần Code</span>
          </div>
        </div>

        <button
          id="nav-anime3d"
          className={`nav-item ${nav === 'anime3d' ? 'active' : ''}`}
          onClick={() => handleSelectNav('anime3d')}
        >
          <Sparkles size={17} />
          <div>
            <div className="nav-item-title">Anime 3D</div>
            <span className="nav-item-sub">Three.js Cel-Shading</span>
          </div>
        </button>

        <button
          id="nav-story2d"
          className={`nav-item ${nav === 'story2d' ? 'active' : ''}`}
          onClick={() => handleSelectNav('story2d')}
        >
          <BookOpen size={17} />
          <div>
            <div className="nav-item-title">Kể Chuyện 2D</div>
            <span className="nav-item-sub">Engine lõi chung 2D</span>
          </div>
        </button>

        <button
          id="nav-nle"
          className={`nav-item ${nav === 'nle' ? 'active' : ''}`}
          onClick={() => handleSelectNav('nle')}
        >
          <SlidersHorizontal size={17} />
          <div>
            <div className="nav-item-title">Studio NLE</div>
            <span className="nav-item-sub">Timeline & Code Motion</span>
          </div>
        </button>

        <button
          id="nav-cloud"
          className={`nav-item ${nav === 'cloud' ? 'active' : ''}`}
          onClick={() => handleSelectNav('cloud')}
        >
          <CloudUpload size={17} />
          <div>
            <div className="nav-item-title">Dựng Cloud 0đ</div>
            <span className="nav-item-sub">GitHub Actions 20 luồng</span>
          </div>
        </button>

        <div className="sidebar-foot">
          <div>
            <strong>Lõi công nghệ:</strong>
          </div>
          <div>Three.js 3D Toon · Viseme TV · VieNeu-TTS + Whisper · Playwright + FFmpeg (0đ)</div>
        </div>
      </aside>

      {/* Main Content Area */}
      {nav === 'nle' ? (
        <main className="nle-shell">
          <div className="nle-top">
            <div className="row">
              <strong>{project.title}</strong>
              <span className="tag mono" style={{ background: '#1e2536', color: '#93c5fd' }}>
                {project.engine === 'anime3d' ? 'ENGINE: ANIME 3D' : 'ENGINE: STORY 2D'} ·{' '}
                {project.aspect}
              </span>
            </div>
            <div className="row">
              <button
                className="btn btn-sm"
                style={{ background: '#1e2536', color: '#e2e8f0', borderColor: '#334155' }}
                onClick={() => {
                  const nextEng = project.engine === 'anime3d' ? 'story2d' : 'anime3d';
                  setEngine(nextEng);
                  setProject({ ...project, engine: nextEng });
                }}
              >
                Đổi Engine ({project.engine === 'anime3d' ? '3D → 2D' : '2D → 3D'})
              </button>
              <button
                className="btn btn-sm btn-primary"
                disabled={isDispatchingCloud}
                onClick={handleTriggerCloudRender}
              >
                <CloudUpload size={14} />
                Dựng 1080p Cloud (20 luồng)
              </button>
            </div>
          </div>

          <div className="nle-mid">
            <div className="nle-stage">
              <div
                className="cinema-canvas-holder"
                style={{
                  width: project.aspect === '9:16' ? 270 : 'min(100%, 640px)',
                  aspectRatio: project.aspect === '9:16' ? '9 / 16' : '16 / 9',
                }}
              >
                <canvas ref={liveCanvasRef} width={540} height={960} />
              </div>

              <div className="row" style={{ gap: 10 }}>
                <button
                  id="nle-btn-play"
                  className="btn btn-sm btn-cobalt"
                  onClick={() => setIsPlaying((v) => !v)}
                >
                  {isPlaying ? <Pause size={14} /> : <Play size={14} />}
                  {isPlaying ? 'Dừng' : 'Phát 3D'}
                </button>
                <button
                  className="btn btn-sm"
                  style={{ background: '#1e2536', color: '#e2e8f0', borderColor: '#334155' }}
                  onClick={() => {
                    setIsPlaying(false);
                    setCurrentTime(0);
                  }}
                >
                  <RotateCcw size={13} />
                </button>
                <span className="mono" style={{ fontSize: 12, color: '#cbd5e1' }}>
                  {currentTime.toFixed(2)}s / {project.totalDurationSec.toFixed(2)}s · Shot #
                  {selectedShotIdx + 1}/{project.shots.length}
                </span>
              </div>
            </div>

            {/* Right NLE Inspector: Camera Angle, Actor Emotion/Gesture/Prop & Pure Code Motion */}
            <aside className="nle-inspector">
              <strong style={{ fontSize: 14 }}>
                Đạo diễn Shot #{selectedShotIdx + 1} · {activeShot?.envId}
              </strong>

              {activeShot && (
                <>
                  <div>
                    <div style={{ fontSize: 11.5, color: '#94a3b8', marginBottom: 4 }}>
                      Góc máy 3D (Auto-Director)
                    </div>
                    <select
                      className="nle-select"
                      value={activeShot.cameraType}
                      onChange={(e) =>
                        updateShot(selectedShotIdx, {
                          cameraType: e.target.value as CameraShotType,
                        })
                      }
                    >
                      <option value="wide">Toàn cảnh (Wide Establishing)</option>
                      <option value="two-shot">Trung cảnh 2 vai (Two-Shot)</option>
                      <option value="closeup">Cận mặt người nói (Close-Up)</option>
                      <option value="low-hero">Góc thấp điện ảnh (Low Hero)</option>
                    </select>
                  </div>

                  {activeShot.actors.length > 0 && (
                    <div>
                      <div style={{ fontSize: 11.5, color: '#94a3b8', marginBottom: 4 }}>
                        Chọn nhân vật trong Shot này
                      </div>
                      <div className="row" style={{ flexWrap: 'wrap' }}>
                        {activeShot.actors.map((ac, ai) => {
                          const sp = project.characters.find((c) => c.id === ac.characterId);
                          return (
                            <button
                              key={ac.characterId}
                              className={`btn btn-sm ${
                                selectedActorIdx === ai ? 'btn-cobalt' : ''
                              }`}
                              style={
                                selectedActorIdx !== ai
                                  ? { background: '#1e2536', color: '#e2e8f0', borderColor: '#334155' }
                                  : undefined
                              }
                              onClick={() => setSelectedActorIdx(ai)}
                            >
                              {sp?.name || ac.characterId}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {activeActor && (
                    <>
                      <div className="grid-2">
                        <div>
                          <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 3 }}>
                            Cảm xúc khuôn mặt
                          </div>
                          <select
                            className="nle-select"
                            value={activeActor.emotion}
                            onChange={(e) =>
                              updateActorInShot(selectedShotIdx, selectedActorIdx, {
                                emotion: e.target.value as EmotionId,
                              })
                            }
                          >
                            <option value="neutral">Tự nhiên</option>
                            <option value="happy">Cười rạng rỡ</option>
                            <option value="serene">Hiền từ</option>
                            <option value="worried">Lo lắng</option>
                            <option value="sad">Buồn</option>
                            <option value="cry">Khóc rơi lệ</option>
                            <option value="shock">Sốc / Hoảng hốt</option>
                            <option value="surprised">Ngạc nhiên</option>
                            <option value="angry">Giận dữ</option>
                            <option value="smug">Vênh váo</option>
                          </select>
                        </div>

                        <div>
                          <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 3 }}>
                            Cử chỉ 17 khớp 3D
                          </div>
                          <select
                            className="nle-select"
                            value={activeActor.gesture}
                            onChange={(e) =>
                              updateActorInShot(selectedShotIdx, selectedActorIdx, {
                                gesture: e.target.value as GestureId,
                              })
                            }
                          >
                            <option value="idle">Đứng tự nhiên</option>
                            <option value="wave">Vẫy tay chào</option>
                            <option value="point">Chỉ tay</option>
                            <option value="cast-magic">Giơ tay làm phép</option>
                            <option value="think">Chống cằm suy nghĩ</option>
                            <option value="call-phone">Nghe điện thoại</option>
                            <option value="head-hold">Ôm đầu hốt hoảng</option>
                            <option value="kneel">Quỳ xuống</option>
                            <option value="walk">Đi bộ</option>
                            <option value="hold-prop">Cầm đạo cụ</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid-2">
                        <div>
                          <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 3 }}>
                            Đạo cụ 3D cầm tay
                          </div>
                          <select
                            className="nle-select"
                            value={activeActor.prop}
                            onChange={(e) =>
                              updateActorInShot(selectedShotIdx, selectedActorIdx, {
                                prop: e.target.value as Prop3DId,
                              })
                            }
                          >
                            <option value="none">Không cầm</option>
                            <option value="golden-axe">Rìu vàng phát sáng</option>
                            <option value="iron-axe">Rìu sắt</option>
                            <option value="magic-orb">Quả cầu phép màu</option>
                            <option value="phone">Điện thoại</option>
                            <option value="rice-bowl">Bát cơm nóng</option>
                            <option value="scroll">Cuộn sách cổ</option>
                            <option value="silver-ingot">Bạc lượng</option>
                            <option value="lantern">Đèn lồng đỏ</option>
                          </select>
                        </div>

                        <div>
                          <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 3 }}>
                            Hiệu ứng Motion Code
                          </div>
                          <select
                            className="nle-select"
                            value={activeActor.motionPreset || 'none'}
                            onChange={(e) =>
                              updateActorInShot(selectedShotIdx, selectedActorIdx, {
                                motionPreset: e.target.value as typeof activeActor.motionPreset,
                              })
                            }
                          >
                            <option value="none">Tự nhiên</option>
                            <option value="drop-crack">Đáp từ trời + Nứt đất</option>
                            <option value="float-aura">Bay lơ lửng + Hào quang</option>
                            <option value="walk-in">Bước vào khung</option>
                            <option value="shake-shock">Rung chấn hoảng hốt</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 3 }}>
                          Vị trí X trong không gian 3D ({activeActor.x.toFixed(2)}m)
                        </div>
                        <input
                          type="range"
                          min={-1.8}
                          max={1.8}
                          step={0.05}
                          style={{ width: '100%', accentColor: '#3b82f6' }}
                          value={activeActor.x}
                          onChange={(e) =>
                            updateActorInShot(selectedShotIdx, selectedActorIdx, {
                              x: Number(e.target.value),
                            })
                          }
                        />
                      </div>

                      <div>
                        <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 4 }}>
                          Mã Motion JS trực tiếp cho lớp này (60fps)
                        </div>
                        <textarea
                          className="nle-textarea mono"
                          style={{ minHeight: 82, fontSize: 11.5, color: '#86efac' }}
                          placeholder={`// Ví dụ:\nstate.dy = Math.sin(gt * 3) * 0.14;\nstate.showAura = true;`}
                          value={activeActor.motionCode || ''}
                          onChange={(e) =>
                            updateActorInShot(selectedShotIdx, selectedActorIdx, {
                              motionCode: e.target.value,
                            })
                          }
                        />
                      </div>
                    </>
                  )}
                </>
              )}
            </aside>
          </div>

          {/* Multi-track NLE Timeline Strip */}
          <section className="nle-timeline" aria-label="Dòng thời gian đa rãnh">
            <div className="nle-track">
              <span className="nle-track-name">Góc máy 3D</span>
              <div className="nle-track-bar">
                {project.shots.map((sh, i) => (
                  <button
                    key={sh.id}
                    className={`nle-clip ${selectedShotIdx === i ? 'selected' : ''}`}
                    style={{ background: '#5b4628', minWidth: 96 }}
                    onClick={() => {
                      setIsPlaying(false);
                      setSelectedShotIdx(i);
                      setSelectedActorIdx(0);
                      setCurrentTime(Number((sh.startSec + (sh.endSec - sh.startSec) * 0.45).toFixed(2)));
                    }}
                  >
                    #{i + 1} · {sh.envId} ({sh.cameraType})
                  </button>
                ))}
              </div>
            </div>

            <div className="nle-track">
              <span className="nle-track-name">Giọng đọc (Beat)</span>
              <div className="nle-track-bar">
                {project.beats.map((b, i) => (
                  <button
                    key={b.id}
                    className={`nle-clip ${selectedShotIdx === i ? 'selected' : ''}`}
                    style={{ background: '#26344b', minWidth: 118 }}
                    onClick={() => {
                      setIsPlaying(false);
                      setSelectedShotIdx(i);
                      setCurrentTime(Number((b.startSec + 0.35).toFixed(2)));
                    }}
                  >
                    {b.id} · {b.speakerName}: {b.text.slice(0, 16)}…
                  </button>
                ))}
              </div>
            </div>

            <div className="nle-track">
              <span className="nle-track-name">SFX & Nhạc</span>
              <div className="nle-track-bar">
                <span className="nle-clip" style={{ background: '#16533e' }}>
                  ♪ Nhạc nền: {project.mood} ({project.totalDurationSec.toFixed(0)}s)
                </span>
                {project.beats
                  .filter((b) => b.sfx && b.sfx !== 'none')
                  .map((b) => (
                    <span
                      key={`sfx-${b.id}`}
                      className="nle-clip"
                      style={{ background: '#1d4ed8' }}
                    >
                      ♪ {b.sfx} @ {b.startSec.toFixed(1)}s
                    </span>
                  ))}
              </div>
            </div>
          </section>
        </main>
      ) : nav === 'cloud' ? (
        <main className="quick-main">
          <div style={{ marginBottom: 16 }}>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>
              Dựng Phim 1080p Trên Cloud — GitHub Actions 20 Máy Song Song (0đ)
            </h1>
            <p style={{ margin: '4px 0 0', color: 'var(--ink-secondary)' }}>
              Đúng kiến trúc render 0đ của kenhgt247/video: VieNeu-TTS (15+ giọng miền Bắc) + Whisper lọc giọng rõ chữ nhất + 20 máy chạy Playwright Mesa 3D + FFmpeg CRF 20 → lưu thẳng lên GitHub Releases.
            </p>
          </div>

          <div className="cloud-grid">
            <div className="step-card">
              <div className="step-head">
                <span className="step-num">1</span>
                <h2 className="step-title">Kết nối cụm dựng GitHub Actions</h2>
              </div>

              <div className="col">
                <label style={{ fontSize: 12, fontWeight: 700 }}>
                  Kho GitHub công khai (Public Repo)
                  <input
                    className="input mono"
                    style={{ marginTop: 4 }}
                    value={cloudCfg.githubRepo}
                    onChange={(e) => setCloudCfg({ ...cloudCfg, githubRepo: e.target.value })}
                  />
                </label>

                <label style={{ fontSize: 12, fontWeight: 700 }}>
                  GitHub Fine-grained PAT (quyền Actions & Contents — chỉ lưu trên trình duyệt của bạn)
                  <input
                    type="password"
                    className="input mono"
                    style={{ marginTop: 4 }}
                    placeholder="github_pat_..."
                    value={cloudCfg.githubToken}
                    onChange={(e) => setCloudCfg({ ...cloudCfg, githubToken: e.target.value })}
                  />
                </label>

                <div className="grid-2">
                  <label style={{ fontSize: 12, fontWeight: 700 }}>
                    Bộ giọng đọc tiếng Việt
                    <select
                      className="select"
                      style={{ marginTop: 4 }}
                      value={cloudCfg.ttsEngine}
                      onChange={(e) =>
                        setCloudCfg({
                          ...cloudCfg,
                          ttsEngine: e.target.value as 'vieneu' | 'edge',
                        })
                      }
                    >
                      <option value="vieneu">VieNeu-TTS + Whisper (15 giọng Bắc chuẩn)</option>
                      <option value="edge">Edge-TTS Neural (Dựng siêu nhanh ~2 phút)</option>
                    </select>
                  </label>

                  <label style={{ fontSize: 12, fontWeight: 700 }}>
                    Độ phân giải đầu ra
                    <select
                      className="select"
                      style={{ marginTop: 4 }}
                      value={cloudCfg.quality}
                      onChange={(e) =>
                        setCloudCfg({
                          ...cloudCfg,
                          quality: e.target.value as '720p' | '1080p',
                        })
                      }
                    >
                      <option value="1080p">Full HD 1080p (CRF 20 bt709)</option>
                      <option value="720p">HD 720p (Nhanh hơn 2 lần)</option>
                    </select>
                  </label>
                </div>

                <label className="row" style={{ fontSize: 12.5, fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    checked={cloudCfg.dualAspect}
                    onChange={(e) => setCloudCfg({ ...cloudCfg, dualAspect: e.target.checked })}
                  />
                  Xuất cùng lúc cả 2 khung hình (9:16 Dọc TikTok + 16:9 Ngang YouTube) chung 1 bản thu giọng
                </label>

                <div className="row">
                  <button
                    id="btn-cloud-dispatch"
                    className="btn btn-primary"
                    style={{ flex: 1 }}
                    disabled={isDispatchingCloud}
                    onClick={handleTriggerCloudRender}
                  >
                    <CloudUpload size={15} />
                    {isDispatchingCloud
                      ? 'Đang gửi lên 20 máy GitHub...'
                      : `Dựng phim "${project.title.slice(0, 22)}" trên Cloud`}
                  </button>
                  <button
                    className="btn"
                    disabled={isRefreshingCloud}
                    onClick={refreshCloudStatus}
                  >
                    <RefreshCw size={14} />
                    Tải lại
                  </button>
                </div>
              </div>
            </div>

            <div className="step-card">
              <div className="step-head">
                <span className="step-num">2</span>
                <h2 className="step-title">Tiến độ & Kho Video MP4 (GitHub Releases)</h2>
              </div>

              {cloudRuns.length > 0 && (
                <div className="col" style={{ gap: 6 }}>
                  <strong style={{ fontSize: 12.5 }}>Lượt dựng gần nhất:</strong>
                  {cloudRuns.slice(0, 4).map((r) => (
                    <div
                      key={r.id}
                      className="row-between"
                      style={{
                        padding: '8px 10px',
                        background: '#f8f6f2',
                        borderRadius: 9,
                        fontSize: 12,
                      }}
                    >
                      <span style={{ fontWeight: 700 }}>{r.name}</span>
                      <div className="row">
                        <span className="tag">{r.conclusion || r.status}</span>
                        <a
                          href={r.htmlUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-sm"
                          style={{ textDecoration: 'none' }}
                        >
                          <ExternalLink size={12} />
                          Log
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="col" style={{ gap: 8 }}>
                <strong style={{ fontSize: 12.5 }}>Video thành phẩm đã dựng:</strong>
                {cloudReleases.length === 0 ? (
                  <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                    Chưa có phim nào trong GitHub Releases của kho <code>{cloudCfg.githubRepo}</code>. Bấm nút dựng bên trái (hoặc chạy trực tiếp trong tab Actions của GitHub) để xuất bộ MP4 1080p đầu tiên!
                  </p>
                ) : (
                  cloudReleases.map((rel) => (
                    <div
                      key={rel.tag}
                      style={{
                        border: '1px solid var(--line)',
                        borderRadius: 11,
                        padding: 10,
                        display: 'flex',
                        gap: 10,
                        alignItems: 'center',
                      }}
                    >
                      {rel.coverUrl && (
                        <img
                          src={rel.coverUrl}
                          alt={rel.name}
                          style={{ width: 52, height: 84, objectFit: 'cover', borderRadius: 7 }}
                        />
                      )}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 700, fontSize: 13 }}>{rel.name}</div>
                        <div className="row" style={{ marginTop: 6, flexWrap: 'wrap' }}>
                          {rel.mp4Assets.map((a) => (
                            <a
                              key={a.name}
                              href={a.downloadUrl}
                              className="btn btn-sm btn-primary"
                              style={{ textDecoration: 'none' }}
                            >
                              <Download size={12} />
                              {a.name} ({a.sizeMb} MB)
                            </a>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </main>
      ) : (
        /* 3-Step Quick Studio (inspired by kenhgt247/trang_web.jpg + Live 3D WebGL Cinema!) */
        <main className="quick-main">
          <div className="quick-grid">
            {/* Column 1: Choose Style, Sample Scripts & AI Prompt */}
            <section className="step-card">
              <div className="step-head">
                <span className="step-num">1</span>
                <h1 className="step-title">
                  {engine === 'anime3d' ? 'Bạn muốn làm phim 3D gì?' : 'Phim Kể Chuyện 2D'}
                </h1>
              </div>
              <p className="step-desc">
                Cảnh 3D, nhân vật có xương 17 khớp, biểu cảm và khẩu hình Viseme tiếng Việt đều vẽ hoàn toàn bằng code.
              </p>

              <div className="col" style={{ gap: 8 }}>
                {SAMPLE_CINEMA_SCRIPTS.map((sp) => (
                  <button
                    key={sp.id}
                    id={`sample-${sp.id}`}
                    className={`sample-option ${selectedSampleId === sp.id ? 'active' : ''}`}
                    onClick={() => handlePickSample(sp.id)}
                  >
                    <div className="sample-option-title">{sp.title}</div>
                    <div className="sample-option-sub">{sp.subtitle}</div>
                  </button>
                ))}
              </div>

              <div className="grid-2" style={{ marginTop: 4 }}>
                <label style={{ fontSize: 12, fontWeight: 700 }}>
                  Khung hình
                  <select
                    id="select-aspect"
                    className="select"
                    style={{ marginTop: 4 }}
                    value={project.aspect}
                    onChange={(e) => {
                      const nextAsp = e.target.value as AspectRatio;
                      const updatedScript = /^KHUNG\s*:.*$/im.test(scriptText)
                        ? scriptText.replace(/^KHUNG\s*:.*$/im, `KHUNG: ${nextAsp}`)
                        : `KHUNG: ${nextAsp}\n${scriptText}`;
                      setScriptText(updatedScript);
                      recompile(updatedScript, engine, true);
                    }}
                  >
                    <option value="9:16">9:16 Dọc</option>
                    <option value="16:9">16:9 Ngang</option>
                  </select>
                </label>

                <label style={{ fontSize: 12, fontWeight: 700 }}>
                  Nhạc nền
                  <select
                    className="select"
                    style={{ marginTop: 4 }}
                    value={project.mood}
                    onChange={(e) => {
                      const nextMood = e.target.value as StoryMoodId;
                      setProject({ ...project, mood: nextMood });
                    }}
                  >
                    <option value="co-tich">Cổ tích</option>
                    <option value="nhe-nhang">Nhẹ nhàng</option>
                    <option value="vui-tuoi">Vui tươi</option>
                    <option value="kich-tinh">Kịch tính</option>
                    <option value="none">Không nhạc</option>
                  </select>
                </label>
              </div>

              <button
                id="btn-copy-ai-prompt"
                className="btn btn-primary btn-full"
                onClick={() => {
                  navigator.clipboard.writeText(buildAiScriptPrompt()).catch(() => undefined);
                  setCopiedPrompt(true);
                  setTimeout(() => setCopiedPrompt(false), 1800);
                  notify('Đã chép câu lệnh viết kịch bản chuẩn — dán vào ChatGPT hoặc Gemini!');
                }}
              >
                {copiedPrompt ? <Check size={15} /> : <Copy size={15} />}
                {copiedPrompt ? 'Đã chép câu lệnh!' : 'Chép câu lệnh viết phim cho AI'}
              </button>
            </section>

            {/* Column 2: Paste Vietnamese Script & Live Syntax Linter */}
            <section className="step-card">
              <div className="step-head">
                <span className="step-num">2</span>
                <h2 className="step-title">Dán kịch bản chữ</h2>
              </div>
              <p className="step-desc">
                Sửa lời thoại, cảnh hoặc cử chỉ rồi bấm cập nhật — phần mềm báo ngay dòng nào chưa hiểu.
              </p>

              <div className="row">
                <button
                  id="btn-compile-now"
                  className="btn btn-dark btn-sm"
                  style={{ flex: 1 }}
                  onClick={() => recompile(scriptText, engine, true)}
                >
                  <Sparkles size={14} />
                  Vẽ thử từ kịch bản
                </button>
                <button
                  className="btn btn-sm"
                  onClick={() => {
                    setScriptText('');
                  }}
                >
                  Xóa hết
                </button>
                <button
                  className="btn btn-sm"
                  onClick={() => setNav('nle')}
                >
                  Mở NLE ↗
                </button>
              </div>

              <textarea
                id="main-script-box"
                className="script-box"
                value={scriptText}
                onChange={(e) => setScriptText(e.target.value)}
                spellCheck={false}
              />

              <div className="row-between" style={{ fontSize: 12, fontWeight: 700 }}>
                <span>
                  {
                    new Set(project.shots.flatMap((s) => s.actors.map((a) => a.characterId))).size
                  }{' '}
                  vai · {project.shots.length} góc máy · {wordCount} chữ
                </span>
                <span className="tag tag-emerald mono">
                  Khoảng {Math.floor(Math.round(project.totalDurationSec) / 60)}:
                  {String(Math.round(project.totalDurationSec) % 60).padStart(2, '0')}
                </span>
              </div>

              {warnings.length > 0 && (
                <div className="warn-box">
                  {warnings.slice(0, 4).map((w, i) => (
                    <div key={i}>
                      • Dòng {w.line}: {w.message}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Column 3: Live 3D WebGL Cinema + Storyboard Grid + Cover + Render */}
            <section className="step-card">
              <div className="step-head">
                <span className="step-num">3</span>
                <h2 className="step-title">Xem trước 3D & Dựng phim</h2>
              </div>

              <div className="preview-tabs" role="tablist">
                <button
                  id="tab-preview-live"
                  role="tab"
                  aria-selected={previewTab === 'live'}
                  className={`preview-tab ${previewTab === 'live' ? 'active' : ''}`}
                  onClick={() => setPreviewTab('live')}
                >
                  <Film size={13} style={{ verticalAlign: -2, marginRight: 4 }} />
                  Phim 3D Live
                </button>
                <button
                  id="tab-preview-storyboard"
                  role="tab"
                  aria-selected={previewTab === 'storyboard'}
                  className={`preview-tab ${previewTab === 'storyboard' ? 'active' : ''}`}
                  onClick={() => setPreviewTab('storyboard')}
                >
                  <Grid size={13} style={{ verticalAlign: -2, marginRight: 4 }} />
                  Lưới góc máy
                </button>
                <button
                  id="tab-preview-cover"
                  role="tab"
                  aria-selected={previewTab === 'cover'}
                  className={`preview-tab ${previewTab === 'cover' ? 'active' : ''}`}
                  onClick={() => setPreviewTab('cover')}
                >
                  <ImageIcon size={13} style={{ verticalAlign: -2, marginRight: 4 }} />
                  Ảnh bìa 3D
                </button>
              </div>

              {previewTab === 'live' && (
                <div className="cinema-box">
                  <div
                    className="cinema-canvas-holder"
                    style={{
                      width: project.aspect === '9:16' ? 248 : '100%',
                      aspectRatio: project.aspect === '9:16' ? '9 / 16' : '16 / 9',
                    }}
                  >
                    <canvas ref={liveCanvasRef} width={540} height={960} />
                  </div>

                  <div className="row-between" style={{ width: '100%' }}>
                    <div className="row">
                      <button
                        id="btn-live-play"
                        className="btn btn-sm btn-primary"
                        onClick={() => setIsPlaying((v) => !v)}
                      >
                        {isPlaying ? <Pause size={13} /> : <Play size={13} />}
                        {isPlaying ? 'Tạm dừng' : 'Phát thử'}
                      </button>
                      <button
                        className="btn btn-sm"
                        style={{ background: '#1e2028', color: '#fff', borderColor: '#323645' }}
                        onClick={() => {
                          setIsPlaying(false);
                          setCurrentTime(0);
                        }}
                      >
                        <RotateCcw size={13} />
                      </button>
                    </div>
                    <span className="mono" style={{ color: '#e4e4e7', fontSize: 12 }}>
                      {currentTime.toFixed(1)}s / {project.totalDurationSec.toFixed(1)}s
                    </span>
                  </div>

                  <input
                    type="range"
                    min={0}
                    max={project.totalDurationSec}
                    step={0.05}
                    style={{ width: '100%', accentColor: '#e11d48' }}
                    value={currentTime}
                    onChange={(e) => {
                      setIsPlaying(false);
                      setCurrentTime(Number(e.target.value));
                    }}
                  />
                </div>
              )}

              {previewTab === 'storyboard' && (
                <div className="storyboard-grid">
                  {storyboard.map((tile) => (
                    <button
                      key={tile.shotId}
                      className="storyboard-tile"
                      onClick={() => {
                        setCurrentTime(tile.timeSec);
                        setPreviewTab('live');
                      }}
                    >
                      <img src={tile.dataUrl} alt={tile.label} />
                      <div className="storyboard-cap">{tile.label}</div>
                    </button>
                  ))}
                </div>
              )}

              {previewTab === 'cover' && coverDataUrl && (
                <div className="cinema-box">
                  <img
                    src={coverDataUrl}
                    alt="Ảnh bìa 3D tự động"
                    style={{
                      width: project.aspect === '9:16' ? 248 : '100%',
                      borderRadius: 12,
                      display: 'block',
                    }}
                  />
                  <a
                    href={coverDataUrl}
                    download={`bia-${project.id}.jpg`}
                    className="btn btn-sm btn-primary"
                    style={{ textDecoration: 'none' }}
                  >
                    <Download size={13} />
                    Tải ảnh bìa 3D (.JPG)
                  </a>
                </div>
              )}

              <div className="col" style={{ gap: 8 }}>
                <button
                  id="btn-render-cloud-main"
                  className="btn btn-primary btn-full"
                  disabled={isDispatchingCloud}
                  onClick={handleTriggerCloudRender}
                >
                  <CloudUpload size={16} />
                  Dựng phim 1080p trên Cloud (GitHub Actions 0đ)
                </button>

                <button
                  id="btn-render-browser-quick"
                  className="btn btn-dark btn-full"
                  disabled={isExportingLocal}
                  onClick={handleQuickBrowserExport}
                >
                  <Download size={15} />
                  {isExportingLocal
                    ? `${exportStage} (${exportPct}%)`
                    : 'Xuất nhanh ngay trên trình duyệt (0đ)'}
                </button>
              </div>
            </section>
          </div>
        </main>
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
