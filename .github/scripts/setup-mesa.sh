#!/usr/bin/env bash
set -euo pipefail

# Install FFmpeg, Vietnamese Noto fonts, and Mesa EGL / llvmpipe for fast CPU WebGL rendering on GitHub Actions
sudo apt-get update -qq
sudo apt-get install -y -qq --no-install-recommends \
  ffmpeg \
  fonts-noto \
  fonts-dejavu-core \
  libegl1 \
  libgl1-mesa-dri \
  libgbm1 \
  libnss3 \
  libatk1.0-0 \
  libatk-bridge2.0-0 \
  libcups2 \
  libdrm2 \
  libxkbcommon0 \
  libxcomposite1 \
  libxdamage1 \
  libxfixes3 \
  libxrandr2
sudo apt-get install -y -qq --no-install-recommends libasound2t64 || sudo apt-get install -y -qq --no-install-recommends libasound2 || true
