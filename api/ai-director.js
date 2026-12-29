/**
 * AnimaCode Studio V2 — Autonomous AI Director & Procedural 3D Character/Scene Codegen API
 * Works identically on Vercel Serverless Functions (0đ) and local Vite preview middleware.
 */

const TEXT_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.1-flash-lite',
  'gemini-flash-latest',
];

function buildFullFilmPrompt({ idea, aspect = '9:16', durationSec = 40 }) {
  const targetLines = Math.max(5, Math.min(10, Math.round(durationSec / 5)));
  return `Bạn là Đạo diễn Phim Hoạt Hình 3D + Lập trình viên Three.js xuất sắc tại xưởng AnimaCode Studio.
Nhiệm vụ: Từ ý tưởng ngắn của người dùng, hãy TỰ VIẾT TRỌN BỘ kịch bản giàu cảm xúc tự nhiên (không sáo rỗng, không cứng kiểu AI), TỰ CODE tạo hình 3D riêng cho từng nhân vật (customCode Three.js), và TỰ CODE vật thể bối cảnh riêng (customSceneCode Three.js).

Ý tưởng người dùng: "${idea}"
Khung hình: ${aspect} · Thời lượng mục tiêu: ~${durationSec} giây (~${targetLines} câu thoại/dẫn chuyện ngắn giàu cảm xúc).

QUY TẮC VIẾT KỊCH BẢN (trường "script"):
- Phải đúng chuẩn định dạng để bộ biên dịch đọc được 100%:
  TÊN: <Tên phim ngắn gọn ấn tượng>
  KHUNG: ${aspect}
  NHẠC: <co-tich | nhe-nhang | kich-tinh | vui-tuoi>
  VAI: <TênVai1> = <mô tả>; <TênVai2> = <mô tả>
  CẢNH: <bến sông | phòng trọ | nhà tranh | tàu điện | thuyền gỗ | chợ quê>, <sáng | chiều | đêm> | <TênVai1>
  KỂ: <Lời dẫn tự nhiên giàu hình ảnh, có dấu phẩy/dấu ba chấm tạo nhịp thở như người kể thật>
  [SFX: <splash | magic | impact | shock | footsteps | whoosh>]
  <TênVai1> (<cảm xúc>, <cử chỉ>): <Lời thoại đời thường tự nhiên, có thán từ như "trời ơi", "ơi", "nhé", "đấy" để giọng đọc nghe như người thật>
  VÀO: <TênVai2> (<cảm xúc>, <cử chỉ>, hào quang)
  KẾT: <DÒNG TIÊU ĐỀ NGẮN IN HOA> | <THÔNG ĐIỆP ĐỌNG LẠI>
- Cảm xúc hợp lệ: cười, buồn, khóc, lo, sốc, giận, vênh, hiền, ngạc nhiên.
- Cử chỉ hợp lệ: vẫy tay, chỉ tay, ôm đầu, quỳ, làm phép, gọi điện, ngẫm nghĩ, đi bộ, đáp từ trên trời, hào quang, cầm rìu vàng, cầm bát cơm, cầm sách, cầm đèn lồng, cầm quả cầu phép.

QUY TẮC TỰ CODE VẼ NHÂN VẬT 3D (mảng "customCharacters"):
- Mỗi vai xuất hiện trong kịch bản PHẢI có 1 mục trong "customCharacters" với id chữ thường không dấu (trùng tên vai).
- Mỗi nhân vật có: id, name, role, hairStyle ("spiky"|"bun-folk"|"elder-bun"|"sage-hat"|"side-part"|"long-bob"|"folk-cap"), outfit ("tshirt"|"polo"|"folk-robe"|"sage-robe"|"noble-robe"), skinColor, hairColor, eyeColor, shirtColor, accentColor, pantsColor, shoeColor, hasBeard (bool), hasConicalHat (bool), scaleHeight (0.86..1.08), voiceGemini ("Charon"|"Kore"|"Aoede"|"Puck"|"Fenrir"|"Leda"|"Zephyr"|"Orus"), voiceVieneu ("Thiện Minh"|"Ngọc Huyền"|"Quốc Tuấn"|"Đoan Trang"|"Hải Đăng"), voiceEdge ("vi-VN-NamMinhNeural"|"vi-VN-HoaiMyNeural").
- ĐẶC BIỆT trường "customCode": Nhân vật ĐÃ CÓ SẴN đầu, khuôn mặt biểu cảm, thân, tay chân và kiểu tóc nền. Trong "customCode", CHỈ viết 3–10 dòng JavaScript Three.js thuần để VẼ THÊM phụ kiện, trang phục, vũ khí hoặc chi tiết đặc trưng làm nhân vật thật nổi bật và khớp cốt truyện (khăn quàng cổ, áo choàng bay, mũ, kính, tai mèo, cánh phát sáng, thanh kiếm, que diêm cháy, lọn tóc bay dài...), dùng ĐÚNG các hàm sau trên biến \`THREE\` và \`api\`:
  * \`api.addCape('#dc2626', 0.9);\`
  * \`api.addWings('#fef08a', 0.78);\`
  * \`api.addHalo('#fde047', 0.94);\`
  * \`api.addGlasses('#1e293b');\`
  * \`api.addCatEars('#ffffff', '#fda4af');\`
  * \`api.addMesh(new THREE.CylinderGeometry(0.02, 0.02, 0.75, 10), '#e2e8f0', { parent: 'hand', pos: [0, 0.25, 0.05], emissive: '#93c5fd', emissiveIntensity: 0.4 });\`
  * \`api.addStrand([[-0.22,0.5,-0.15],[-0.32,0.1,-0.25],[-0.36,-0.25,-0.22]], 0.045, '#f8fafc', { parent: 'head', sway: 0.12 });\`
  (Tuyệt đối dùng \`new THREE.BoxGeometry / SphereGeometry / CylinderGeometry / ConeGeometry / TorusGeometry\`, không dùng import, không vẽ đè che mặt.)

QUY TẮC TỰ CODE BỐI CẢNH 3D (trường "customSceneCode"):
- Viết 3–8 dòng JS Three.js thêm 1–3 vật thể/ánh sáng đặc trưng cho câu chuyện vào bối cảnh (vd: cột đèn phố mùa đông phát sáng, đống lửa ấm áp, cây hoa anh đào, đèn lồng bay...) bằng \`THREE\` và \`api\`:
  * \`api.addMesh(new THREE.CylinderGeometry(0.06, 0.08, 2.6, 10), '#334155', { pos: [-1.8, 1.3, -1.6] });\`
  * \`api.addMesh(new THREE.SphereGeometry(0.22, 12, 12), '#fde047', { pos: [-1.8, 2.65, -1.6], emissive: '#f59e0b', emissiveIntensity: 0.9 });\`
  * \`api.addLight('#ffb566', 2.0, [-1.8, 2.6, -1.5], 6);\`
  * \`api.onAnimate((t) => { /* xoay hoặc nhấp nháy nhẹ */ });\`

QUY TẮC GIỌNG ĐỌC CÓ HỒN ("voiceDirections"):
- Mảng chuỗi chỉ dẫn diễn xuất tiếng Việt tương ứng ĐÚNG THỨ TỰ từng dòng KỂ: / lời thoại / KẾT: trong kịch bản (vd: "Đọc giọng kể đêm khuya trầm ấm, chậm rãi, ngắt nhịp đầy cảm xúc", "Giọng cô bé nhỏ run nhẹ vì lạnh nhưng ánh lên hy vọng").

TRẢ VỀ DUY NHẤT JSON HỢP LỆ THEO SCHEMA:
{
  "title": "string",
  "weather": "sakura | snow | rain | fireflies | embers | none",
  "mood": "co-tich | nhe-nhang | kich-tinh | vui-tuoi",
  "script": "string",
  "customCharacters": [ ... ],
  "customSceneCode": "string",
  "voiceDirections": ["string", ...]
}`;
}

