import type {
  ActorPoseAtBeat,
  AspectRatio,
  CameraMotionType,
  CameraShotType,
  CharacterSpec,
  CinemaProject,
  DialogueBeat,
  DirectedShot,
  EmotionId,
  GeminiVoiceName,
  GestureId,
  Prop3DId,
  RenderEngineId,
  SceneEnvId,
  ScriptLintWarning,
  StoryMoodId,
  TimeOfDay,
  WeatherEffectId,
} from './types';

export const BUILTIN_CHARACTERS: CharacterSpec[] = [
  {
    id: 'khoai',
    name: 'Khoai',
    aliases: ['khoai', 'tiều phu', 'chàng trai nghèo', 'chàng tiều phu'],
    role: 'Chàng tiều phu nghèo thật thà',
    hairStyle: 'bun-folk',
    outfit: 'folk-robe',
    skinColor: '#f3c39f',
    hairColor: '#3a2c26',
    shirtColor: '#a67b4d',
    accentColor: '#e9dec7',
    pantsColor: '#5a4332',
    shoeColor: '#3c2b21',
    voiceGemini: 'Puck',
    voiceVieneu: 'Quốc Tuấn',
    voiceEdge: 'vi-VN-NamMinhNeural',
    scaleHeight: 0.98,
  },
  {
    id: 'but',
    name: 'Ông Bụt',
    aliases: ['bụt', 'ông bụt', 'but', 'tiên ông'],
    role: 'Ông Bụt râu bạc hiền từ',
    hairStyle: 'sage-hat',
    outfit: 'sage-robe',
    skinColor: '#f6d2b6',
    hairColor: '#eef2f6',
    shirtColor: '#f4efe2',
    accentColor: '#d9a441',
    pantsColor: '#d8ceb9',
    shoeColor: '#6d5139',
    hasBeard: true,
    voiceGemini: 'Fenrir',
    voiceVieneu: 'Thiện Minh',
    voiceEdge: 'vi-VN-NamMinhNeural',
    scaleHeight: 1.04,
  },
  {
    id: 'nam',
    name: 'Nam',
    aliases: ['nam', 'du học sinh', 'du học sinh nam', 'con trai'],
    role: 'Du học sinh trẻ năng động',
    hairStyle: 'spiky',
    outfit: 'tshirt',
    skinColor: '#f5ccb0',
    hairColor: '#2c2220',
    shirtColor: '#f4f6f9',
    accentColor: '#2b6cb0',
    pantsColor: '#364968',
    shoeColor: '#c53030',
    voiceGemini: 'Puck',
    voiceVieneu: 'Hải Đăng',
    voiceEdge: 'vi-VN-NamMinhNeural',
    scaleHeight: 1.0,
  },
  {
    id: 'minh',
    name: 'Minh',
    aliases: ['minh', 'bạn', 'bạn nam', 'đồng nghiệp'],
    role: 'Bạn học áo xanh lá',
    hairStyle: 'side-part',
    outfit: 'polo',
    skinColor: '#f3c8aa',
    hairColor: '#4e3829',
    shirtColor: '#3fa364',
    accentColor: '#2b7a48',
    pantsColor: '#4a5568',
    shoeColor: '#423730',
    voiceGemini: 'Orus',
    voiceVieneu: 'Minh Đức',
    voiceEdge: 'vi-VN-NamMinhNeural',
    scaleHeight: 1.0,
  },
  {
    id: 'me',
    name: 'Mẹ',
    aliases: ['mẹ', 'me', 'mẹ nghèo', 'mẹ quê', 'bà lão', 'bà ngư'],
    role: 'Mẹ quê hiền hậu khăn vấn',
    hairStyle: 'elder-bun',
    outfit: 'folk-robe',
    skinColor: '#ecc09f',
    hairColor: '#5c5350',
    shirtColor: '#8d7564',
    accentColor: '#6d513e',
    pantsColor: '#463f3c',
    shoeColor: '#382c26',
    voiceGemini: 'Aoede',
    voiceVieneu: 'Đoan Trang',
    voiceEdge: 'vi-VN-HoaiMyNeural',
    scaleHeight: 0.94,
  },
  {
    id: 'phu-ong',
    name: 'Phú ông',
    aliases: ['phú ông', 'phu ong', 'trịnh hâm', 'kẻ gian'],
    role: 'Phú ông tham lam áo gấm',
    hairStyle: 'folk-cap',
    outfit: 'noble-robe',
    skinColor: '#f0c5a5',
    hairColor: '#2a2224',
    shirtColor: '#6d8452',
    accentColor: '#6b3fa0',
    pantsColor: '#3d3345',
    shoeColor: '#2c2224',
    voiceGemini: 'Orus',
    voiceVieneu: 'Phạm Tuyên',
    voiceEdge: 'vi-VN-NamMinhNeural',
    scaleHeight: 1.03,
  },
  {
    id: 'linh',
    name: 'Linh',
    aliases: ['linh', 'cô gái', 'nữ sinh', 'bạn gái', 'em gái'],
    role: 'Cô gái hiện đại dễ mến',
    hairStyle: 'long-bob',
    outfit: 'polo',
    skinColor: '#f8d4bc',
    hairColor: '#2d201d',
    shirtColor: '#e05a6d',
    accentColor: '#fff5f5',
    pantsColor: '#374151',
    shoeColor: '#27272a',
    voiceGemini: 'Kore',
    voiceVieneu: 'Ngọc Huyền',
    voiceEdge: 'vi-VN-HoaiMyNeural',
    scaleHeight: 0.95,
  },
];

