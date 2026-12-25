#!/usr/bin/env bash
# One-time (per machine/session) setup: Python deps, ffmpeg check, Kokoro voice model.
# Model comes from npm (reachable in most sandboxes) and is verified by SHA-256.
set -euo pipefail
CACHE="${KOKORO_DIR:-$HOME/.cache/kokoro}"
MODEL_SHA="fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478"

command -v ffmpeg >/dev/null || { echo "ffmpeg missing: install it (apt-get install -y ffmpeg / brew install ffmpeg)"; exit 1; }
python3 -m pip install -q --break-system-packages kokoro-onnx soundfile pillow numpy fonttools praat-parselmouth 2>/dev/null \
  || python3 -m pip install -q kokoro-onnx soundfile pillow numpy fonttools praat-parselmouth

# theme fonts (OFL, from @fontsource on npm) -> $FONTS_DIR/<family>/package/files/*.woff
FONTS="${FONTS_DIR:-$HOME/.cache/shorts-fonts}"; mkdir -p "$FONTS"
for fam in caveat patrick-hand fredoka montserrat inter; do
  [ -d "$FONTS/$fam/package/files" ] && continue
  ( cd "$FONTS" && npm pack "@fontsource/$fam@5.3.1" --silent >/dev/null && mkdir -p "$fam" && tar xzf fontsource-$fam-5.3.1.tgz -C "$fam" && rm -f fontsource-$fam-5.3.1.tgz )
done
echo "fonts ready: $FONTS"

if [ -f "$CACHE/kokoro-q8.onnx" ] && [ -f "$CACHE/voices.npz" ]; then echo "kokoro ready: $CACHE"; exit 0; fi
mkdir -p "$CACHE/dl" && cd "$CACHE/dl"
npm pack kokoro-q8-shards@1.0.0 kokoro-local-runtime@0.1.0 --silent >/dev/null
mkdir -p shards rt
tar xzf kokoro-q8-shards-1.0.0.tgz -C shards
tar xzf kokoro-local-runtime-0.1.0.tgz -C rt
cat shards/package/kokoro-q8.part{0..5}.bin > "$CACHE/kokoro-q8.onnx"
echo "$MODEL_SHA  $CACHE/kokoro-q8.onnx" | sha256sum -c - || { echo "model hash mismatch"; rm -f "$CACHE/kokoro-q8.onnx"; exit 1; }
python3 -I - "$CACHE" <<'EOF'
import sys, glob, os, numpy as np
c = sys.argv[1]
v = {os.path.basename(f)[:-4]: np.fromfile(f, dtype=np.float32).reshape(-1, 1, 256) for f in glob.glob(c + "/dl/rt/package/voices/*.bin")}
np.savez(c + "/voices.npz", **v); print("voices:", len(v))
EOF
echo "kokoro ready: $CACHE"