function buildCharacterCodePrompt({ characterName, description }) {
  return `Bạn là họa sĩ 3D Three.js chuyên phong cách Anime Cel-Shading.
Hãy thiết kế nhân vật 3D tên "${characterName}" theo mô tả: "${description}".
Lưu ý: Nhân vật ĐÃ CÓ SẴN đầu, khuôn mặt biểu cảm, thân, tay chân và tóc nền từ hairStyle/outfit. Trong "customCode", CHỈ viết 4–12 dòng JS Three.js thuần để thêm chi tiết đặc trưng (áo choàng, cánh, kính, hào quang, vũ khí, khăn quàng, lọn tóc bay...) dùng đúng chữ ký:
- api.addCape('#hex', 0.9)
- api.addHalo('#hex', 0.94)
- api.addGlasses('#hex')
- api.addCatEars('#hex', '#fda4af')
- api.addWings('#hex', 0.78)
- api.addMesh(new THREE.BoxGeometry(w,h,d), '#hex', { parent: 'head'|'body'|'hand'|'root', pos: [x,y,z], rot: [rx,ry,rz], emissive: '#hex', emissiveIntensity: 0.4, sway: 0.08 })
- api.addStrand([[x1,y1,z1],[x2,y2,z2],[x3,y3,z3]], 0.045, '#hex', { parent: 'head'|'body', sway: 0.11 })

Trả về DUY NHẤT JSON hợp lệ:
{
  "id": "ten-khong-dau",
  "name": "${characterName}",
  "aliases": ["${characterName.toLowerCase()}"],
  "role": "Mô tả ngắn",
  "hairStyle": "spiky | bun-folk | elder-bun | sage-hat | side-part | long-bob | folk-cap",
  "outfit": "tshirt | polo | folk-robe | sage-robe | noble-robe",
  "skinColor": "#f5ccb0",
  "hairColor": "#2c2220",
  "eyeColor": "#2b1b17",
  "shirtColor": "#...",
  "accentColor": "#...",
  "pantsColor": "#...",
  "shoeColor": "#...",
  "hasBeard": false,
  "hasConicalHat": false,
  "scaleHeight": 0.98,
  "voiceGemini": "Charon | Kore | Aoede | Puck | Fenrir | Leda | Zephyr | Orus",
  "voiceVieneu": "Ngọc Huyền",
  "voiceEdge": "vi-VN-HoaiMyNeural",
  "customCode": "4-12 dòng code JS Three.js dùng đúng các hàm api.* ở trên"
}`;
}

