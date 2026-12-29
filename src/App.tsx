import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  CloudUpload,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Film,
  Grid,
  Image as ImageIcon,
  KeyRound,
  Loader2,
  Mic,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import type {
  AspectRatio,
  CameraMotionType,
  CameraShotType,
  CharacterSpec,
  CinemaProject,
  CloudDeployConfig,
  EmotionId,
  GestureId,
  Prop3DId,
  RenderEngineId,
  StoryMoodId,
  WeatherEffectId,
} from './core/types';
import {
  buildAiScriptPrompt,
  compileCinemaScript,
  SAMPLE_CINEMA_SCRIPTS,
} from './core/scriptCompiler';
import { exportQuickBrowserVideo, renderBeatSfx, renderStoryBgm } from './core/audioEngine';
import {
  dispatchCloudRender,
  fetchCloudRunsAndReleases,
  type CloudReleaseItem,
  type CloudRunInfo,
} from './core/githubCloud';
import {
  checkServerAiStatus,
  generateCharacterCodeWithAi,
  generateFullFilmWithAi,
  synthesizeProjectExpressiveVoices,
  type GeneratedBeatVoice,
} from './core/aiStudio';
import { UnifiedCinemaRenderer } from './engines/UnifiedRenderer';

type NavView = 'anime3d' | 'story2d' | 'nle' | 'cloud';
type PreviewTab = 'live' | 'storyboard' | 'cover';
type MobileTab = 'preview' | 'script' | 'nle' | 'cloud';

const QUICK_AI_IDEAS = [
  'Cô bé bán diêm đêm đông Hà Nội tuyết rơi, bà ngoại hiền hậu xuất hiện ấm áp',
  'Kiếm sĩ áo choàng đỏ tóc trắng giữa rừng hoa anh đào cứu chú mèo nhỏ',
  'Chàng trai trẻ làm thêm đêm mưa ở xứ người gọi điện về hỏi thăm mẹ ở quê',
  'Cậu bé nghèo nhặt được chiếc đèn lồng phép màu trong đêm hội chợ quê',
];

const WEATHER_OPTIONS: Array<{ id: WeatherEffectId; label: string }> = [
  { id: 'auto', label: 'Tự động' },
  { id: 'sakura', label: 'Hoa anh đào' },
  { id: 'snow', label: 'Tuyết rơi' },
  { id: 'rain', label: 'Mưa đêm' },
  { id: 'fireflies', label: 'Đom đóm' },
  { id: 'embers', label: 'Đốm lửa' },
  { id: 'none', label: 'Tắt hạt' },
];

const CAMERA_MOTION_OPTIONS: Array<{ id: CameraMotionType; label: string }> = [
  { id: 'dolly', label: 'Đẩy máy mượt (Dolly)' },
  { id: 'pan', label: 'Lia ngang (Pan)' },
  { id: 'orbit', label: 'Xoay cung (Orbit)' },
  { id: 'crane', label: 'Cần cẩu lên xuống (Crane)' },
  { id: 'handheld', label: 'Cầm tay điện ảnh (Handheld)' },
];

const CLOUD_STORAGE_KEY = 'animacode_cloud_cfg_v2';
const GEMINI_STORAGE_KEY = 'animacode_gemini_key_v2';

function loadCloudCfg(): CloudDeployConfig {
  try {
    const raw = localStorage.getItem(CLOUD_STORAGE_KEY);
    if (raw) {
      return {
        githubRepo: 'haibanhvinhtuy1111/animacode-studio',
        githubToken: '',
        ttsEngine: 'vieneu',
        voiceCloneUrl: '',
        quality: '1080p',
        dualAspect: false,
        ...JSON.parse(raw),
      };
    }
  } catch {
    // ignore
  }
  return {
    githubRepo: 'haibanhvinhtuy1111/animacode-studio',
    githubToken: '',
    ttsEngine: 'vieneu',
    voiceCloneUrl: '',
    quality: '1080p',
    dualAspect: false,
  };
}

