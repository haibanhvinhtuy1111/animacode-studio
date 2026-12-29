# AnimaCode Studio — Xưởng Làm Phim Hoạt Hình 3D Anime & Kể Chuyện Thuần Bằng Code

Biến **một kịch bản chữ tiếng Việt** thành **phim hoạt hình 3D Anime Cel-Shading 1080p hoàn chỉnh** (có nhân vật 3D có xương 17 khớp, biểu cảm + khẩu hình Viseme tiếng Việt, 7 bối cảnh 3D ánh sáng điện ảnh, giọng đọc phân vai, nhạc nền tự động giảm âm lượng và ảnh bìa 3D) — vận hành **miễn phí 0đ trên GitHub Actions 20 luồng song song + Vercel**.

## Kiến trúc công nghệ lõi chung (hỗ trợ cả 3D Anime & 2D Kể chuyện)

```text
Kịch bản chữ tiếng Việt (TÊN / VAI / CẢNH / KỂ / Thoại / KẾT)
        │
        ▼
[src/core/scriptCompiler.ts]  ──▶  Auto-Director (Toàn · Trung · Cận · Góc thấp) + Viseme TV
        │
        ├──▶ Engine A: Three.js 3D Anime Cel-Shading (src/engines/anime3d/)
        └──▶ Engine B: Story 2D Storytelling (src/engines/story2d/)
        │
        ├──▶ Chế độ Web Preview (60fps Live · Lưới Storyboard · Studio NLE Đa Rãnh)
        └──▶ Chế độ Cloud Render 0đ (render/lam_phim.py + .github/workflows/render-anime.yml)
               ├─ Job 1 (giong): VieNeu-TTS + faster-whisper (hoặc Edge-TTS) -> đo thời lượng & ENV_
               ├─ Job 2 (hinh):  Tối đa 20 máy chạy song song Playwright Chromium + Mesa -> FFmpeg CRF 20
               └─ Job 3 (ghep):  FFmpeg concat -> MP4 1080p bt709 + Ảnh bìa 3D -> GitHub Releases
```

## Đẩy lên Web 1-Click (0đ, KHÔNG cần thẻ tín dụng)

👉 **[Deploy Web Studio lên Vercel (0đ, không cần thẻ)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fhaibanhvinhtuy1111%2Fanimacode-studio)**

1. Bấm link trên → đăng nhập bằng GitHub → bấm **Deploy** (~35 giây là có web chạy live).
2. Vào kho GitHub của bạn → tab **Actions** → bật **Workflows** → bạn có thể bấm **Run workflow** trên `Dung Phim 3D Anime Cloud (20 Luong)` ngay lập tức, hoặc tạo 1 **Fine-grained PAT** (quyền Actions & Contents) dán vào mục **Dựng Cloud 0đ** trên web để gọi dựng phim trực tiếp từ trình duyệt!

## Chạy dựng phim 1080p trên máy tính cá nhân

```bash
npm install && npm run build
pip install -r render/requirements.txt
playwright install chromium

# Dựng thử nhanh (giọng Edge-TTS miễn phí):
TTS_ENGINE=edge QUALITY=1080p python3 render/lam_phim.py job.json out_video

# Hoặc dựng với VieNeu-TTS + Whisper lọc giọng rõ chữ:
pip install vieneu==3.8.7 tokenizers==0.22.2 huggingface-hub==1.33.0 --extra-index-url https://download.pytorch.org/whl/cpu
TTS_ENGINE=vieneu python3 render/lam_phim.py job.json out_video
```
