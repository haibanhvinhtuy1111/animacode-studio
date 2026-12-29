#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
AnimaCode Studio — Frame-Exact Voice-First 3D Anime Render Engine
Supports 3-phase distributed rendering on GitHub Actions (up to 20 parallel workers)
or single-machine local rendering:

  python render/lam_phim.py --giong job.json tam
  python render/lam_phim.py --phan tam 0
  python render/lam_phim.py --ghep tam out
  python render/lam_phim.py job.json out      # Full single-machine run

Environment variables:
  TTS_ENGINE=vieneu|edge|fake   (default: edge; vieneu enables VieNeu-TTS + faster-whisper QA)
  FAKE_TTS=1                    (fast synthetic tone for visual tests)
  SO_LUOT=2                     (VieNeu takes per sentence for Whisper verification)
  QUALITY=1080p|720p            (default: 1080p)
  FPS=30                        (default: 30)
  CHUNK_SEC=8                   (seconds per parallel worker chunk)
"""
import asyncio
import base64
import difflib
import functools
import http.server
import json
import os
import re
import socketserver
import subprocess
import sys
import threading
import time
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIST_DIR = ROOT / "dist"
PHAT_AM_PATH = Path(__file__).resolve().parent / "phat_am.json"
FF = os.environ.get("FFMPEG", "ffmpeg")
FPS = int(os.environ.get("FPS", "30"))
SR = 44100
CHUNK_SEC = float(os.environ.get("CHUNK_SEC", "8"))


def log(*args):
    print("[AnimaCode]", *args, flush=True)


def load_pronunciation_dict():
    try:
        data = json.loads(PHAT_AM_PATH.read_text(encoding="utf-8"))
    except Exception:
        data = {}
    mp = {k.strip().lower(): v.strip() for k, v in data.items() if k.strip() and v.strip()}
    rx = (
        re.compile(
            r"(?<!\w)(" + "|".join(re.escape(k) for k in sorted(mp, key=len, reverse=True)) + r")(?!\w)",
            re.I,
        )
        if mp
        else None
    )
    return rx, mp


def clean_vietnamese_for_tts(text: str, rx, mp) -> str:
    t = text
    if rx:
        t = rx.sub(lambda m: mp.get(m.group(1).lower(), m.group(1)), t)
    t = re.sub(r"(\d)\.(\d{3})(?!\d)", r"\1\2", t)
    t = re.sub(r"(\d)\s*%", r"\1 phần trăm", t)
    t = t.replace("…", ", ").replace("...", ", ").replace("—", ", ").replace("–", ", ")
    t = re.sub(r'["“”\[\]{}<>#|_~^@*()]', " ", t)
    return re.sub(r"\s+", " ", t).strip(" ,")


def norm_compare(s: str) -> str:
    s = unicodedata.normalize("NFC", s.lower())
    s = re.sub(r"[^\w\s]", " ", s)
    return " ".join(s.split())


def read_wav_float32(path: str):
    import numpy as np
    from scipy.io import wavfile

    sr, data = wavfile.read(path)
    if data.ndim > 1:
        data = data.mean(axis=1)
    if data.dtype == np.int16:
        arr = data.astype(np.float32) / 32768.0
    else:
        arr = data.astype(np.float32)
    if sr != SR:
        # Fast linear resample to 44.1kHz
        new_len = int(round(len(arr) * SR / sr))
        arr = np.interp(np.linspace(0, len(arr) - 1, new_len), np.arange(len(arr)), arr).astype(np.float32)
    return arr


def start_static_dist_server():
    if not DIST_DIR.exists():
        raise RuntimeError(f"Thiếu thư mục build {DIST_DIR}. Hãy chạy `npm run build` trước.")

    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(DIST_DIR))

    class QuietServer(socketserver.TCPServer):
        allow_reuse_address = True

    class SilentHandler(handler):
        def log_message(self, format, *args):
            pass

    httpd = QuietServer(("127.0.0.1", 0), SilentHandler)
    port = httpd.server_address[1]
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    return httpd, port


def launch_webgl_browser(playwright):
    # Mesa EGL / SwiftShader flags for blazing-fast GPU-less WebGL rendering on GitHub Actions!
    args = [
        "--no-sandbox",
        "--disable-dev-shm-usage",
        "--enable-webgl",
        "--ignore-gpu-blocklist",
        "--use-gl=angle",
        "--use-angle=swiftshader-webgl",
        "--enable-unsafe-swiftshader",
    ]
    if os.environ.get("USE_MESA_EGL") == "1":
        args = [
            "--no-sandbox",
            "--disable-dev-shm-usage",
            "--enable-webgl",
            "--ignore-gpu-blocklist",
            "--use-gl=egl",
        ]
    browser = playwright.chromium.launch(headless=True, args=args)
    page = browser.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    return browser, page, errors


def resolve_dimensions(aspect: str, quality: str):
    is_vert = aspect != "16:9"
    if quality == "720p":
        return (720, 1280) if is_vert else (1280, 720)
    return (1080, 1920) if is_vert else (1920, 1080)


def synthesize_beats_audio(beats, work_dir: Path, engine_mode: str, voice_clone_url: str = ""):
    """
    Voice-First synthesis supporting:
      - gemini: Gemini 2.5 Flash Expressive TTS (human-like Vietnamese acting with per-line cues, 0đ free tier)
      - vieneu: VieNeu-TTS (15+ Northern Vietnamese voices + optional 5-10s human Voice Cloning) + faster-whisper QA
      - edge:   Free Microsoft Edge Neural Vietnamese TTS (fast fallback)
      - fake:   Fast synthetic timing tone for visual verification
    """
    import urllib.request
    import numpy as np

    rx, mp = load_pronunciation_dict()
    arrays = []
    durations = []
    qa_report = []

    if os.environ.get("FAKE_TTS") == "1" or engine_mode == "fake":
        for b in beats:
            words = max(2, len(b["text"].split()))
            dur = max(1.6, words / 4.2 + 0.45)
            n = int(SR * dur)
            t = np.arange(n, dtype=np.float32) / SR
            sig = (np.sin(2 * np.pi * 210 * t) * 0.08 * np.abs(np.sin(t * 11))).astype(np.float32)
            arrays.append(sig)
            durations.append(round(dur, 3))
        return arrays, durations, qa_report

    if engine_mode == "gemini" and os.environ.get("GEMINI_API_KEY"):
        api_key = os.environ["GEMINI_API_KEY"].strip()
        try:
            for idx, b in enumerate(beats):
                cleaned = clean_vietnamese_for_tts(b["text"], rx, mp)
                voice_name = b.get("voiceGemini") or ("Charon" if b.get("isNarrator") else "Puck")
                direction = b.get("voiceDirection") or (
                    "Đọc bằng giọng kể chuyện tiếng Việt tự nhiên, trầm ấm, có hơi thở và ngắt nghỉ như người thật."
                )
                prompt = f'{direction}\nChỉ đọc đúng lời thoại tiếng Việt sau:\n"{cleaned}"'
                body = json.dumps({
                    "contents": [{"parts": [{"text": prompt}]}],
                    "generationConfig": {
                        "responseModalities": ["AUDIO"],
                        "speechConfig": {
                            "voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voice_name}}
                        },
                    },
                }).encode("utf-8")

                audio_arr = None
                for model in ("gemini-2.5-flash-preview-tts", "gemini-3.1-flash-tts-preview"):
                    try:
                        req = urllib.request.Request(
                            f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                            data=body,
                            headers={"Content-Type": "application/json", "X-GOOG-API-Key": api_key},
                        )
                        with urllib.request.urlopen(req, timeout=45) as resp:
                            res_json = json.loads(resp.read().decode("utf-8"))
                        inline = res_json["candidates"][0]["content"]["parts"][0]["inlineData"]
                        pcm = np.frombuffer(base64.b64decode(inline["data"]), dtype=np.int16).astype(np.float32) / 32768.0
                        rate_m = re.search(r"rate=(\d+)", str(inline.get("mimeType", "")))
                        in_sr = int(rate_m.group(1)) if rate_m else 24000
                        if in_sr != SR and len(pcm) > 0:
                            new_len = int(round(len(pcm) * SR / in_sr))
                            pcm = np.interp(np.linspace(0, len(pcm) - 1, new_len), np.arange(len(pcm)), pcm).astype(np.float32)
                        audio_arr = pcm
                        break
                    except Exception as merr:
                        log(f"  Gemini TTS {model} câu {idx+1} lỗi:", merr)

                if audio_arr is None or len(audio_arr) == 0:
                    raise RuntimeError(f"Gemini TTS thất bại ở câu {idx+1}")
                arrays.append(audio_arr)
                durations.append(round(len(audio_arr) / SR, 3))
                log(f"  Gemini TTS {idx+1}/{len(beats)} [{voice_name}] ({durations[-1]}s)")
            return arrays, durations, qa_report
        except Exception as exc:
            log("Gemini TTS gặp sự cố, chuyển sang VieNeu / Edge-TTS:", exc)

    if engine_mode in ("vieneu", "gemini"):
        try:
            from vieneu import Vieneu

            tts = Vieneu(precision="fp32")
            voices = [str(x[1] if isinstance(x, (list, tuple)) else x) for x in tts.list_preset_voices()]

            # Optional Zero-Shot Human Voice Cloning from URL or render/giong_mau.wav
            ref_wav = None
            local_ref = Path(__file__).resolve().parent / "giong_mau.wav"
            if voice_clone_url and voice_clone_url.startswith(("http://", "https://")):
                try:
                    dl_path = work_dir / "ref_clone.wav"
                    urllib.request.urlretrieve(voice_clone_url, str(dl_path))
                    ref_wav = str(dl_path)
                    log("Đã tải file giọng mẫu người thật để nhân bản (Voice Cloning)!")
                except Exception as cerr:
                    log("Không tải được voiceCloneUrl, dùng giọng mẫu VieNeu sẵn có:", cerr)
            elif local_ref.exists():
                ref_wav = str(local_ref)
                log("Dùng file giọng mẫu người thật render/giong_mau.wav!")

            whisper_model = None
            try:
                from faster_whisper import WhisperModel

                whisper_model = WhisperModel(
                    os.environ.get("WHISPER", "small"), device="cpu", compute_type="int8"
                )
            except Exception as exc:
                log("Bỏ qua kiểm tra Whisper (chưa cài):", exc)

            takes = int(os.environ.get("SO_LUOT", "2"))
            for idx, b in enumerate(beats):
                cleaned = clean_vietnamese_for_tts(b["text"], rx, mp)
                wanted = b.get("voiceVieneu", "Thiện Minh")
                chosen_voice = next((v for v in voices if wanted.lower() in v.lower()), voices[0])

                cand_paths = []
                for k in range(takes):
                    p = str(work_dir / f"v_{idx:03d}_{k}.wav")
                    try:
                        if ref_wav and b.get("isNarrator"):
                            tts.save(tts.infer(cleaned, ref_audio=ref_wav), p)
                        else:
                            tts.save(tts.infer(cleaned, voice=chosen_voice), p)
                        arr = read_wav_float32(p)
                        if np.max(np.abs(arr)) > 0.01:
                            cand_paths.append(p)
                    except Exception as err:
                        log(f"  Lỗi VieNeu câu {idx+1} lượt {k+1}:", err)

                best_path = cand_paths[0] if cand_paths else None
                best_score = 1.0
                if whisper_model and len(cand_paths) > 1:
                    best_score = -1.0
                    for p in cand_paths:
                        segs, _ = whisper_model.transcribe(p, language="vi", beam_size=3)
                        heard = " ".join(s.text for s in segs).strip()
                        score = difflib.SequenceMatcher(
                            None, norm_compare(cleaned), norm_compare(heard)
                        ).ratio()
                        if score > best_score:
                            best_score = score
                            best_path = p
                        if score > 0.985:
                            break
                    qa_report.append({"beat": idx + 1, "score": round(best_score, 3), "text": cleaned[:50]})

                if best_path:
                    arr = read_wav_float32(best_path)
                else:
                    arr = np.zeros(int(SR * max(1.8, len(cleaned.split()) / 4.0)), dtype=np.float32)
                arrays.append(arr)
                durations.append(round(len(arr) / SR, 3))
                log(f"  VieNeu {idx+1}/{len(beats)} [{chosen_voice}] ({durations[-1]}s, score={best_score:.2f})")
            return arrays, durations, qa_report
        except Exception as exc:
            log("VieNeu chưa khả dụng, tự chuyển sang Edge-TTS Neural miễn phí:", exc)

    import edge_tts

    async def gen_all_edge():
        for idx, b in enumerate(beats):
            cleaned = clean_vietnamese_for_tts(b["text"], rx, mp)
            voice = b.get("voiceEdge", "vi-VN-NamMinhNeural")
            mp3_path = str(work_dir / f"e_{idx:03d}.mp3")
            wav_path = str(work_dir / f"e_{idx:03d}.wav")
            comm = edge_tts.Communicate(cleaned, voice, rate="+4%")
            await comm.save(mp3_path)
            subprocess.run(
                [FF, "-v", "error", "-y", "-i", mp3_path, "-ar", str(SR), "-ac", "1", wav_path],
                check=True,
            )
            arr = read_wav_float32(wav_path)
            arrays.append(arr)
            durations.append(round(len(arr) / SR, 3))
            log(f"  Edge-TTS {idx+1}/{len(beats)} [{voice}] ({durations[-1]}s)")

    asyncio.run(gen_all_edge())
    return arrays, durations, qa_report


def generate_procedural_bgm_np(duration_sec: float, mood: str):
    import numpy as np

    n = int(SR * duration_sec)
    if mood == "none" or n <= 0:
        return np.zeros(n, dtype=np.float32)
    t = np.arange(n, dtype=np.float32) / SR
    scale = np.array([261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25], dtype=np.float32)
    pat = [0, 2, 3, 5, 4, 3, 2, 1, 0, 3, 4, 5, 6, 5, 3, 2]
    step_sec = 0.56
    steps = (t / step_sec).astype(np.int32)
    local = np.mod(t, step_sec)
    freqs = scale[[pat[s % len(pat)] for s in steps]]
    env = np.minimum(1.0, local / 0.022) * np.exp(-local * 3.2)
    pluck = np.sin(2 * np.pi * freqs * t) * env * 0.14
    drone = np.sin(2 * np.pi * 130.81 * t) * 0.055
    return (pluck + drone).astype(np.float32)


def build_player_load_args(job: dict, engine: str, aspect: str, w: int, h: int, beat_durations=None, audio_envelope=None):
    args = {
        "script": job["script"],
        "engine": engine,
        "aspect": aspect,
        "weather": job.get("weather", "auto"),
        "customCharacters": job.get("customCharacters") or [],
        "customSceneCode": job.get("customSceneCode") or "",
        "voiceDirections": job.get("voiceDirections") or [],
        "width": w,
        "height": h,
    }
    if beat_durations is not None:
        args["beatDurations"] = beat_durations
    if audio_envelope is not None:
        args["audioEnvelope"] = audio_envelope
    return args


def phase_voice(job: dict, tam_dir: Path):
    import numpy as np
    from playwright.sync_api import sync_playwright
    from scipy.io import wavfile
    from scipy.ndimage import uniform_filter1d

    t0 = time.time()
    tam_dir.mkdir(parents=True, exist_ok=True)
    raw_aspect = job.get("aspect", "9:16")
    aspects = ["9:16", "16:9"] if raw_aspect == "both" else [raw_aspect]
    primary_aspect = aspects[0]
    quality = job.get("quality", os.environ.get("QUALITY", "1080p"))
    engine = job.get("engine", "anime3d")
    tts_engine = job.get("tts_engine", os.environ.get("TTS_ENGINE", "vieneu"))
    w, h = resolve_dimensions(primary_aspect, quality)

    httpd, port = start_static_dist_server()
    try:
        with sync_playwright() as p:
            browser, page, errors = launch_webgl_browser(p)
            page.set_viewport_size({"width": w, "height": h})
            page.goto(f"http://127.0.0.1:{port}/?render=1", wait_until="networkidle")
            meta = page.evaluate(
                "args => window.__ANIMA_PLAYER.load(args)",
                build_player_load_args(job, engine, primary_aspect, w, h),
            )
            beats = meta["beats"]
            log(f"Đã đọc kịch bản '{meta['title']}': {len(beats)} câu thoại ({', '.join(aspects)} · {engine})")

            voice_arrays, durations, qa = synthesize_beats_audio(
                beats, tam_dir, tts_engine, job.get("voiceCloneUrl", "")
            )

            # Natural human breath pause (0.22s) between beats
            gap = np.zeros(int(SR * 0.22), dtype=np.float32)
            padded_durations = []
            pieces = []
            for arr, d in zip(voice_arrays, durations):
                pieces.append(arr)
                pieces.append(gap)
                padded_durations.append(round(d + 0.22, 3))

            voice_mix = np.concatenate(pieces) if pieces else np.zeros(SR * 3, dtype=np.float32)
            total_sec = len(voice_mix) / SR

            samples_per_30hz = SR // 30
            env_len = max(1, len(voice_mix) // samples_per_30hz)
            reshaped = np.abs(voice_mix[: env_len * samples_per_30hz].reshape(env_len, samples_per_30hz))
            raw_env = reshaped.mean(axis=1)
            peak = float(np.percentile(raw_env, 95)) if len(raw_env) else 1.0
            norm_env = np.clip(raw_env / max(0.01, peak), 0.0, 1.0)
            audio_envelope = [round(float(x), 3) for x in norm_env]

            bgm = generate_procedural_bgm_np(total_sec, job.get("mood", "co-tich"))
            speech_activity = uniform_filter1d(np.abs(voice_mix), size=int(SR * 0.35))
            duck_gain = np.where(speech_activity > 0.015, 0.32, 1.0).astype(np.float32)
            duck_gain = uniform_filter1d(duck_gain, size=int(SR * 0.25))
            final_audio = np.clip(voice_mix + bgm[: len(voice_mix)] * duck_gain * 0.6, -0.98, 0.98)

            wav_out = str(tam_dir / "mix.wav")
            m4a_out = str(tam_dir / "tieng.m4a")
            wavfile.write(wav_out, SR, (final_audio * 32767).astype(np.int16))
            subprocess.run(
                [
                    FF,
                    "-v",
                    "error",
                    "-y",
                    "-i",
                    wav_out,
                    "-af",
                    "loudnorm=I=-15:TP=-1.5",
                    "-ar",
                    "44100",
                    "-c:a",
                    "aac",
                    "-b:a",
                    "160k",
                    m4a_out,
                ],
                check=True,
            )

            final_meta = page.evaluate(
                "args => window.__ANIMA_PLAYER.load(args)",
                build_player_load_args(job, engine, primary_aspect, w, h, padded_durations, audio_envelope),
            )
            cover_b64 = page.evaluate("() => window.__ANIMA_PLAYER.renderCoverJpeg(0.92)").split(",")[1]
            (tam_dir / "bia_doc.jpg").write_bytes(base64.b64decode(cover_b64))
            browser.close()
            if errors:
                raise RuntimeError(f"Lỗi trang vẽ 3D: {errors[0]}")

        total_frames = int(round(final_meta["totalDurationSec"] * FPS))
        n_chunks = max(1, min(20, -(-total_frames // int(CHUNK_SEC * FPS))))
        bounds = [total_frames * i // n_chunks for i in range(n_chunks + 1)]

        (tam_dir / "du_lieu.json").write_text(
            json.dumps(
                {
                    "job": job,
                    "title": final_meta["title"],
                    "aspect": primary_aspect,
                    "aspects": aspects,
                    "quality": quality,
                    "engine": engine,
                    "width": w,
                    "height": h,
                    "fps": FPS,
                    "beatDurations": padded_durations,
                    "audioEnvelope": audio_envelope,
                    "bounds": bounds,
                    "totalDurationSec": final_meta["totalDurationSec"],
                    "qa": qa,
                    "t0": t0,
                },
                ensure_ascii=False,
            ),
            encoding="utf-8",
        )
        (tam_dir / "viec.json").write_text(json.dumps(list(range(n_chunks))), encoding="utf-8")
        log(f"Xong giọng ({time.time()-t0:.1f}s), tổng {final_meta['totalDurationSec']:.1f}s -> chia {n_chunks} khúc song song.")
        return n_chunks
    finally:
        httpd.shutdown()


def start_watchdog(timeout_sec=55):
    state = [time.time(), timeout_sec]

    def loop():
        while True:
            time.sleep(3)
            if time.time() - state[0] > state[1]:
                log(f"Cảnh báo treo trình duyệt quá {state[1]}s -> thoát để retry khúc này!")
                os._exit(3)

    threading.Thread(target=loop, daemon=True).start()
    return state


def aspect_tag(aspect: str) -> str:
    return "9x16" if aspect != "16:9" else "16x9"


def phase_chunk(tam_dir: Path, chunk_idx: int):
    from playwright.sync_api import sync_playwright

    watchdog = start_watchdog(90)
    data = json.loads((tam_dir / "du_lieu.json").read_text(encoding="utf-8"))
    f_start, f_end = data["bounds"][chunk_idx], data["bounds"][chunk_idx + 1]
    aspects = data.get("aspects") or [data["aspect"]]
    quality = data.get("quality", "1080p")
    fps = data["fps"]
    t0 = time.time()

    httpd, port = start_static_dist_server()
    try:
        with sync_playwright() as p:
            browser, page, errors = launch_webgl_browser(p)
            page.goto(f"http://127.0.0.1:{port}/?render=1", wait_until="networkidle")

            for asp in aspects:
                w, h = resolve_dimensions(asp, quality)
                tag = aspect_tag(asp)
                out_mp4 = tam_dir / f"hinh_{tag}_{chunk_idx:03d}.mp4"
                tmp_mp4 = tam_dir / f"hinh_{tag}_{chunk_idx:03d}.tmp.mp4"
                page.set_viewport_size({"width": w, "height": h})
                page.evaluate(
                    "args => window.__ANIMA_PLAYER.load(args)",
                    build_player_load_args(
                        data["job"],
                        data["engine"],
                        asp,
                        w,
                        h,
                        data["beatDurations"],
                        data["audioEnvelope"],
                    ),
                )

                proc = subprocess.Popen(
                    [
                        FF,
                        "-v",
                        "error",
                        "-y",
                        "-f",
                        "image2pipe",
                        "-c:v",
                        "mjpeg",
                        "-framerate",
                        str(fps),
                        "-i",
                        "-",
                        "-vf",
                        "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
                        "-colorspace",
                        "bt709",
                        "-color_primaries",
                        "bt709",
                        "-color_trc",
                        "bt709",
                        "-c:v",
                        "libx264",
                        "-crf",
                        "20",
                        "-preset",
                        "veryfast",
                        str(tmp_mp4),
                    ],
                    stdin=subprocess.PIPE,
                )

                for frame_i in range(f_start, f_end):
                    b64 = page.evaluate(
                        "t => window.__ANIMA_PLAYER.renderFrameJpeg(t, 0.93)", frame_i / fps
                    ).split(",")[1]
                    proc.stdin.write(base64.b64decode(b64))
                    watchdog[0] = time.time()
                    watchdog[1] = 45
                    if (frame_i - f_start) % 30 == 0:
                        log(f"  Khúc {chunk_idx} ({tag}): {frame_i - f_start}/{f_end - f_start} khung ({time.time()-t0:.1f}s)")

                watchdog[1] = 120
                proc.stdin.close()
                rc = proc.wait()
                if rc != 0 or errors:
                    raise RuntimeError(f"Lỗi render khúc {chunk_idx} ({tag}): rc={rc}, errors={errors}")
                os.replace(tmp_mp4, out_mp4)
                log(f"Hoàn tất khúc {chunk_idx} ({tag}) -> {out_mp4.name} ({time.time()-t0:.1f}s)")

            browser.close()
    finally:
        httpd.shutdown()


def phase_concat(tam_dir: Path, out_dir: Path):
    data = json.loads((tam_dir / "du_lieu.json").read_text(encoding="utf-8"))
    out_dir.mkdir(parents=True, exist_ok=True)
    n_chunks = len(data["bounds"]) - 1
    aspects = data.get("aspects") or [data["aspect"]]

    slug = (
        re.sub(
            r"[^a-z0-9]+",
            "_",
            unicodedata.normalize("NFD", data["title"].lower().replace("đ", "d"))
            .encode("ascii", "ignore")
            .decode(),
        ).strip("_")[:48]
        or "animacode_film"
    )

    output_files = []
    for asp in aspects:
        tag = aspect_tag(asp)
        missing = [k for k in range(n_chunks) if not (tam_dir / f"hinh_{tag}_{k:03d}.mp4").exists()]
        if missing:
            raise RuntimeError(f"Thiếu {len(missing)} khúc video ({tag}): {missing}")

        out_mp4 = out_dir / f"{slug}_{tag}.mp4"
        ds_path = tam_dir / f"ds_{tag}.txt"
        ds_path.write_text("".join(f"file 'hinh_{tag}_{k:03d}.mp4'\n" for k in range(n_chunks)), encoding="utf-8")

        subprocess.run(
            [
                FF,
                "-v",
                "error",
                "-y",
                "-f",
                "concat",
                "-safe",
                "0",
                "-i",
                str(ds_path),
                "-i",
                str(tam_dir / "tieng.m4a"),
                "-map",
                "0:v",
                "-map",
                "1:a",
                "-c",
                "copy",
                "-shortest",
                "-movflags",
                "+faststart",
                str(out_mp4),
            ],
            check=True,
        )
        output_files.append(out_mp4.name)
        log(f"ĐÃ XUẤT PHIM HOÀN CHỈNH: {out_mp4} ({out_mp4.stat().st_size / (1024*1024):.2f} MB)")

    cover_src = tam_dir / "bia_doc.jpg"
    if cover_src.exists():
        (out_dir / f"{slug}_bia.jpg").write_bytes(cover_src.read_bytes())

    info = {
        "ok": True,
        "title": data["title"],
        "engine": data["engine"],
        "aspect": data["aspect"],
        "aspects": aspects,
        "quality": data["quality"],
        "seconds": round(data["totalDurationSec"], 1),
        "file": output_files[0],
        "files": output_files,
        "qa": data.get("qa", []),
    }
    (out_dir / "info.json").write_text(json.dumps(info, ensure_ascii=False, indent=2), encoding="utf-8")


def main():
    args = sys.argv[1:]
    if not args:
        print("Usage: python render/lam_phim.py [--giong|--phan|--ghep] ...")
        sys.exit(1)

    if args[0] == "--giong":
        job = json.loads(Path(args[1]).read_text(encoding="utf-8"))
        phase_voice(job, Path(args[2]))
    elif args[0] == "--phan":
        phase_chunk(Path(args[1]), int(args[2]))
    elif args[0] == "--ghep":
        phase_concat(Path(args[1]), Path(args[2]))
    else:
        src = Path(args[0])
        job = (
            json.loads(src.read_text(encoding="utf-8"))
            if src.suffix == ".json"
            else {"script": src.read_text(encoding="utf-8"), "engine": "anime3d", "aspect": "9:16"}
        )
        out = Path(args[1])
        tam = out / "_tam"
        n = phase_voice(job, tam)
        for k in range(n):
            phase_chunk(tam, k)
        phase_concat(tam, out)


if __name__ == "__main__":
    main()