export const SCENE_ENVS: Array<{ id: SceneEnvId; name: string; aliases: string[] }> = [
  { id: 'ben-song', name: 'Bến sông cổ tích', aliases: ['bến sông', 'ben-song', 'ben song', 'bờ sông', 'sông'] },
  { id: 'phong-tro', name: 'Phòng trọ đêm', aliases: ['phòng trọ', 'phong-tro', 'phong tro', 'phòng ngủ'] },
  { id: 'nha-tranh', name: 'Nhà tranh làng quê', aliases: ['nhà tranh', 'nha-tranh', 'nha tranh', 'nhà quê', 'trong nhà ở quê'] },
  { id: 'tau-dien', name: 'Tàu điện thành phố', aliases: ['tàu điện', 'tau-dien', 'tau dien', 'ga tàu', 'xe buýt'] },
  { id: 'thuyen-ham', name: 'Thuyền gỗ trên sông', aliases: ['thuyền', 'thuyen-ham', 'thuyen', 'thuyền gỗ'] },
  { id: 'cho-que', name: 'Chợ quê đèn lồng', aliases: ['chợ quê', 'cho-que', 'cho que', 'chợ'] },
];

export interface SampleCinemaScript {
  id: string;
  title: string;
  subtitle: string;
  aspect: AspectRatio;
  script: string;
}

