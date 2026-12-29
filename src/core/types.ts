export type RenderEngineId = 'anime3d' | 'story2d';
export type AspectRatio = '9:16' | '16:9';

export type SceneEnvId =
  | 'ben-song'
  | 'phong-tro'
  | 'nha-tranh'
  | 'tau-dien'
  | 'thuyen-ham'
  | 'cho-que'
  | 'ket-phim';

export type TimeOfDay = 'sang' | 'chieu' | 'dem';

export type WeatherEffectId =
  | 'auto'
  | 'none'
  | 'sakura'
  | 'snow'
  | 'rain'
  | 'fireflies'
  | 'embers';

export type GeminiVoiceName =
  | 'Charon'
  | 'Kore'
  | 'Aoede'
  | 'Puck'
  | 'Fenrir'
  | 'Leda'
  | 'Zephyr'
  | 'Orus';

export type CameraShotType =
  | 'wide'
  | 'two-shot'
  | 'closeup'
  | 'low-hero'
  | 'over-shoulder';

export type CameraMotionType = 'dolly' | 'pan' | 'orbit' | 'crane' | 'handheld';

export type HairStyle3D =
  | 'spiky'      // Tóc dựng thanh niên (Nam, du học sinh)
  | 'bun-folk'   // Búi tóc cổ tích (Khoai, Vân Tiên)
  | 'elder-bun'  // Khăn vấn / búi tóc bà lão (Mẹ, Bà Ngư)
  | 'sage-hat'   // Tóc trắng + búi / khăn tiên ông (Ông Bụt)
  | 'side-part'  // Tóc rẽ ngôi hiện đại (Bạn trai, văn phòng)
  | 'long-bob'   // Tóc dài mượt bay gió (Nữ chính)
  | 'folk-cap';  // Mũ phú ông / kẻ gian

export type OutfitStyle3D =
  | 'tshirt'     // Áo thun hiện đại có sọc ngực
  | 'polo'       // Áo sơ mi / polo cài nút
  | 'folk-robe'  // Áo bà ba / áo cổ tích có khăn cổ
  | 'sage-robe'  // Áo choàng dài Ông Bụt có đai
  | 'noble-robe';// Áo dài gấm Phú Ông

export type EmotionId =
  | 'neutral'
  | 'happy'
  | 'sad'
  | 'cry'
  | 'worried'
  | 'shock'
  | 'angry'
  | 'smug'
  | 'serene'
  | 'surprised';

export type GestureId =
  | 'idle'
  | 'wave'
  | 'point'
  | 'hold-prop'
  | 'head-hold'
  | 'kneel'
  | 'cast-magic'
  | 'think'
  | 'walk'
  | 'call-phone'
  | 'drop-land';

export type Prop3DId =
  | 'none'
  | 'golden-axe'
  | 'iron-axe'
  | 'phone'
  | 'rice-bowl'
  | 'scroll'
  | 'silver-ingot'
  | 'lantern'
  | 'magic-orb';

export type VisemeId = 'closed' | 'aa' | 'oo' | 'ee' | 'uu' | 'mm';

export type StoryMoodId = 'none' | 'co-tich' | 'nhe-nhang' | 'kich-tinh' | 'vui-tuoi';

export interface CharacterSpec {
  id: string;
  name: string;
  aliases: string[];
  role: string;
  hairStyle: HairStyle3D;
  outfit: OutfitStyle3D;
  skinColor: string;
  hairColor: string;
  eyeColor?: string;
  shirtColor: string;
  accentColor: string;
  pantsColor: string;
  shoeColor: string;
  hasBeard?: boolean;
  hasConicalHat?: boolean;
  voiceGemini?: GeminiVoiceName;
  voiceVieneu: string; // e.g. 'Thiện Minh', 'Ngọc Huyền', 'Quốc Tuấn', 'Đoan Trang'
  voiceEdge: 'vi-VN-NamMinhNeural' | 'vi-VN-HoaiMyNeural';
  scaleHeight?: number;
  // AI-generated pure Three.js code adding bespoke sculpted accessories, hair strands, capes, wings, props!
  customCode?: string;
  isAiGenerated?: boolean;
}

export interface ActorPoseAtBeat {
  characterId: string;
  x: number; // world meters (-2.2..2.2)
  z: number; // world depth (-1.2..1.0)
  rotY: number; // facing radians
  scale: number;
  emotion: EmotionId;
  gesture: GestureId;
  prop: Prop3DId;
  motionPreset?: 'none' | 'drop-crack' | 'float-aura' | 'walk-in' | 'shake-shock';
  motionCode?: string;
}

export interface DirectedShot {
  id: string;
  sceneIndex: number;
  envId: SceneEnvId;
  timeOfDay: TimeOfDay;
  startSec: number;
  endSec: number;
  cameraType: CameraShotType;
  cameraMotion?: CameraMotionType;
  cameraCode?: string;
  focusActorId?: string;
  headlineTop?: string;
  headlineBottom?: string;
  actors: ActorPoseAtBeat[];
}

export interface DialogueBeat {
  id: string;
  index: number;
  sceneIndex: number;
  startSec: number;
  durationSec: number;
  speakerId?: string;
  speakerName: string;
  isNarrator: boolean;
  text: string;
  voiceGemini?: GeminiVoiceName;
  voiceDirection?: string; // Vietnamese acting direction for expressive Gemini TTS
  voiceVieneu: string;
  voiceEdge: 'vi-VN-NamMinhNeural' | 'vi-VN-HoaiMyNeural';
  sfx?: 'none' | 'splash' | 'magic' | 'impact' | 'whoosh' | 'footsteps' | 'shock';
  audioUrl?: string;
}

export interface ScriptLintWarning {
  line: number;
  message: string;
}

export interface CinemaProject {
  id: string;
  title: string;
  engine: RenderEngineId;
  aspect: AspectRatio;
  fps: 24 | 30 | 60;
  mood: StoryMoodId;
  weather?: WeatherEffectId;
  showSubtitles: boolean;
  scriptText: string;
  aiIdea?: string;
  customSceneCode?: string;
  characters: CharacterSpec[];
  shots: DirectedShot[];
  beats: DialogueBeat[];
  totalDurationSec: number;
  // Real 30Hz audio amplitude envelope (populated from Gemini TTS WAV or Python Voice-First pipeline!)
  audioEnvelope?: number[];
  updatedAt: number;
}

export interface CloudDeployConfig {
  githubRepo: string; // e.g. "haibanhvinhtuy1111/animacode-studio"
  githubToken: string; // Fine-grained PAT (Actions + Contents) stored locally in browser only
  ttsEngine: 'gemini' | 'vieneu' | 'edge';
  voiceCloneUrl?: string; // Optional 5-10s human reference WAV URL for VieNeu voice cloning
  quality: '720p' | '1080p';
  dualAspect: boolean;
}
