# AnimaCode Studio V2 — AI Tự Viết Kịch Bản, Tự Code Phim 3D Anime & Giọng Đọc Thật (0đ)

Xưởng làm phim hoạt hình thuần code **Mobile-First + Desktop**, kết hợp:
- **AI Đạo Diễn Tự Động (`/api/ai-director`)**: Gõ 1 câu ý tưởng → AI tự viết kịch bản tiếng Việt giàu cảm xúc đời thường, **tự viết code Three.js tạo nhân vật 3D riêng** (áo choàng, cánh, kiếm, kính, tai mèo, lọn tóc bay...) và **tự viết code vật thể bối cảnh**.
- **Engine A — Anime 3D Điện Ảnh (Three.js V2)**: Cel-shading 4 bậc + **Shader Fresnel Rim-Light ngược nắng**, bóng đổ mềm `PCFSoftShadowMap`, thân & áo choàng điêu khắc `LatheGeometry`, **vật lý lò xo (Spring Physics)** cho tóc/áo choàng, **nội suy chuyển động mượt giữa các cảnh**, 5 kiểu chuyển động camera (`dolly`, `pan`, `orbit`, `crane`, `handheld`), và hệ thống hạt thời tiết 3D (`Hoa anh đào`, `Tuyết rơi`, `Mưa đêm`, `Đom đóm`, `Đốm lửa`).
- **Engine B — Kể Chuyện 2D (cùng 1 lõi dữ liệu)**: Chuyển đổi 3D ↔ 2D bằng 1 chạm.
- **Giọng Đọc Tự Nhiên Khử Mùi Robot**:
  - Trên Web & Điện thoại: **Gemini 2.5 Flash Expressive TTS** (`/api/tts`) đọc có chỉ dẫn diễn xuất từng câu + đo biên độ sóng âm 30Hz thật để nhép miệng Viseme tiếng Việt khớp 100% (bỏ hẳn giọng `speechSynthesis` robot).
  - Trên Cloud 0đ (GitHub Actions 20 máy song song): Hỗ trợ **VieNeu-TTS + Voice Cloning** (nhân bản giọng người thật từ file `.wav` 5–10 giây + lọc `faster-whisper`), **Gemini 2.5 Flash TTS** (qua secret `GEMINI_API_KEY`), và **Edge-TTS**.
- **Giao diện Mobile-First (kiểu CapCut / TikTok Studio)**: Thanh điều hướng đáy 4 tab cho ngón cái (`Phim & AI`, `Kịch bản`, `Code 3D`, `Cloud 0đ`), khung dọc `9:16` gọn trong 1 màn hình điện thoại.

## 1. Đẩy lên Web miễn phí 0đ trên Vercel (không cần thẻ)
1. Bấm link 1-chạm: [Deploy lên Vercel](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fhaibanhvinhtuy1111%2Fanimacode-studio)
2. (Khuyến nghị) Tạo khóa Gemini API miễn phí **0đ (không cần thẻ)** tại `https://aistudio.google.com/apikey` rồi thêm vào mục **Environment Variables** của Vercel với tên `GEMINI_API_KEY` (hoặc nhập trực tiếp trong biểu tượng **AI** trên giao diện web).

## 2. Dựng phim Full HD 1080p miễn phí 0đ bằng 20 máy GitHub Actions
- Vào tab **Actions** → chọn **Dung Phim 3D Anime Cloud (20 Luong)** → bấm **Run workflow** (chọn `vieneu`, `gemini`, hoặc `edge`, hỗ trợ xuất đồng thời cả `9:16` và `16:9`).
- Muốn nhân bản giọng người thật với VieNeu-TTS: đặt file `.wav` 5–10 giây giọng mẫu vào `render/giong_mau.wav` hoặc nhập URL file `.wav` trong tab **Cloud 0đ** trên web.
- Phim `.mp4` + ảnh bìa `.jpg` tự động lưu sẵn trong mục **Releases** của kho GitHub.