export const SAMPLE_CINEMA_SCRIPTS: SampleCinemaScript[] = [
  {
    id: 'co-tich-riu-vang',
    title: 'Chàng Tiều Phu Và Chiếc Rìu Vàng',
    subtitle: 'Cổ tích 3D · Hoàng hôn mây hồng + Phép màu Ông Bụt',
    aspect: '9:16',
    script: `TÊN: Chàng Tiều Phu Và Chiếc Rìu Vàng
KHUNG: 9:16
NHẠC: co-tich
VAI: Khoai = chàng trai nghèo; Bụt = ông Bụt; Phú ông = phú ông; Mẹ = mẹ nghèo

CẢNH: bến sông, chiều | Khoai
[Khoai: ôm đầu, sốc]
KỂ: Chiều buông mây hồng rực rỡ trên bến sông vắng, chàng tiều phu lỡ tay đánh rơi chiếc rìu xuống nước.
[SFX: splash]
Khoai (khóc, quỳ): Trời ơi! Nhà con chỉ có mỗi chiếc rìu sắt ấy để đốn củi nuôi mẹ thôi!
VÀO: Bụt (hiền, làm phép, hào quang)
[SFX: magic]
Bụt (hiền, làm phép, cầm quả cầu phép): Vì sao con khóc? Để ta giúp con tìm lại chiếc rìu nhé.
Bụt (cười, cầm rìu vàng): Chiếc rìu bằng vàng sáng chói này có phải của con không?
Khoai (buồn): Dạ không thưa ông Bụt, rìu của con chỉ là rìu sắt cũ thôi ạ.
Bụt (cười): Con thật thà đáng quý lắm! Ta tặng con luôn cả ba chiếc rìu này!

CẢNH: nhà tranh, sáng | Khoai, Mẹ
KỂ: Chàng tiều phu mừng rỡ mang rìu về căn nhà tranh nơi mẹ già đang ngóng đợi.
Mẹ (cười): Ơn trời, ở hiền thì lúc nào cũng gặp lành con ạ.

KẾT: NGƯỜI THẬT THÀ | KHÔNG BAO GIỜ THIỆT`,
  },
  {
    id: 'bat-mi-cua-me',
    title: 'Bát Mì Của Mẹ',
    subtitle: 'Đời thường 3D · Phòng trọ đêm ấm áp + Ánh đèn thành phố',
    aspect: '9:16',
    script: `TÊN: Bát Mì Của Mẹ
KHUNG: 9:16
NHẠC: nhe-nhang
VAI: Nam = du học sinh nam; Mẹ = mẹ quê

CẢNH: phòng trọ, đêm | Nam
KỂ: Mười một giờ đêm nơi phòng trọ xứ người, ánh đèn thành phố ngoài khung cửa vẫn sáng rực.
Nam (ngẫm nghĩ): Lại thêm một ngày làm thêm mỏi nhừ, chỉ thèm một bát cơm nóng mẹ nấu.
Nam (cười, gọi điện): Alo mẹ ơi, tối nay ở nhà trời có lạnh không ạ?

CẢNH: nhà tranh, sáng | Mẹ, Nam
Mẹ (lo, cầm bát cơm): Con ăn cơm chưa? Đi làm nhớ giữ gìn sức khỏe, đừng ăn mì gói mãi nhé con.
Nam (cười, vẫy tay): Con ăn rồi mẹ ạ, có cả canh cá ngon lắm, mẹ cứ yên tâm ngủ sớm đi nhé!
KỂ: Mẹ im lặng một nhịp, rồi khẽ mỉm cười hiền hậu qua màn hình điện thoại.

KẾT: ĐI XA MẤY NĂM | MẸ VẪN CHỈ HỎI MỘT CÂU`,
  },
  {
    id: 'tau-dien-tieng-viet',
    title: 'Nói Xấu Bằng Tiếng Việt Trên Tàu Điện',
    subtitle: 'Hài hước 3D · Tàu điện sáng + 2 nhân vật đối thoại',
    aspect: '9:16',
    script: `TÊN: Nói Xấu Bằng Tiếng Việt
KHUNG: 9:16
NHẠC: vui-tuoi
VAI: Nam = du học sinh nam; Minh = bạn nam

CẢNH: tàu điện, sáng | Nam, Minh
KỂ: Sáng thứ hai trên chuyến tàu điện đông người, hai chàng du học sinh hào hứng trò chuyện.
Minh (cười, chỉ tay): Ông nhìn anh đứng góc kia kìa, mặc áo giống hệt mình luôn!
Nam (ngạc nhiên): Nói bé thôi ông ơi, nhỡ đâu người ta cũng là người Việt thì quê chết!
Minh (vênh): Làm gì có chuyện trùng hợp thế, ở đây toàn người bản xứ thôi.
VÀO: Linh (cười, vẫy tay)
Linh (cười, vẫy tay): Chào hai anh đồng hương nha, em nghe hết nãy giờ rồi đó!
[SFX: shock]
Nam (sốc, ôm đầu): Trời đất ơi, mình đã bảo mà không chịu nghe!

KẾT: Ở ĐÂU CŨNG CÓ ĐỒNG HƯƠNG | NHỚ NÓI KHẼ THÔI NHA`,
  },
  {
    id: 'luc-van-tien-3d',
    title: 'Lục Vân Tiên Gặp Ông Ngư (16:9 Ngang)',
    subtitle: 'Cổ tích 3D Ngang · Thuyền gỗ trên sông + Mây chiều',
    aspect: '16:9',
    script: `TÊN: Lục Vân Tiên Gặp Ông Ngư
KHUNG: 16:9
NHẠC: co-tich
VAI: Khoai = chàng trai nghèo; Bụt = ông Bụt; Phú ông = phú ông; Mẹ = mẹ nghèo

CẢNH: thuyền gỗ, sáng | Bụt, Mẹ, Phú ông
KỂ: Sáng sớm trên dòng sông rộng, con thuyền gỗ mui lá khẽ trôi giữa làn nước trong xanh.
Phú ông (giận, chỉ tay): Xô tên thư sinh xuống sông cho rảnh nợ, khỏi cản đường ta!
VÀO: Khoai (sốc, đáp từ trên trời, cầm sách)
[SFX: impact]
[SFX: splash]
Mẹ (lo, ôm đầu): Trời ơi mau kéo cậu thư sinh lên thuyền ngay ông ơi!
Bụt (hiền, vẫy tay): Đừng lo, nắm chặt tay lão, ta kéo con lên ngay đây!
Khoai (cười, cầm sách): Đa tạ ân nhân cứu mạng, ơn này suốt đời con không bao giờ quên!

KẾT: Ở HIỀN GẶP LÀNH | ĐẠO NGHĨA SÁNG MÃI`,
  },
];

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

function resolveEnv(raw: string): SceneEnvId | null {
  const n = norm(raw);
  for (const env of SCENE_ENVS) {
    if (norm(env.id) === n || env.aliases.some((a) => n.includes(norm(a)))) return env.id;
  }
  return null;
}