export async function runAiDirector(body, apiKey) {
  if (!apiKey) {
    return {
      status: 400,
      payload: {
        error:
          'Chưa có Gemini API Key. Hãy lấy khóa miễn phí 0đ tại aistudio.google.com/apikey (không cần thẻ) rồi dán vào mục Cài đặt AI.',
      },
    };
  }

  const mode = body?.mode === 'character-code' ? 'character-code' : 'full-film';
  const prompt =
    mode === 'character-code'
      ? buildCharacterCodePrompt({
          characterName: String(body.characterName || 'Nhân vật mới'),
          description: String(body.description || 'Chiến binh anime mặc áo choàng đỏ, tóc trắng bay trong gió'),
        })
      : buildFullFilmPrompt({
          idea: String(body.idea || 'Cậu bé bán diêm đêm đông Hà Nội, tuyết rơi, bà ngoại hiền hậu xuất hiện'),
          aspect: body.aspect === '16:9' ? '16:9' : '9:16',
          durationSec: Number(body.durationSec) || 40,
        });

  let lastErr = 'Không gọi được Gemini API';
  for (const model of TEXT_MODELS) {
    try {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-GOOG-API-Key': apiKey,
          },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: 0.85,
            },
          }),
        }
      );

      if (!resp.ok) {
        const txt = await resp.text();
        lastErr = `${model} (${resp.status}): ${txt.slice(0, 180)}`;
        if (resp.status === 404 || resp.status === 429 || resp.status === 503) continue;
        return { status: resp.status, payload: { error: lastErr } };
      }

      const data = await resp.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
      const parsed = JSON.parse(cleaned);
      return { status: 200, payload: { ok: true, model, mode, data: parsed } };
    } catch (err) {
      lastErr = err instanceof Error ? err.message : String(err);
    }
  }

  return { status: 502, payload: { error: `AI Đạo diễn chưa phản hồi: ${lastErr}` } };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-gemini-key');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const headerKey = typeof req.headers['x-gemini-key'] === 'string' ? req.headers['x-gemini-key'].trim() : '';
  const apiKey = headerKey || process.env.GEMINI_API_KEY || '';
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};

  const { status, payload } = await runAiDirector(body, apiKey);
  return res.status(status).json(payload);
}