function loadGeminiKey(): string {
  try {
    return localStorage.getItem(GEMINI_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function App() {
  const [nav, setNav] = useState<NavView>('anime3d');
  const [mobileTab, setMobileTab] = useState<MobileTab>('preview');
  const [engine, setEngine] = useState<RenderEngineId>('anime3d');
  const [previewTab, setPreviewTab] = useState<PreviewTab>('live');

  const [selectedSampleId, setSelectedSampleId] = useState(SAMPLE_CINEMA_SCRIPTS[0].id);
  const [scriptText, setScriptText] = useState(SAMPLE_CINEMA_SCRIPTS[0].script);

  const initialCompile = useMemo(
    () => compileCinemaScript(SAMPLE_CINEMA_SCRIPTS[0].script, { engine: 'anime3d' }),
    []
  );
  const [project, setProject] = useState<CinemaProject>(initialCompile.project);
  const [warnings, setWarnings] = useState(initialCompile.warnings);
  const [customCharacters, setCustomCharacters] = useState<CharacterSpec[]>([]);
  const [customSceneCode, setCustomSceneCode] = useState('');
  const [voiceDirections, setVoiceDirections] = useState<string[]>([]);

  // Autonomous AI Director & Gemini Expressive TTS state
  const [aiIdea, setAiIdea] = useState('');
  const [isAiDirecting, setIsAiDirecting] = useState(false);
  const [aiStageText, setAiStageText] = useState('');
  const [hasServerKey, setHasServerKey] = useState(false);
  const [geminiKey, setGeminiKey] = useState<string>(loadGeminiKey);
  const [showKeyModal, setShowKeyModal] = useState(false);

  // Real generated expressive WAV voices (replaces robotic speechSynthesis!)
  const [voicesByBeat, setVoicesByBeat] = useState<Record<string, GeneratedBeatVoice>>({});
  const [isSynthesizingVoice, setIsSynthesizingVoice] = useState(false);
  const [voiceStatusText, setVoiceStatusText] = useState('');

  // AI 3D Character Codegen state (inside NLE / Code 3D)
  const [charGenName, setCharGenName] = useState('');
  const [charGenDesc, setCharGenDesc] = useState('');
  const [isGeneratingChar, setIsGeneratingChar] = useState(false);

  // Playback & Studio NLE state
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [selectedShotIdx, setSelectedShotIdx] = useState(0);
  const [selectedActorIdx, setSelectedActorIdx] = useState(0);

  // Storyboard Contact Sheet + 3D Cover Thumbnail state
  const [storyboardThumbs, setStoryboardThumbs] = useState<
    Array<{ shotIdx: number; label: string; timeSec: number; url: string }>
  >([]);
  const [coverUrl, setCoverUrl] = useState('');

  // Local browser quick export state
  const [isExportingLocal, setIsExportingLocal] = useState(false);
  const [exportPct, setExportPct] = useState(0);
  const [exportStage, setExportStage] = useState('');

  // Cloud 0đ GitHub Actions state
  const [cloudCfg, setCloudCfg] = useState<CloudDeployConfig>(loadCloudCfg);
  const [isDispatchingCloud, setIsDispatchingCloud] = useState(false);
  const [cloudRuns, setCloudRuns] = useState<CloudRunInfo[]>([]);
  const [cloudReleases, setCloudReleases] = useState<CloudReleaseItem[]>([]);
  const [isRefreshingCloud, setIsRefreshingCloud] = useState(false);

  // UI feedback
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Renderer & Audio refs
  const liveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<UnifiedCinemaRenderer | null>(null);
  const rafRef = useRef<number | null>(null);
  const playStartWallRef = useRef(0);
  const playStartOffsetRef = useRef(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioNodesRef = useRef<AudioBufferSourceNode[]>([]);
  const projectRef = useRef(project);
  projectRef.current = project;
  const voicesRef = useRef(voicesByBeat);
  voicesRef.current = voicesByBeat;

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 4500);
  }, []);

  useEffect(() => {
    checkServerAiStatus().then((st) => setHasServerKey(Boolean(st.hasServerKey)));
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CLOUD_STORAGE_KEY, JSON.stringify(cloudCfg));
    } catch {
      // ignore
    }
  }, [cloudCfg]);

  useEffect(() => {
    try {
      localStorage.setItem(GEMINI_STORAGE_KEY, geminiKey);
    } catch {
      // ignore
    }
  }, [geminiKey]);

  const clearGeneratedVoices = useCallback(() => {
    setVoicesByBeat((prev) => {
      Object.values(prev).forEach((v) => URL.revokeObjectURL(v.blobUrl));
      return {};
    });
  }, []);

  const stopPreviewAudio = useCallback(() => {
    audioNodesRef.current.forEach((n) => {
      try {
        n.stop();
      } catch {
        // ignore
      }
    });
    audioNodesRef.current = [];
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
  }, []);

  const getOrInitRenderer = useCallback((aspect: AspectRatio) => {
    const w = aspect === '9:16' ? 450 : 800;
    const h = aspect === '9:16' ? 800 : 450;
    if (!rendererRef.current) {
      rendererRef.current = new UnifiedCinemaRenderer(w, h);
    } else {
      rendererRef.current.resize(w, h);
    }
    return rendererRef.current;
  }, []);

  const drawLiveFrame = useCallback(
    (timeSec: number, proj: CinemaProject) => {
      const target = liveCanvasRef.current;
      if (!target) return;
      const r = getOrInitRenderer(proj.aspect);
      const out = r.renderFrame(proj, timeSec);
      if (target.width !== out.width || target.height !== out.height) {
        target.width = out.width;
        target.height = out.height;
      }
      const ctx = target.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, target.width, target.height);
        ctx.drawImage(out, 0, 0);
      }
    },
    [getOrInitRenderer]
  );

  const rebuildStoryboardAndCover = useCallback(
    (proj: CinemaProject) => {
      const r = getOrInitRenderer(proj.aspect);
      const thumbs = proj.shots.slice(0, 12).map((s, idx) => {
        const mid = Number(((s.startSec + s.endSec) / 2).toFixed(2));
        const c = r.renderFrame(proj, mid);
        return {
          shotIdx: idx,
          label: `#${idx + 1} · ${s.envId} · ${s.cameraType}`,
          timeSec: mid,
          url: c.toDataURL('image/jpeg', 0.8),
        };
      });
      setStoryboardThumbs(thumbs);
      setCoverUrl(r.renderCoverDataUrl(proj, 0.88));
      drawLiveFrame(Math.min(currentTime, proj.totalDurationSec), proj);
    },
    [currentTime, drawLiveFrame, getOrInitRenderer]
  );

  const recompile = useCallback(
    (
      nextScript: string,
      nextEngine: RenderEngineId = engine,
      opts: {
        resetTime?: boolean;
        weather?: WeatherEffectId;
        customChars?: CharacterSpec[];
        sceneCode?: string;
        vDirs?: string[];
        beatDurations?: number[];
        audioEnvelope?: number[];
        keepVoices?: boolean;
        aiIdeaText?: string;
      } = {}
    ) => {
      const { project: compiled, warnings: w } = compileCinemaScript(nextScript, {
        engine: nextEngine,
        weather: opts.weather ?? projectRef.current.weather ?? 'auto',
        customCharacters: opts.customChars ?? customCharacters,
        customSceneCode: opts.sceneCode ?? customSceneCode,
        voiceDirections: opts.vDirs ?? voiceDirections,
        beatDurations: opts.beatDurations,
        audioEnvelope: opts.audioEnvelope,
        aiIdea: opts.aiIdeaText ?? projectRef.current.aiIdea,
      });
      setProject(compiled);
      setWarnings(w);
      if (!opts.keepVoices) {
        clearGeneratedVoices();
      }
      if (opts.resetTime) {
        setIsPlaying(false);
        setCurrentTime(0);
        setSelectedShotIdx(0);
      }
      return compiled;
    },
    [clearGeneratedVoices, customCharacters, customSceneCode, engine, voiceDirections]
  );

  // Sync live canvas when project / time / view changes
  useEffect(() => {
    if (previewTab === 'live' || nav === 'nle') {
      drawLiveFrame(currentTime, project);
    }
  }, [project, currentTime, previewTab, nav, mobileTab, drawLiveFrame]);

  useEffect(() => {
    if (previewTab === 'storyboard' || previewTab === 'cover') {
      rebuildStoryboardAndCover(project);
    }
  }, [previewTab, project, rebuildStoryboardAndCover]);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      stopPreviewAudio();
      rendererRef.current?.dispose();
    };
  }, [stopPreviewAudio]);

  // Smooth 60fps Live Playback with REAL Gemini Expressive WAV voices + auto-ducked ambient BGM!
  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      stopPreviewAudio();
      return;
    }

    const startOffset = currentTime >= project.totalDurationSec - 0.15 ? 0 : currentTime;
    playStartOffsetRef.current = startOffset;
    playStartWallRef.current = performance.now();

    const activeVoices = voicesRef.current;
    const hasRealVoices = Object.keys(activeVoices).length > 0;

    try {
      const ctx = new AudioContext();
      audioCtxRef.current = ctx;
      const baseT = ctx.currentTime + 0.03;

      const bgm = renderStoryBgm(ctx, project.mood, project.totalDurationSec + 0.4);
      if (bgm) {
        const src = ctx.createBufferSource();
        const gain = ctx.createGain();
        // Gently duck BGM underneath real expressive voices
        gain.gain.value = hasRealVoices ? 0.14 : 0.28;
        src.buffer = bgm;
        src.connect(gain).connect(ctx.destination);
        src.start(baseT, startOffset);
        audioNodesRef.current.push(src);
      }

      for (const b of project.beats) {
        // Schedule real human-acted WAV voice for each beat!
        const voice = activeVoices[b.id];
        if (voice?.audioBuffer) {
          const beatEnd = b.startSec + voice.audioBuffer.duration;
          if (beatEnd > startOffset) {
            const vSrc = ctx.createBufferSource();
            const vGain = ctx.createGain();
            vGain.gain.value = 1.0;
            vSrc.buffer = voice.audioBuffer;
            vSrc.connect(vGain).connect(ctx.destination);
            if (b.startSec >= startOffset) {
              vSrc.start(baseT + (b.startSec - startOffset));
            } else {
              vSrc.start(baseT, startOffset - b.startSec);
            }
            audioNodesRef.current.push(vSrc);
          }
        }

        if (b.sfx && b.sfx !== 'none' && b.startSec >= startOffset) {
          const sb = renderBeatSfx(ctx, b.sfx);
          if (sb) {
            const sSrc = ctx.createBufferSource();
            const sGain = ctx.createGain();
            sGain.gain.value = 0.55;
            sSrc.buffer = sb;
            sSrc.connect(sGain).connect(ctx.destination);
            sSrc.start(baseT + (b.startSec - startOffset));
            audioNodesRef.current.push(sSrc);
          }
        }
      }
    } catch {
      // Ignore autoplay block if browser requires gesture
    }

    const tick = () => {
      const elapsed = (performance.now() - playStartWallRef.current) / 1000;
      const t = playStartOffsetRef.current + elapsed;
      if (t >= project.totalDurationSec) {
        setCurrentTime(project.totalDurationSec);
        drawLiveFrame(project.totalDurationSec, project);
        setIsPlaying(false);
        return;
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

  // Synthesize Expressive Human-Like Gemini TTS for any compiled project!
  const handleSynthesizeVoices = async (
    targetProject: CinemaProject = project,
    customScript?: string,
    customChars?: CharacterSpec[],
    sceneCode?: string,
    vDirs?: string[]
  ): Promise<number> => {
    if (isSynthesizingVoice) return 0;
    if (!hasServerKey && !geminiKey.trim()) {
      setShowKeyModal(true);
      notify('Cần nhập khóa Gemini API miễn phí (0đ) để tạo giọng đọc diễn xuất thật!');
      return 0;
    }

    setIsPlaying(false);
    setIsSynthesizingVoice(true);
    setVoiceStatusText('Đang kết nối phòng thu Gemini TTS...');
    try {
      const { voices, beatDurations, audioEnvelope, failedCount } =
        await synthesizeProjectExpressiveVoices(targetProject, geminiKey, (done, total, label) => {
          setVoiceStatusText(`${label} (${Math.round((done / Math.max(1, total)) * 100)}%)`);
        });

      const okCount = Object.keys(voices).length;
      clearGeneratedVoices();
      setVoicesByBeat(voices);

      recompile(customScript ?? targetProject.scriptText, targetProject.engine, {
        resetTime: true,
        weather: targetProject.weather,
        customChars: customChars ?? customCharacters,
        sceneCode: sceneCode ?? customSceneCode,
        vDirs: vDirs ?? voiceDirections,
        beatDurations,
        audioEnvelope,
        keepVoices: true,
      });

      setVoiceStatusText('');
      if (failedCount > 0) {
        notify(
          `Đã thu giọng diễn xuất thật cho ${okCount}/${targetProject.beats.length} câu (một vài câu chạm giới hạn tốc độ miễn phí — bấm Thu lại sau ít giây).`
        );
      } else {
        notify('Đã thu xong toàn bộ giọng diễn xuất thật & đồng bộ khẩu hình 100%! Bấm Phát thử ngay.');
      }
      return okCount;
    } catch (err) {
      setVoiceStatusText('');
      notify(err instanceof Error ? err.message : 'Lỗi thu giọng diễn xuất');
      return 0;
    } finally {
      setIsSynthesizingVoice(false);
    }
  };

  // Autonomous AI Director: 1 idea -> Script + Custom 3D Character Code + Scene Code + Real Expressive Voices!
  const handleAiGenerateFullFilm = async (overrideIdea?: string) => {
    const promptIdea = (overrideIdea ?? aiIdea).trim();
    if (!promptIdea) {
      notify('Hãy nhập 1 câu ý tưởng phim trước nhé!');
      return;
    }
    if (!hasServerKey && !geminiKey.trim()) {
      setShowKeyModal(true);
      notify('Cần khóa Gemini API miễn phí (0đ tại aistudio.google.com/apikey) để AI tự viết phim & code 3D.');
      return;
    }

    setIsPlaying(false);
    setIsAiDirecting(true);
    setAiStageText('AI Đạo diễn đang viết kịch bản giàu cảm xúc & tự code nhân vật 3D...');
    try {
      const res = await generateFullFilmWithAi({
        idea: promptIdea,
        aspect: project.aspect,
        durationSec: 36,
        geminiKey,
      });

      setSelectedSampleId('');
      setScriptText(res.script);
      setCustomCharacters(res.customCharacters);
      setCustomSceneCode(res.customSceneCode);
      setVoiceDirections(res.voiceDirections);

      const compiled = recompile(res.script, engine, {
        resetTime: true,
        weather: res.weather,
        customChars: res.customCharacters,
        sceneCode: res.customSceneCode,
        vDirs: res.voiceDirections,
        aiIdeaText: promptIdea,
      });

      setPreviewTab('live');
      setMobileTab('preview');
      if (nav === 'cloud') setNav(engine);

      setAiStageText('AI đã code xong nhân vật 3D! Đang thu giọng diễn xuất thật...');
      const voicedCount = await handleSynthesizeVoices(
        compiled,
        res.script,
        res.customCharacters,
        res.customSceneCode,
        res.voiceDirections
      );
      if (voicedCount > 0) {
        notify(
          `AI đã tự viết kịch bản, tự code ${res.customCharacters.length} vai 3D & thu ${voicedCount} câu giọng thật cho "${res.title}"!`
        );
      } else {
        notify(
          `AI đã tự viết kịch bản & tự code ${res.customCharacters.length} vai 3D cho "${res.title}"! Bấm "Thu giọng thật" để thu âm.`
        );
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'AI chưa tạo được phim');
    } finally {
      setIsAiDirecting(false);
      setAiStageText('');
    }
  };

  // AI Procedural 3D Character Coder for a single character!
  const handleAiCodeCharacter = async () => {
    if (!charGenDesc.trim()) {
      notify('Hãy mô tả ngoại hình nhân vật bạn muốn AI tự viết code 3D!');
      return;
    }
    if (!hasServerKey && !geminiKey.trim()) {
      setShowKeyModal(true);
      return;
    }
    const activeShotCur = project.shots[selectedShotIdx] || project.shots[0];
    const activeActCur = activeShotCur?.actors[selectedActorIdx] || activeShotCur?.actors[0];
    const existingChar = project.characters.find((c) => c.id === activeActCur?.characterId);
    const targetName = charGenName.trim() || existingChar?.name || 'Nhân vật mới';

    setIsGeneratingChar(true);
    try {
      const generated = await generateCharacterCodeWithAi({
        characterName: targetName,
        description: charGenDesc.trim(),
        geminiKey,
      });

      // Keep same characterId if modifying current active actor so they update immediately in-place!
      const mergedChar: CharacterSpec = existingChar
        ? {
            ...generated,
            id: existingChar.id,
            name: charGenName.trim() || existingChar.name,
            aliases: Array.from(new Set([...existingChar.aliases, ...(generated.aliases || [])])),
          }
        : generated;

      const nextCustom = [
        ...customCharacters.filter((c) => c.id !== mergedChar.id),
        mergedChar,
      ];
      setCustomCharacters(nextCustom);

      const nextChars = project.characters.some((c) => c.id === mergedChar.id)
        ? project.characters.map((c) => (c.id === mergedChar.id ? mergedChar : c))
        : [...project.characters, mergedChar];

      setProject({ ...project, characters: nextChars, updatedAt: Date.now() });
      notify(`AI đã tự viết xong code Three.js cho nhân vật "${mergedChar.name}"! Xem ngay trên khung 3D.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'AI chưa code được nhân vật');
    } finally {
      setIsGeneratingChar(false);
    }
  };

  const handleSelectNav = (target: NavView) => {
    setNav(target);
    if (target === 'anime3d' || target === 'story2d') {
      setEngine(target);
      setMobileTab('preview');
      recompile(scriptText, target, { keepVoices: true });
    } else if (target === 'nle') {
      setMobileTab('nle');
    } else if (target === 'cloud') {
      setMobileTab('cloud');
      refreshCloudStatus();
    }
  };

  const handleMobileTab = (tab: MobileTab) => {
    setMobileTab(tab);
    if (tab === 'preview' || tab === 'script') {
      setNav(engine);
    } else if (tab === 'nle') {
      setNav('nle');
    } else if (tab === 'cloud') {
      setNav('cloud');
      refreshCloudStatus();
    }
  };

  const handlePickSample = (sampleId: string) => {
    const sp = SAMPLE_CINEMA_SCRIPTS.find((s) => s.id === sampleId);
    if (!sp) return;
    setSelectedSampleId(sampleId);
    setScriptText(sp.script);
    setCustomCharacters([]);
    setCustomSceneCode('');
    setVoiceDirections([]);
    recompile(sp.script, engine, {
      resetTime: true,
      weather: 'auto',
      customChars: [],
      sceneCode: '',
      vDirs: [],
    });
    setMobileTab('preview');
  };

  const handleQuickBrowserExport = async () => {
    if (isExportingLocal) return;
    setIsPlaying(false);
    setIsExportingLocal(true);
    setExportPct(2);
    setExportStage('Đang khởi tạo bộ xuất phim mượt...');
    try {
      const { blob, ext } = await exportQuickBrowserVideo(
        project,
        (pct, stage) => {
          setExportPct(pct);
          setExportStage(stage);
        },
        voicesByBeat
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `animacode-v2-${project.engine}-${Date.now()}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      notify(`Đã xuất thành công video ${project.aspect} (.${ext.toUpperCase()})!`);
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
        setMobileTab('cloud');
        setTimeout(() => refreshCloudStatus(), 2500);
      } else {
        notify(res.error || 'Chưa gửi được lệnh dựng lên GitHub Actions.');
        setNav('cloud');
        setMobileTab('cloud');
      }
    } finally {
      setIsDispatchingCloud(false);
    }
  };

  const activeShot = project.shots[selectedShotIdx] || project.shots[0];
  const activeActor = activeShot?.actors[selectedActorIdx] || activeShot?.actors[0];
  const activeCharSpec = project.characters.find((c) => c.id === activeActor?.characterId);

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

  const updateCharacterCode = (charId: string, nextCode: string) => {
    const nextChars = project.characters.map((c) =>
      c.id === charId ? { ...c, customCode: nextCode, isAiGenerated: true } : c
    );
    const updated = nextChars.find((c) => c.id === charId);
    if (updated) {
      setCustomCharacters((prev) => [...prev.filter((c) => c.id !== charId), updated]);
    }
    setProject({ ...project, characters: nextChars, updatedAt: Date.now() });
  };

  const wordCount = useMemo(
    () => project.beats.reduce((sum, b) => sum + b.text.split(/\s+/).filter(Boolean).length, 0),
    [project.beats]
  );
  const activeCastCount = useMemo(
    () => new Set(project.shots.flatMap((s) => s.actors.map((a) => a.characterId))).size,
    [project.shots]
  );
  const voiceReadyCount = Object.keys(voicesByBeat).length;
  const aiReady = hasServerKey || Boolean(geminiKey.trim());

  return (
    <div className="app-layout">
      {/* ========================
          MOBILE TOP BAR (Shown <= 900px)
          ======================== */}
      <header className="mobile-topbar">
        <div className="row" style={{ gap: 8 }}>
          <div className="brand-badge" style={{ width: 30, height: 30, fontSize: 12 }}>
            AC
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 13.5, lineHeight: 1.1 }}>AnimaCode V2</div>
            <div style={{ fontSize: 10, color: '#a1a1aa' }}>AI Tự Code 3D · Giọng Thật</div>
          </div>
        </div>
        <div className="row" style={{ gap: 6 }}>
          <button
            className="mobile-pill-btn"
            onClick={() => {
              const nextAsp: AspectRatio = project.aspect === '9:16' ? '16:9' : '9:16';
              const updatedScript = /^KHUNG\s*:.*$/im.test(scriptText)
                ? scriptText.replace(/^KHUNG\s*:.*$/im, `KHUNG: ${nextAsp}`)
                : `KHUNG: ${nextAsp}\n${scriptText}`;
              setScriptText(updatedScript);
              recompile(updatedScript, engine, { keepVoices: true });
            }}
          >
            {project.aspect}
          </button>
          <button
            className="mobile-pill-btn"
            onClick={() => {
              const nextEng: RenderEngineId = engine === 'anime3d' ? 'story2d' : 'anime3d';
              setEngine(nextEng);
              if (nav === 'anime3d' || nav === 'story2d') setNav(nextEng);
              recompile(scriptText, nextEng, { keepVoices: true });
            }}
          >
            {engine === 'anime3d' ? '3D' : '2D'}
          </button>
          <button
            className={`mobile-pill-btn ${aiReady ? 'gold' : ''}`}
            onClick={() => setShowKeyModal(true)}
            aria-label="Cài đặt khóa AI"
          >
            <KeyRound size={12} />
            AI
          </button>
        </div>
      </header>

      {/* ========================
          DESKTOP LEFT SIDEBAR (Hidden <= 900px)
          ======================== */}
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-badge">AC</div>
          <div>
            <div className="brand-name">AnimaCode V2</div>
            <span className="brand-tag">AI Code 3D · Giọng Thật</span>
          </div>
        </div>

        <button
          id="nav-anime3d"
          className={`nav-item ${nav === 'anime3d' ? 'active' : ''}`}
          onClick={() => handleSelectNav('anime3d')}
        >
          <Sparkles size={17} />
          <div>
            <div className="nav-item-title">AI Phim 3D</div>
            <span className="nav-item-sub">Spring · Rim-Light · TTS</span>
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
          <Code2 size={17} />
          <div>
            <div className="nav-item-title">Code 3D & NLE</div>
            <span className="nav-item-sub">AI Code Nhân Vật · Camera</span>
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
            <span className="nav-item-sub">20 máy + Clone Giọng</span>
          </div>
        </button>

        <div className="sidebar-foot">
          <button
            id="btn-ai-key-settings"
            className="key-status-btn"
            onClick={() => setShowKeyModal(true)}
          >
            <span className="row" style={{ gap: 6 }}>
              <KeyRound size={13} />
              {aiReady ? 'Gemini AI: Sẵn sàng' : 'Gắn khóa AI 0đ'}
            </span>
            <span style={{ color: aiReady ? '#4ade80' : '#facc15' }}>●</span>
          </button>
          <div>
            Three.js V2 Rim-Light · Spring Physics · Gemini Expressive TTS · VieNeu Voice Cloning
          </div>
        </div>
      </aside>

      {/* ========================
          MAIN CONTENT AREA
          ======================== */}
      {nav === 'nle' ? (
        <main className="nle-shell">
          <div className="nle-top">
            <div className="row" style={{ flexWrap: 'wrap' }}>
              <strong>{project.title}</strong>
              <span className="tag mono" style={{ background: '#1e2536', color: '#93c5fd' }}>
                {project.engine === 'anime3d' ? 'ANIME 3D V2' : 'STORY 2D'} · {project.aspect}
              </span>
            </div>
            <div className="row" style={{ flexWrap: 'wrap' }}>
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
                Dựng 1080p Cloud
              </button>
            </div>
          </div>

          <div className="nle-mid">
            <div className="nle-stage">
              <div
                className="cinema-canvas-holder"
                style={{
                  width: project.aspect === '9:16' ? 'min(290px, 76vw)' : 'min(640px, 100%)',
                  aspectRatio: project.aspect === '9:16' ? '9 / 16' : '16 / 9',
                }}
              >
                <canvas ref={liveCanvasRef} width={450} height={800} />
              </div>

              <div className="row" style={{ width: '100%', maxWidth: 460 }}>
                <button
                  className="btn btn-sm btn-primary"
                  onClick={() => setIsPlaying((v) => !v)}
                >
                  {isPlaying ? <Pause size={14} /> : <Play size={14} />}
                  {isPlaying ? 'Tạm dừng' : 'Phát mượt'}
                </button>
                <button
                  className="btn btn-sm"
                  style={{ background: '#1e2536', color: '#fff', borderColor: '#334155' }}
                  onClick={() => {
                    setIsPlaying(false);
                    setCurrentTime(0);
                  }}
                >
                  <RotateCcw size={14} />
                </button>
                <input
                  type="range"
                  min={0}
                  max={project.totalDurationSec}
                  step={0.05}
                  value={currentTime}
                  onChange={(e) => {
                    setIsPlaying(false);
                    setCurrentTime(Number(e.target.value));
                  }}
                  style={{ flex: 1, accentColor: '#e11d48' }}
                />
                <span className="mono" style={{ fontSize: 12, color: '#cbd5e1' }}>
                  {currentTime.toFixed(1)}s
                </span>
              </div>
            </div>

            <div className="nle-inspector">
              {/* AI Procedural 3D Character Coder! */}
              <div
                style={{
                  background: '#1c2030',
                  border: '1px solid #3b4260',
                  borderRadius: 12,
                  padding: 12,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div className="row" style={{ color: '#fde047', fontWeight: 800, fontSize: 12.5 }}>
                  <Wand2 size={15} />
                  AI Tự Code Vẽ Nhân Vật 3D Riêng
                </div>
                <input
                  id="input-char-gen-name"
                  className="nle-input"
                  placeholder={`Tên nhân vật (mặc định: ${activeCharSpec?.name || 'Nhân vật mới'})`}
                  value={charGenName}
                  onChange={(e) => setCharGenName(e.target.value)}
                />
                <input
                  id="input-char-gen-desc"
                  className="nle-input"
                  placeholder="Vd: Kiếm sĩ áo choàng đỏ, tóc trắng, đeo kính, cánh phát sáng..."
                  value={charGenDesc}
                  onChange={(e) => setCharGenDesc(e.target.value)}
                />
                <button
                  id="btn-ai-code-char"
                  className="btn btn-sm btn-primary btn-full"
                  disabled={isGeneratingChar}
                  onClick={handleAiCodeCharacter}
                >
                  {isGeneratingChar ? <Loader2 size={14} /> : <Code2 size={14} />}
                  {isGeneratingChar ? 'AI đang viết code Three.js...' : 'AI Tự Code Nhân Vật 3D Ngay'}
                </button>
              </div>

              {activeShot && (
                <>
                  <div className="grid-2">
                    <div className="nle-field">
                      <label>Góc máy</label>
                      <select
                        className="nle-select"
                        value={activeShot.cameraType}
                        onChange={(e) =>
                          updateShot(selectedShotIdx, {
                            cameraType: e.target.value as CameraShotType,
                          })
                        }
                      >
                        <option value="wide">Toàn cảnh (Wide)</option>
                        <option value="two-shot">2 nhân vật (Two-shot)</option>
                        <option value="closeup">Cận mặt (Close-up)</option>
                        <option value="low-hero">Góc thấp uy lực</option>
                      </select>
                    </div>
                    <div className="nle-field">
                      <label>Chuyển động Camera</label>
                      <select
                        className="nle-select"
                        value={activeShot.cameraMotion || 'dolly'}
                        onChange={(e) =>
                          updateShot(selectedShotIdx, {
                            cameraMotion: e.target.value as CameraMotionType,
                          })
                        }
                      >
                        {CAMERA_MOTION_OPTIONS.map((cm) => (
                          <option key={cm.id} value={cm.id}>
                            {cm.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {activeShot.actors.length > 0 && activeActor && (
                    <>
                      <div className="nle-field">
                        <label>Nhân vật trong cảnh</label>
                        <div className="row" style={{ flexWrap: 'wrap' }}>
                          {activeShot.actors.map((a, idx) => {
                            const ch = project.characters.find((c) => c.id === a.characterId);
                            return (
                              <button
                                key={a.characterId}
                                className={`track-clip ${idx === selectedActorIdx ? 'active' : ''}`}
                                style={{ minWidth: 'auto', padding: '5px 10px' }}
                                onClick={() => setSelectedActorIdx(idx)}
                              >
                                {ch?.name || a.characterId}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid-2">
                        <div className="nle-field">
                          <label>Biểu cảm</label>
                          <select
                            className="nle-select"
                            value={activeActor.emotion}
                            onChange={(e) =>
                              updateActorInShot(selectedShotIdx, selectedActorIdx, {
                                emotion: e.target.value as EmotionId,
                              })
                            }
                          >
                            <option value="neutral">Bình thường</option>
                            <option value="happy">Cười rạng rỡ</option>
                            <option value="serene">Hiền từ</option>
                            <option value="cry">Khóc rơi lệ</option>
                            <option value="sad">Buồn bã</option>
                            <option value="worried">Lo lắng</option>
                            <option value="shock">Sốc / Hoảng</option>
                            <option value="angry">Tức giận</option>
                            <option value="smug">Vênh váo</option>
                          </select>
                        </div>

                        <div className="nle-field">
                          <label>Cử chỉ 17 khớp</label>
                          <select
                            className="nle-select"
                            value={activeActor.gesture}
                            onChange={(e) =>
                              updateActorInShot(selectedShotIdx, selectedActorIdx, {
                                gesture: e.target.value as GestureId,
                              })
                            }
                          >
                            <option value="idle">Đứng thở</option>
                            <option value="wave">Vẫy tay</option>
                            <option value="point">Chỉ tay</option>
                            <option value="cast-magic">Giơ tay làm phép</option>
                            <option value="hold-prop">Cầm đạo cụ</option>
                            <option value="kneel">Quỳ xuống</option>
                            <option value="head-hold">Ôm đầu</option>
                            <option value="think">Chống cằm ngẫm</option>
                            <option value="call-phone">Gọi điện thoại</option>
                            <option value="walk">Đi bộ</option>
                          </select>
                        </div>
                      </div>

                      <div className="nle-field">
                        <label>Đạo cụ 3D cầm tay</label>
                        <select
                          className="nle-select"
                          value={activeActor.prop}
                          onChange={(e) =>
                            updateActorInShot(selectedShotIdx, selectedActorIdx, {
                              prop: e.target.value as Prop3DId,
                            })
                          }
                        >
                          <option value="none">Không cầm đạo cụ</option>
                          <option value="golden-axe">Rìu vàng phát sáng</option>
                          <option value="iron-axe">Rìu sắt tiều phu</option>
                          <option value="magic-orb">Quả cầu phép màu</option>
                          <option value="rice-bowl">Bát cơm nóng</option>
                          <option value="phone">Điện thoại sáng</option>
                          <option value="scroll">Cuộn sách cổ</option>
                          <option value="lantern">Đèn lồng đỏ</option>
                          <option value="silver-ingot">Thỏi bạc</option>
                        </select>
                      </div>

                      {activeCharSpec && (
                        <div className="nle-field">
                          <label>Code Three.js vẽ nhân vật "{activeCharSpec.name}" (Live)</label>
                          <textarea
                            className="nle-code"
                            spellCheck={false}
                            placeholder={`// Ví dụ:\napi.addCape('#dc2626', 0.9);\napi.addHalo('#fde047', 0.92);\napi.addWings('#fef08a', 0.72);`}
                            value={activeCharSpec.customCode || ''}
                            onChange={(e) => updateCharacterCode(activeCharSpec.id, e.target.value)}
                          />
                        </div>
                      )}

                      <div className="nle-field">
                        <label>Code Three.js vật thể bối cảnh (Live)</label>
                        <textarea
                          className="nle-code"
                          style={{ minHeight: 86, color: '#93c5fd' }}
                          spellCheck={false}
                          placeholder={`// Ví dụ:\napi.addLight('#ffb566', 2.0, [0, 2.2, -1], 6);`}
                          value={project.customSceneCode || ''}
                          onChange={(e) => {
                            setCustomSceneCode(e.target.value);
                            setProject({
                              ...project,
                              customSceneCode: e.target.value,
                              updatedAt: Date.now(),
                            });
                          }}
                        />
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="nle-timeline">
            <div className="row-between">
              <strong style={{ fontSize: 12 }}>
                Timeline ({project.shots.length} góc máy · {project.totalDurationSec.toFixed(1)}s)
              </strong>
              <span className="mono" style={{ fontSize: 11, color: '#9ca3af' }}>
                Spring Pose Blending · Rim-Light Shader · 30 FPS
              </span>
            </div>

            <div className="track-row">
              <span className="track-label">CẢNH 3D</span>
              <div className="track-lane">
                {project.shots.map((s, idx) => (
                  <button
                    key={s.id}
                    className={`track-clip ${idx === selectedShotIdx ? 'active' : ''}`}
                    onClick={() => {
                      setIsPlaying(false);
                      setSelectedShotIdx(idx);
                      setSelectedActorIdx(0);
                      setCurrentTime(Number(((s.startSec + s.endSec) / 2).toFixed(2)));
                    }}
                  >
                    <div style={{ fontWeight: 700 }}>
                      #{idx + 1} {s.cameraType}
                    </div>
                    <div style={{ fontSize: 10.5, opacity: 0.78 }}>
                      {s.envId} · {s.cameraMotion || 'dolly'}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="track-row">
              <span className="track-label">GIỌNG NÓI</span>
              <div className="track-lane">
                {project.beats.map((b, idx) => (
                  <button
                    key={b.id}
                    className={`track-clip voice ${idx === selectedShotIdx ? 'active' : ''}`}
                    onClick={() => {
                      setIsPlaying(false);
                      setSelectedShotIdx(idx);
                      setCurrentTime(b.startSec + 0.2);
                    }}
                  >
                    <div style={{ fontWeight: 700 }}>
                      {voicesByBeat[b.id] ? '🎙 ' : ''}
                      {b.speakerName} ({b.durationSec}s)
                    </div>
                    <div style={{ fontSize: 10.5, opacity: 0.85 }}>
                      {b.text.slice(0, 26)}
                      {b.text.length > 26 ? '…' : ''}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </main>
      ) : nav === 'cloud' ? (
        <main className="cloud-main">
          <div className="step-card" style={{ background: '#141519', color: '#f4f4f5', borderColor: '#272a36' }}>
            <div className="row-between" style={{ flexWrap: 'wrap' }}>
              <div>
                <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>
                  Dựng Phim 1080p Cloud 0đ — 20 Máy GitHub Actions + Giọng Tự Nhiên
                </h1>
                <p style={{ margin: '5px 0 0', color: '#a1a1aa', fontSize: 13 }}>
                  Hỗ trợ <strong>Gemini 2.5 Flash TTS</strong> (diễn xuất cảm xúc), <strong>VieNeu-TTS + Nhân bản giọng người thật (Voice Cloning)</strong> + <strong>faster-whisper</strong>, vẽ 20 luồng Playwright 3D → ghép FFmpeg CRF 20 và lưu MP4 trên GitHub Releases. Không cần thẻ tín dụng.
                </p>
              </div>
              <a
                href={`https://github.com/${cloudCfg.githubRepo}/actions`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-sm"
                style={{ background: '#272a36', color: '#fff', borderColor: '#3f4457', textDecoration: 'none' }}
              >
                <ExternalLink size={13} />
                Mở GitHub Actions
              </a>
            </div>
          </div>

          <div className="cloud-grid">
            <div className="step-card">
              <div className="step-head">
                <span className="step-num">1</span>
                <h2 className="step-title">Cấu hình cụm dựng Cloud 0đ</h2>
              </div>

              <div className="col">
                <label style={{ fontSize: 12, fontWeight: 700 }}>
                  Kho GitHub công khai (owner/repo)
                  <input
                    className="input"
                    style={{ marginTop: 4 }}
                    value={cloudCfg.githubRepo}
                    onChange={(e) => setCloudCfg({ ...cloudCfg, githubRepo: e.target.value })}
                  />
                </label>

                <label style={{ fontSize: 12, fontWeight: 700 }}>
                  GitHub Fine-grained PAT (lưu cục bộ trên máy bạn)
                  <input
                    className="input"
                    type="password"
                    style={{ marginTop: 4 }}
                    placeholder="github_pat_... (quyền Actions & Contents)"
                    value={cloudCfg.githubToken}
                    onChange={(e) => setCloudCfg({ ...cloudCfg, githubToken: e.target.value })}
                  />
                </label>

                <div className="grid-2">
                  <label style={{ fontSize: 12, fontWeight: 700 }}>
                    Bộ giọng đọc tự nhiên
                    <select
                      className="select"
                      style={{ marginTop: 4 }}
                      value={cloudCfg.ttsEngine}
                      onChange={(e) =>
                        setCloudCfg({
                          ...cloudCfg,
                          ttsEngine: e.target.value as CloudDeployConfig['ttsEngine'],
                        })
                      }
                    >
                      <option value="vieneu">VieNeu-TTS + Whisper (15 giọng Bắc / Clone giọng thật, 0đ)</option>
                      <option value="gemini">Gemini 2.5 Flash TTS (Diễn xuất cảm xúc, cần secret GEMINI_API_KEY)</option>
                      <option value="edge">Edge-TTS Neural (Dựng nhanh nhất ~2 phút)</option>
                    </select>
                  </label>

                  <label style={{ fontSize: 12, fontWeight: 700 }}>
                    Độ phân giải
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
                      <option value="1080p">Full HD 1080p (CRF 20)</option>
                      <option value="720p">HD 720p (Nhanh gấp 2)</option>
                    </select>
                  </label>
                </div>

                {cloudCfg.ttsEngine === 'vieneu' && (
                  <label style={{ fontSize: 12, fontWeight: 700 }}>
                    Link file giọng mẫu người thật (.wav 5–10 giây, tùy chọn để Voice Cloning)
                    <input
                      className="input"
                      style={{ marginTop: 4 }}
                      placeholder="https://.../giong-ke-chuyen-that.wav (để trống dùng 15 giọng Bắc VieNeu)"
                      value={cloudCfg.voiceCloneUrl || ''}
                      onChange={(e) => setCloudCfg({ ...cloudCfg, voiceCloneUrl: e.target.value })}
                    />
                  </label>
                )}

                <label className="row" style={{ fontSize: 12.5, fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    checked={cloudCfg.dualAspect}
                    onChange={(e) => setCloudCfg({ ...cloudCfg, dualAspect: e.target.checked })}
                  />
                  Xuất song song cả 2 khung hình (9:16 TikTok + 16:9 YouTube) chung 1 bản thu giọng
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
                    {isDispatchingCloud ? 'Đang gửi lên 20 máy...' : 'Dựng 1080p trên Cloud'}
                  </button>
                  <button
                    className="btn"
                    disabled={isRefreshingCloud}
                    onClick={refreshCloudStatus}
                  >
                    <RefreshCw size={14} />
                  </button>
                </div>
              </div>
            </div>

            <div className="step-card">
              <div className="step-head">
                <span className="step-num">2</span>
                <h2 className="step-title">Kho Video MP4 (GitHub Releases)</h2>
              </div>

              {cloudRuns.length > 0 && (
                <div className="col" style={{ gap: 6 }}>
                  <strong style={{ fontSize: 12.5 }}>Lượt dựng gần nhất:</strong>
                  {cloudRuns.slice(0, 4).map((r) => (
                    <div
                      key={r.id}
                      className="row-between"
                      style={{ padding: '8px 10px', background: '#f8f6f2', borderRadius: 9, fontSize: 12 }}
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
                          Log
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="col" style={{ gap: 8 }}>
                {cloudReleases.length === 0 ? (
                  <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                    Chưa có phim nào trong Releases của <code>{cloudCfg.githubRepo}</code>. Bấm dựng bên trái hoặc chạy trực tiếp tab <strong>Actions</strong> trên GitHub để xuất bộ MP4 đầu tiên!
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
        /* ========================
           MAIN AI STUDIO + 3D CINEMA WORKSPACE
           (Desktop: AI Hero Bar + 3 Columns | Mobile: Clean Tabbed CapCut Flow!)
           ======================== */
        <main className="quick-main">
          {/* Autonomous AI Director Hero Bar (Visible on Desktop & Mobile 'preview' tab) */}
          <section className={`ai-hero-bar ${mobileTab === 'script' ? 'mobile-hide' : ''}`}>
            <div className="ai-hero-top">
              <div className="ai-hero-title">
                <Wand2 size={16} color="#fde047" />
                <span>AI Tự Viết Kịch Bản · Tự Code Nhân Vật 3D · Tự Thu Giọng Thật</span>
              </div>
              <span className="ai-badge">
                {aiReady ? '● Gemini Flash + TTS Sẵn sàng' : '○ Cần khóa Gemini 0đ'}
              </span>
            </div>

            <div className="ai-prompt-row">
              <input
                id="ai-idea-input"
                className="ai-prompt-input"
                placeholder="Nhập 1 ý tưởng bất kỳ (vd: Cô bé bán diêm đêm đông Hà Nội tuyết rơi...)"
                value={aiIdea}
                onChange={(e) => setAiIdea(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAiGenerateFullFilm();
                }}
              />
              <button
                id="btn-ai-generate-film"
                className="btn btn-primary"
                disabled={isAiDirecting || isSynthesizingVoice}
                onClick={() => handleAiGenerateFullFilm()}
              >
                {isAiDirecting ? <Loader2 size={15} /> : <Sparkles size={15} />}
                {isAiDirecting ? 'AI đang dựng phim...' : 'AI Tự Tạo Phim'}
              </button>
            </div>

            {aiStageText && (
              <div style={{ fontSize: 12, color: '#fde047', fontWeight: 600 }}>{aiStageText}</div>
            )}

            <div className="chip-scroll">
              {QUICK_AI_IDEAS.map((idea) => (
                <button
                  key={idea}
                  className="idea-chip"
                  disabled={isAiDirecting}
                  onClick={() => {
                    setAiIdea(idea);
                    handleAiGenerateFullFilm(idea);
                  }}
                >
                  ✨ {idea}
                </button>
              ))}
            </div>
          </section>

          <div className="quick-grid">
            {/* Column 1: Sample Scripts + Weather/Format Controls (Hidden on Mobile 'preview' tab) */}
            <section className={`step-card ${mobileTab === 'preview' ? 'mobile-hide' : ''}`}>
              <div className="step-head">
                <span className="step-num">1</span>
                <h1 className="step-title">
                  {engine === 'anime3d' ? 'Kịch bản mẫu & Thiết lập' : 'Phim Kể Chuyện 2D'}
                </h1>
              </div>
              <p className="step-desc">
                Chọn nhanh kịch bản mẫu hoặc gõ 1 ý tưởng phía trên để AI tự sáng tác và tự viết code 3D.
              </p>

              <div className="col" style={{ gap: 7 }}>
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

              <div className="grid-2" style={{ marginTop: 2 }}>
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
                      recompile(updatedScript, engine, { resetTime: false, keepVoices: true });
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
                    onChange={(e) =>
                      setProject({ ...project, mood: e.target.value as StoryMoodId })
                    }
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
                className="btn btn-full btn-sm"
                onClick={() => {
                  navigator.clipboard.writeText(buildAiScriptPrompt()).catch(() => undefined);
                  setCopiedPrompt(true);
                  setTimeout(() => setCopiedPrompt(false), 1800);
                  notify('Đã chép câu lệnh viết kịch bản chuẩn!');
                }}
              >
                {copiedPrompt ? <Check size={14} /> : <Copy size={14} />}
                {copiedPrompt ? 'Đã chép câu lệnh!' : 'Chép câu lệnh kịch bản ngoài'}
              </button>
            </section>

            {/* Column 2: Script Editor + Live Linter (Hidden on Mobile 'preview' tab) */}
            <section className={`step-card ${mobileTab === 'preview' ? 'mobile-hide' : ''}`}>
              <div className="step-head">
                <span className="step-num">2</span>
                <h2 className="step-title">Kịch bản tiếng Việt</h2>
              </div>
              <p className="step-desc">
                AI tự điền hoặc bạn sửa trực tiếp từng câu thoại, cảm xúc, đạo cụ rồi cập nhật ngay.
              </p>

              <div className="row" style={{ flexWrap: 'wrap' }}>
                <button
                  id="btn-compile-now"
                  className="btn btn-dark btn-sm"
                  style={{ flex: 1 }}
                  onClick={() => {
                    recompile(scriptText, engine, { resetTime: true });
                    setMobileTab('preview');
                  }}
                >
                  <Sparkles size={14} />
                  Cập nhật 3D
                </button>
                <button className="btn btn-sm" onClick={() => setScriptText('')}>
                  Xóa
                </button>
                <button
                  className="btn btn-sm"
                  onClick={() => {
                    setNav('nle');
                    setMobileTab('nle');
                  }}
                >
                  Code 3D ↗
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
                  {activeCastCount} vai · {project.shots.length} góc máy · {wordCount} chữ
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

            {/* Column 3: Live 3D Cinema + Real Expressive Voice + Weather + Export (PRIMARY on Mobile 'preview' tab!) */}
            <section className={`step-card ${mobileTab === 'script' ? 'mobile-hide' : ''}`}>
              <div className="row-between">
                <div className="step-head">
                  <span className="step-num">3</span>
                  <h2 className="step-title">Rạp 3D Mượt & Giọng Thật</h2>
                </div>
                {customCharacters.length > 0 && (
                  <span className="tag tag-emerald">AI Code: {customCharacters.length} vai</span>
                )}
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
                  Phim 3D
                </button>
                <button
                  id="tab-preview-storyboard"
                  role="tab"
                  aria-selected={previewTab === 'storyboard'}
                  className={`preview-tab ${previewTab === 'storyboard' ? 'active' : ''}`}
                  onClick={() => setPreviewTab('storyboard')}
                >
                  <Grid size={13} style={{ verticalAlign: -2, marginRight: 4 }} />
                  Lưới cảnh
                </button>
                <button
                  id="tab-preview-cover"
                  role="tab"
                  aria-selected={previewTab === 'cover'}
                  className={`preview-tab ${previewTab === 'cover' ? 'active' : ''}`}
                  onClick={() => setPreviewTab('cover')}
                >
                  <ImageIcon size={13} style={{ verticalAlign: -2, marginRight: 4 }} />
                  Ảnh bìa
                </button>
              </div>

              {/* Weather & Particle Quick Strip */}
              <div className="chip-scroll">
                {WEATHER_OPTIONS.map((w) => (
                  <button
                    key={w.id}
                    className={`weather-chip ${(project.weather || 'auto') === w.id ? 'active' : ''}`}
                    onClick={() => setProject({ ...project, weather: w.id, updatedAt: Date.now() })}
                  >
                    {w.label}
                  </button>
                ))}
              </div>

              {previewTab === 'live' && (
                <div className="cinema-box">
                  <div
                    className="cinema-canvas-holder"
                    style={{
                      width: project.aspect === '9:16' ? 'min(264px, 74vw)' : '100%',
                      aspectRatio: project.aspect === '9:16' ? '9 / 16' : '16 / 9',
                    }}
                  >
                    <canvas ref={liveCanvasRef} width={450} height={800} />
                  </div>

                  {/* Expressive Human-Like Gemini TTS Voice Status Bar */}
                  <div className={`voice-banner ${voiceReadyCount > 0 ? 'ready' : ''}`}>
                    <div className="row" style={{ gap: 6, minWidth: 0 }}>
                      {voiceReadyCount > 0 ? <Volume2 size={14} /> : <Mic size={14} />}
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {isSynthesizingVoice
                          ? voiceStatusText
                          : voiceReadyCount > 0
                            ? `Giọng diễn xuất thật (${voiceReadyCount} câu · nhép miệng chuẩn)`
                            : 'Bấm thu giọng diễn xuất thật (khử giọng robot)'}
                      </span>
                    </div>
                    <button
                      id="btn-generate-voices"
                      className={`btn btn-sm ${voiceReadyCount > 0 ? 'btn-emerald' : 'btn-primary'}`}
                      disabled={isSynthesizingVoice || isAiDirecting}
                      onClick={() => handleSynthesizeVoices()}
                    >
                      {isSynthesizingVoice ? <Loader2 size={13} /> : <Mic size={13} />}
                      {voiceReadyCount > 0 ? 'Thu lại' : 'Thu giọng thật'}
                    </button>
                  </div>

                  <div className="row-between" style={{ width: '100%' }}>
                    <div className="row">
                      <button
                        id="btn-live-play"
                        className="btn btn-sm btn-primary"
                        onClick={() => setIsPlaying((v) => !v)}
                      >
                        {isPlaying ? <Pause size={14} /> : <Play size={14} />}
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
                    id="live-timeline-slider"
                    type="range"
                    min={0}
                    max={project.totalDurationSec}
                    step={0.05}
                    value={currentTime}
                    onChange={(e) => {
                      setIsPlaying(false);
                      setCurrentTime(Number(e.target.value));
                    }}
                    style={{ width: '100%', accentColor: '#e11d48' }}
                  />
                </div>
              )}

              {previewTab === 'storyboard' && (
                <div className="storyboard-grid">
                  {storyboardThumbs.map((th) => (
                    <button
                      key={th.shotIdx}
                      className="storyboard-tile"
                      onClick={() => {
                        setCurrentTime(th.timeSec);
                        setSelectedShotIdx(th.shotIdx);
                        setPreviewTab('live');
                      }}
                    >
                      <img src={th.url} alt={th.label} />
                      <div className="storyboard-cap">{th.label}</div>
                    </button>
                  ))}
                </div>
              )}

              {previewTab === 'cover' && (
                <div className="cinema-box">
                  {coverUrl && (
                    <img
                      src={coverUrl}
                      alt="Ảnh bìa 3D"
                      style={{
                        width: project.aspect === '9:16' ? 'min(250px, 72vw)' : '100%',
                        borderRadius: 12,
                        border: '1px solid rgba(255,255,255,0.16)',
                      }}
                    />
                  )}
                  <a
                    href={coverUrl}
                    download="animacode-cover-3d.jpg"
                    className="btn btn-sm btn-primary btn-full"
                    style={{ textDecoration: 'none' }}
                  >
                    <Download size={14} />
                    Tải ảnh bìa 3D (.JPG)
                  </a>
                </div>
              )}

              <div className="col" style={{ gap: 8 }}>
                <button
                  id="btn-quick-export"
                  className="btn btn-primary btn-full"
                  disabled={isExportingLocal}
                  onClick={handleQuickBrowserExport}
                >
                  <Download size={15} />
                  {isExportingLocal
                    ? `${exportPct}% · ${exportStage}`
                    : voiceReadyCount > 0
                      ? 'Xuất Video Mượt + Giọng Thật Ngay'
                      : 'Xuất Video Nhanh Ngay Trên Máy'}
                </button>
                <button
                  id="btn-open-cloud-render"
                  className="btn btn-cobalt btn-full"
                  disabled={isDispatchingCloud}
                  onClick={handleTriggerCloudRender}
                >
                  <CloudUpload size={15} />
                  Dựng Full HD 1080p Cloud 0đ (20 máy)
                </button>
              </div>
            </section>
          </div>
        </main>
      )}

      {/* ========================
          MOBILE BOTTOM TAB BAR (Thumb-Friendly CapCut Style <= 900px)
          ======================== */}
      <nav className="mobile-bottom-nav" aria-label="Điều hướng di động">
        <button
          id="mob-tab-preview"
          className={`mobile-tab-btn ${mobileTab === 'preview' ? 'active' : ''}`}
          onClick={() => handleMobileTab('preview')}
        >
          <Sparkles size={18} />
          <span>Phim & AI</span>
        </button>
        <button
          id="mob-tab-script"
          className={`mobile-tab-btn ${mobileTab === 'script' ? 'active' : ''}`}
          onClick={() => handleMobileTab('script')}
        >
          <BookOpen size={18} />
          <span>Kịch bản</span>
        </button>
        <button
          id="mob-tab-nle"
          className={`mobile-tab-btn ${mobileTab === 'nle' ? 'active' : ''}`}
          onClick={() => handleMobileTab('nle')}
        >
          <SlidersHorizontal size={18} />
          <span>Code 3D</span>
        </button>
        <button
          id="mob-tab-cloud"
          className={`mobile-tab-btn ${mobileTab === 'cloud' ? 'active' : ''}`}
          onClick={() => handleMobileTab('cloud')}
        >
          <CloudUpload size={18} />
          <span>Cloud 0đ</span>
        </button>
      </nav>

      {/* ========================
          GEMINI FREE API KEY SETTINGS MODAL
          ======================== */}
      {showKeyModal && (
        <div className="modal-backdrop" onClick={() => setShowKeyModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="row-between">
              <strong style={{ fontSize: 16 }}>Cài đặt Gemini AI & Giọng Diễn Xuất (0đ)</strong>
              <button className="btn btn-sm" onClick={() => setShowKeyModal(false)}>
                <X size={14} />
              </button>
            </div>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-secondary)' }}>
              {hasServerKey
                ? 'Máy chủ hiện tại đã cấu hình sẵn khóa Gemini AI — bạn dùng được ngay lập tức không cần nhập gì thêm! (Bạn vẫn có thể nhập khóa riêng bên dưới nếu muốn.)'
                : 'Lấy khóa miễn phí 0đ (không cần thẻ tín dụng) tại Google AI Studio để mở khóa AI tự viết kịch bản, tự code nhân vật 3D và giọng đọc diễn xuất tự nhiên Gemini 2.5 TTS.'}
            </p>
            <label style={{ fontSize: 12.5, fontWeight: 700 }}>
              Google AI Studio Gemini API Key (tùy chọn — lưu riêng trong máy bạn)
              <input
                className="input"
                type="password"
                style={{ marginTop: 6 }}
                placeholder="AIza..."
                value={geminiKey}
                onChange={(e) => setGeminiKey(e.target.value)}
              />
            </label>
            <div className="row-between">
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-sm"
                style={{ textDecoration: 'none' }}
              >
                <ExternalLink size={13} />
                Lấy khóa 0đ tại AI Studio
              </a>
              <button className="btn btn-primary btn-sm" onClick={() => setShowKeyModal(false)}>
                <Check size={14} />
                Lưu & Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

export default App;