function resolveEmotion(tags: string): EmotionId | null {
  const n = norm(tags);
  if (n.includes('khoc')) return 'cry';
  if (n.includes('cuoi') || n.includes('vui') || n.includes('mung')) return 'happy';
  if (n.includes('buon')) return 'sad';
  if (n.includes('lo') || n.includes('am ap')) return 'worried';
  if (n.includes('soc') || n.includes('hoang')) return 'shock';
  if (n.includes('gian') || n.includes('tuc')) return 'angry';
  if (n.includes('venh')) return 'smug';
  if (n.includes('hien')) return 'serene';
  if (n.includes('ngac nhien') || n.includes('ngam nghi')) return 'surprised';
  return null;
}

function resolveGesture(tags: string): GestureId | null {
  const n = norm(tags);
  if (n.includes('lam phep')) return 'cast-magic';
  if (n.includes('om dau')) return 'head-hold';
  if (n.includes('quy')) return 'kneel';
  if (n.includes('vay tay')) return 'wave';
  if (n.includes('chi tay')) return 'point';
  if (n.includes('goi dien')) return 'call-phone';
  if (n.includes('ngam nghi') || n.includes('suy nghi')) return 'think';
  if (n.includes('di bo') || n.includes('buoc')) return 'walk';
  if (n.includes('dap') || n.includes('tren troi')) return 'drop-land';
  if (n.includes('cam ')) return 'hold-prop';
  return null;
}

function resolveProp(tags: string): Prop3DId {
  const n = norm(tags);
  if (n.includes('riu vang')) return 'golden-axe';
  if (n.includes('riu')) return 'iron-axe';
  if (n.includes('goi dien') || n.includes('dien thoai')) return 'phone';
  if (n.includes('bat')) return 'rice-bowl';
  if (n.includes('sach') || n.includes('thu')) return 'scroll';
  if (n.includes('bac') || n.includes('tien')) return 'silver-ingot';
  if (n.includes('den long')) return 'lantern';
  if (n.includes('qua cau') || n.includes('phep')) return 'magic-orb';
  return 'none';
}

function resolveMotionPreset(tags: string): ActorPoseAtBeat['motionPreset'] | undefined {
  const n = norm(tags);
  if (n.includes('tren troi') || n.includes('dap') || n.includes('nut dat')) return 'drop-crack';
  if (n.includes('hao quang') || n.includes('bay')) return 'float-aura';
  if (n.includes('di bo') || n.includes('buoc vao')) return 'walk-in';
  if (n.includes('rung') || n.includes('soc')) return 'shake-shock';
  return undefined;
}

function estimateSpeechSec(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Number(Math.max(2.0, Math.min(9.5, words / 4.1 + 0.65)).toFixed(2));
}

function findOrMakeCharacter(
  aliasKey: string,
  desc: string,
  pool: CharacterSpec[]
): CharacterSpec {
  const nk = norm(aliasKey);
  const nd = norm(desc);
  const existing = pool.find(
    (c) =>
      norm(c.id) === nk ||
      norm(c.name) === nk ||
      c.aliases.some((a) => norm(a) === nk || norm(a) === nd)
  );
  if (existing) {
    return {
      ...existing,
      id: nk.replace(/\s+/g, '-') || existing.id,
      name: aliasKey.trim(),
      aliases: Array.from(new Set([...existing.aliases, nk, aliasKey.trim().toLowerCase()])),
    };
  }
  const tpl =
    BUILTIN_CHARACTERS.find((c) =>
      c.aliases.some((a) => nd.includes(norm(a)) || nk.includes(norm(a)))
    ) || BUILTIN_CHARACTERS[pool.length % BUILTIN_CHARACTERS.length];

  const isFemale = /me|ba |co |chi |nu |linh|lan|hoa/i.test(`${nk} ${nd}`);
  return {
    ...tpl,
    id: nk.replace(/\s+/g, '-') || `char-${pool.length}`,
    name: aliasKey.trim(),
    aliases: [nk, aliasKey.trim().toLowerCase()],
    role: desc.trim() || tpl.role,
    hairStyle: isFemale ? 'long-bob' : tpl.hairStyle,
    voiceVieneu: isFemale ? 'Ngọc Huyền' : 'Quốc Tuấn',
    voiceEdge: isFemale ? 'vi-VN-HoaiMyNeural' : 'vi-VN-NamMinhNeural',
  };
}

function defaultVoiceDirection(isNarrator: boolean, emotion?: EmotionId): string {
  if (isNarrator) {
    return 'Đọc giọng kể chuyện tiếng Việt trầm ấm, tự nhiên như người kể thật, ngắt nhịp có hồn, không cứng nhắc.';
  }
  switch (emotion) {
    case 'cry':
      return 'Đọc giọng tiếng Việt nghẹn ngào, hơi run nhẹ như sắp khóc, chậm rãi đầy cảm xúc.';
    case 'sad':
    case 'worried':
      return 'Đọc giọng trầm buồn, dịu nhẹ, ngân nhẹ cuối câu thật tự nhiên.';
    case 'happy':
      return 'Đọc giọng vui tươi, ấm áp, có nét cười tự nhiên trong lời nói.';
    case 'shock':
    case 'surprised':
      return 'Đọc giọng bất ngờ, nhấn mạnh cảm xúc tự nhiên như đời thực.';
    case 'angry':
      return 'Đọc giọng dứt khoát, hơi gắt đầy uy lực, giàu cảm xúc.';
    case 'serene':
      return 'Đọc giọng hiền từ, điềm đạm, ấm áp như ông tiên kể chuyện.';
    default:
      return 'Đọc thoại tiếng Việt tự nhiên đời thường, truyền cảm, có nhấn nhá như diễn viên lồng tiếng.';
  }
}

/**
 * Compiles plain Vietnamese script -> Directed 3D Shots + Voice-First Dialogue Beats!
 * Supports AI-generated customCharacters (with Three.js customCode), customSceneCode,
 * weather effects, expressive Vietnamese voiceDirections, and real audio durations.
 */
export function compileCinemaScript(
  scriptText: string,
  options: {
    engine?: RenderEngineId;
    weather?: WeatherEffectId;
    customCharacters?: CharacterSpec[];
    customSceneCode?: string;
    voiceDirections?: string[];
    aiIdea?: string;
    beatDurations?: number[];
    audioUrls?: Array<string | undefined>;
    audioEnvelope?: number[];
  } = {}
): { project: CinemaProject; warnings: ScriptLintWarning[] } {
  const lines = scriptText.split(/\r?\n/);
  const warnings: ScriptLintWarning[] = [];

  let title = 'Phim Hoạt Hình 3D Thuần Code';
  let aspect: AspectRatio = '9:16';
  let mood: StoryMoodId = 'co-tich';
  const characters: CharacterSpec[] = [];
  const roleMap = new Map<string, CharacterSpec>();

  // Priority 1: AI-generated custom characters (with bespoke Three.js customCode!)
  (options.customCharacters || []).forEach((c) => {
    const fixed: CharacterSpec = {
      ...c,
      voiceGemini: (c.voiceGemini as GeminiVoiceName) || 'Kore',
      aliases: Array.from(new Set([...(c.aliases || []), norm(c.id), norm(c.name)])),
    };
    characters.push(fixed);
    roleMap.set(norm(fixed.id), fixed);
    roleMap.set(norm(fixed.name), fixed);
    fixed.aliases.forEach((a) => roleMap.set(norm(a), fixed));
  });

  // Priority 2: Built-in characters (don't overwrite AI custom characters with same alias)
  BUILTIN_CHARACTERS.forEach((c) => {
    if (!characters.some((x) => norm(x.id) === norm(c.id))) {
      characters.push(c);
    }
    if (!roleMap.has(norm(c.id))) roleMap.set(norm(c.id), c);
    if (!roleMap.has(norm(c.name))) roleMap.set(norm(c.name), c);
    c.aliases.forEach((a) => {
      if (!roleMap.has(norm(a))) roleMap.set(norm(a), c);
    });
  });

  const shots: DirectedShot[] = [];
  const beats: DialogueBeat[] = [];
  let cursor = 0;
  let sceneIndex = 0;
  let currentEnv: SceneEnvId = 'ben-song';
  let currentTod: TimeOfDay = 'chieu';
  let currentActors: ActorPoseAtBeat[] = [];
  let pendingSfx: DialogueBeat['sfx'] = 'none';
  let beatIdx = 0;

  const layoutActors = (actorIds: string[], asp: AspectRatio): ActorPoseAtBeat[] => {
    const n = actorIds.length;
    const spread = asp === '9:16' ? 0.96 : 1.28;
    return actorIds.map((id, i) => {
      const x = n === 1 ? 0 : (i - (n - 1) / 2) * spread;
      const z = n > 2 && i % 2 === 1 ? -0.2 : 0;
      const rotY = x < -0.15 ? 0.16 : x > 0.15 ? -0.16 : 0;
      const existing = currentActors.find((a) => a.characterId === id);
      if (existing) {
        return { ...existing, x, z, rotY };
      }
      return {
        characterId: id,
        x,
        z,
        rotY,
        scale: 1,
        emotion: 'neutral',
        gesture: 'idle',
        prop: 'none',
        motionPreset: 'none',
      };
    });
  };

  const cameraMotions: CameraMotionType[] = ['dolly', 'pan', 'orbit', 'crane', 'dolly'];

  const pushBeatAndShot = (params: {
    speakerId?: string;
    speakerName: string;
    isNarrator: boolean;
    text: string;
    cameraType: CameraShotType;
    speakerEmotion?: EmotionId;
    headlineTop?: string;
    headlineBottom?: string;
    envOverride?: SceneEnvId;
    todOverride?: TimeOfDay;
  }) => {
    const ch = params.speakerId
      ? characters.find((c) => c.id === params.speakerId)
      : undefined;
    const measuredDur = options.beatDurations?.[beatIdx];
    const dur =
      typeof measuredDur === 'number' && measuredDur > 0.3
        ? Number(measuredDur.toFixed(2))
        : estimateSpeechSec(params.text);

    const start = Number(cursor.toFixed(2));
    const end = Number((start + dur).toFixed(2));
    const customDir = options.voiceDirections?.[beatIdx];

    beats.push({
      id: `b${String(beatIdx + 1).padStart(2, '0')}`,
      index: beatIdx + 1,
      sceneIndex,
      startSec: start,
      durationSec: dur,
      speakerId: ch?.id,
      speakerName: params.speakerName,
      isNarrator: params.isNarrator,
      text: params.text,
      voiceGemini: params.isNarrator ? 'Charon' : ch?.voiceGemini || 'Puck',
      voiceDirection: customDir || defaultVoiceDirection(params.isNarrator, params.speakerEmotion),
      voiceVieneu: ch?.voiceVieneu || 'Thiện Minh',
      voiceEdge: ch?.voiceEdge || 'vi-VN-NamMinhNeural',
      sfx: pendingSfx,
      audioUrl: options.audioUrls?.[beatIdx],
    });
    pendingSfx = 'none';

    shots.push({
      id: `shot-${beatIdx + 1}`,
      sceneIndex,
      envId: params.envOverride || currentEnv,
      timeOfDay: params.todOverride || currentTod,
      startSec: start,
      endSec: end,
      cameraType: params.cameraType,
      cameraMotion: cameraMotions[beatIdx % cameraMotions.length],
      focusActorId: ch?.id || currentActors[0]?.characterId,
      headlineTop: params.headlineTop,
      headlineBottom: params.headlineBottom,
      actors: currentActors.map((a) => ({ ...a })),
    });

    currentActors.forEach((a) => {
      if (a.motionPreset === 'drop-crack') a.motionPreset = 'none';
    });

    cursor = end;
    beatIdx++;
  };

  lines.forEach((raw, idx) => {
    const lineNum = idx + 1;
    const line = raw.trim();
    if (!line || line.startsWith('//') || line.startsWith('#')) return;

    if (/^TÊN\s*:/i.test(line)) {
      title = line.replace(/^TÊN\s*:/i, '').trim() || title;
      return;
    }
    if (/^KHUNG\s*:/i.test(line)) {
      const val = norm(line.replace(/^KHUNG\s*:/i, ''));
      aspect = val.includes('16:9') || val.includes('ngang') ? '16:9' : '9:16';
      return;
    }
    if (/^NHẠC\s*:/i.test(line)) {
      const val = norm(line.replace(/^NHẠC\s*:/i, ''));
      if (val.includes('khong') || val.includes('tat')) mood = 'none';
      else if (val.includes('kich')) mood = 'kich-tinh';
      else if (val.includes('vui')) mood = 'vui-tuoi';
      else if (val.includes('nhe')) mood = 'nhe-nhang';
      else mood = 'co-tich';
      return;
    }
    if (/^VAI\s*:/i.test(line)) {
      line
        .replace(/^VAI\s*:/i, '')
        .split(';')
        .forEach((chunk) => {
          const [k, v] = chunk.split('=').map((s) => s?.trim());
          if (!k) return;
          const ch = findOrMakeCharacter(k, v || k, characters);
          if (!characters.some((c) => c.id === ch.id)) characters.push(ch);
          roleMap.set(norm(k), ch);
          roleMap.set(norm(ch.name), ch);
        });
      return;
    }

    if (/^CẢNH\s*:/i.test(line)) {
      sceneIndex++;
      const body = line.replace(/^CẢNH\s*:/i, '').trim();
      const [locPart, castPart] = body.split('|').map((s) => (s || '').trim());
      const [rawLoc, rawTod] = locPart.split(',').map((s) => (s || '').trim());
      const env = resolveEnv(rawLoc);
      if (!env) {
        warnings.push({
          line: lineNum,
          message: `Chưa có cảnh "${rawLoc}" — dùng tạm "ben-song". Các cảnh sẵn: ${SCENE_ENVS.map((e) => e.name).join(', ')}.`,
        });
      }
      currentEnv = env || 'ben-song';
      const nTod = norm(rawTod || 'sang');
      currentTod = nTod.includes('dem') ? 'dem' : nTod.includes('chieu') ? 'chieu' : 'sang';

      const castNames = (castPart || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const ids: string[] = [];
      castNames.forEach((cn) => {
        const ch = roleMap.get(norm(cn)) || findOrMakeCharacter(cn, cn, characters);
        roleMap.set(norm(cn), ch);
        if (!characters.some((c) => c.id === ch.id)) characters.push(ch);
        ids.push(ch.id);
      });
      currentActors = [];
      currentActors = layoutActors(ids, aspect);
      return;
    }

    if (/^VÀO\s*:/i.test(line)) {
      const rest = line.replace(/^VÀO\s*:/i, '').trim();
      const m = rest.match(/^([^(]+)(?:\(([^)]+)\))?/);
      if (m) {
        const cn = m[1].trim();
        const tags = m[2] || '';
        const ch = roleMap.get(norm(cn)) || findOrMakeCharacter(cn, cn, characters);
        roleMap.set(norm(cn), ch);
        if (!characters.some((c) => c.id === ch.id)) characters.push(ch);

        const nextIds = Array.from(
          new Set([...currentActors.map((a) => a.characterId), ch.id])
        );
        const relaid = layoutActors(nextIds, aspect);
        const added = relaid.find((a) => a.characterId === ch.id);
        if (added) {
          added.emotion = resolveEmotion(tags) || 'serene';
          added.gesture = resolveGesture(tags) || 'idle';
          added.prop = resolveProp(tags);
          added.motionPreset = resolveMotionPreset(tags) || 'float-aura';
        }
        currentActors = relaid;
      }
      return;
    }

    const sfxM = line.match(/^\[SFX\s*:\s*([^\]]+)\]$/i);
    if (sfxM) {
      const s = norm(sfxM[1]);
      if (s.includes('splash') || s.includes('nuoc')) pendingSfx = 'splash';
      else if (s.includes('magic') || s.includes('phep')) pendingSfx = 'magic';
      else if (s.includes('impact') || s.includes('dap')) pendingSfx = 'impact';
      else if (s.includes('shock') || s.includes('soc')) pendingSfx = 'shock';
      else if (s.includes('foot') || s.includes('buoc')) pendingSfx = 'footsteps';
      else pendingSfx = 'whoosh';
      return;
    }

    const dirM = line.match(/^\[([^:\]]+)\s*:\s*([^\]]+)\]$/);
    if (dirM) {
      const targetName = dirM[1].trim();
      const tags = dirM[2].trim();
      const ch = roleMap.get(norm(targetName));
      const pose = currentActors.find((a) => a.characterId === ch?.id);
      if (pose) {
        const emo = resolveEmotion(tags);
        const gest = resolveGesture(tags);
        const prop = resolveProp(tags);
        const mot = resolveMotionPreset(tags);
        if (emo) pose.emotion = emo;
        if (gest) pose.gesture = gest;
        if (prop !== 'none') pose.prop = prop;
        if (mot) pose.motionPreset = mot;
      } else {
        warnings.push({
          line: lineNum,
          message: `Không tìm thấy vai "${targetName}" trong cảnh hiện tại.`,
        });
      }
      return;
    }

    if (/^KẾT\s*:/i.test(line)) {
      const [top, bot] = line
        .replace(/^KẾT\s*:/i, '')
        .split('|')
        .map((s) => (s || '').trim());
      pushBeatAndShot({
        speakerName: 'Kết phim',
        isNarrator: true,
        text: [top, bot].filter(Boolean).join('. '),
        cameraType: 'wide',
        headlineTop: top || title,
        headlineBottom: bot || '',
        envOverride: 'ket-phim',
        todOverride: 'dem',
      });
      return;
    }

    if (/^KỂ\s*:/i.test(line)) {
      const text = line.replace(/^KỂ\s*:/i, '').trim();
      if (sceneIndex === 0) sceneIndex = 1;
      pushBeatAndShot({
        speakerName: 'Người kể chuyện',
        isNarrator: true,
        text,
        cameraType: currentActors.length >= 2 ? 'two-shot' : 'wide',
      });
      return;
    }

    const dlgM = line.match(/^([^(:]+?)(?:\s*\(([^)]+)\))?\s*:\s*(.+)$/);
    if (dlgM) {
      const spRaw = dlgM[1].trim();
      const tags = dlgM[2] || '';
      const text = dlgM[3].trim();
      const ch = roleMap.get(norm(spRaw)) || findOrMakeCharacter(spRaw, spRaw, characters);
      roleMap.set(norm(spRaw), ch);
      if (!characters.some((c) => c.id === ch.id)) characters.push(ch);

      let pose = currentActors.find((a) => a.characterId === ch.id);
      if (!pose) {
        const nextIds = [...currentActors.map((a) => a.characterId), ch.id];
        currentActors = layoutActors(nextIds, aspect);
        pose = currentActors.find((a) => a.characterId === ch.id);
      }
      if (pose) {
        const emo = resolveEmotion(tags);
        const gest = resolveGesture(tags);
        const prop = resolveProp(tags);
        const mot = resolveMotionPreset(tags);
        if (emo) pose.emotion = emo;
        if (gest) pose.gesture = gest;
        if (prop !== 'none') pose.prop = prop;
        if (mot) pose.motionPreset = mot;
      }

      // Smart Auto-Director Camera Shot alternation (Wide -> Close-up -> Two-shot!)
      const cam: CameraShotType =
        pose?.emotion === 'cry' || pose?.emotion === 'shock'
          ? 'closeup'
          : beatIdx % 3 === 1
            ? 'closeup'
            : currentActors.length >= 2
              ? 'two-shot'
              : 'wide';

      pushBeatAndShot({
        speakerId: ch.id,
        speakerName: ch.name,
        isNarrator: false,
        text,
        cameraType: cam,
        speakerEmotion: pose?.emotion,
      });
      return;
    }

    warnings.push({
      line: lineNum,
      message: `Chưa hiểu dòng "${line.slice(0, 42)}". Dùng CẢNH:, KỂ: hoặc Tên (cảm xúc): lời thoại.`,
    });
  });

  const totalDurationSec = Number(Math.max(3, cursor).toFixed(2));

  return {
    project: {
      id: `anima-${Date.now()}`,
      title,
      engine: options.engine || 'anime3d',
      aspect,
      fps: 30,
      mood,
      weather: options.weather || 'auto',
      showSubtitles: true,
      scriptText,
      aiIdea: options.aiIdea,
      customSceneCode: options.customSceneCode,
      characters,
      shots,
      beats,
      totalDurationSec,
      audioEnvelope: options.audioEnvelope,
      updatedAt: Date.now(),
    },
    warnings,
  };
}

export function buildAiScriptPrompt(): string {
  return `Hãy viết kịch bản phim hoạt hình 3D tiếng Việt ngắn (~45-60 giây) ĐÚNG ĐỊNH DẠNG sau để xưởng phim AnimaCode Studio dựng tự động thành video 1080p:

TÊN: <Tên phim ngắn gọn ấn tượng>
KHUNG: 9:16
NHẠC: co-tich (chọn: co-tich | nhe-nhang | kich-tinh | vui-tuoi)
VAI: Khoai = chàng trai nghèo; Bụt = ông Bụt; Mẹ = mẹ quê

CẢNH: <tên cảnh>, <sáng|chiều|đêm> | Vai1, Vai2
[Vai1: ôm đầu, sốc]
KỂ: Lời dẫn chuyện ngắn gọn, giàu hình ảnh.
[SFX: splash]
Vai1 (khóc, quỳ): Lời thoại tự nhiên, ngắn gọn khoảng 10-18 từ.
VÀO: Vai3 (hiền, làm phép, hào quang)
[SFX: magic]
Vai3 (cười, cầm rìu vàng): Lời đáp lại...

KẾT: DÒNG TIÊU ĐỀ NGẮN | THÔNG ĐIỆP ĐỌNG LẠI

Cảnh 3D có sẵn: bến sông, phòng trọ, nhà tranh, tàu điện, thuyền gỗ, chợ quê.
Vai mẫu: Khoai, Bụt, Nam, Minh, Mẹ, Phú ông, Linh (hoặc tự đặt tên mới sau VAI:).
Cảm xúc: cười, buồn, khóc, lo, sốc, giận, vênh, hiền, ngạc nhiên.
Cử chỉ: vẫy tay, chỉ tay, ôm đầu, quỳ, làm phép, gọi điện, ngẫm nghĩ, đi bộ, đáp từ trên trời, hào quang.
Đạo cụ 3D: cầm rìu vàng, cầm rìu sắt, cầm bát cơm, cầm sách, cầm bạc, cầm đèn lồng, cầm quả cầu phép, gọi điện.
SFX: splash, magic, impact, shock, footsteps, whoosh.

Chủ đề câu chuyện tôi muốn làm là: [NHẬP Ý TƯỞNG CỦA BẠN]`;
}
