#!/usr/bin/env bash
# Assemble the static Hugging Face Space (srinath-exe/openatc) in .tmp/hf-space-web/out: the page, the game's voice
# chain bundled from src/ (pipeline.ts), and the game's own workers and pilot voice files, at the paths the game uses
# (/voice/..., /models/tts/...). Both models load from their Hugging Face repos at run time.
#   ml/hf-space-web/build.sh            then upload .tmp/hf-space-web/out as the Space
set -euo pipefail
cd "$(dirname "$0")/../.."
OUT=.tmp/hf-space-web/out
rm -rf "$OUT"; mkdir -p "$OUT/gen" "$OUT/voice/gen" "$OUT/models/tts/paradee-8m-v1.2"
node_modules/.bin/esbuild ml/hf-space-web/pipeline.ts --bundle --format=esm --target=es2020 --minify --log-level=warning --outfile="$OUT/gen/pipeline.js"
cp ml/hf-space-web/index.html ml/hf-space-web/README.md "$OUT/"
cp public/brand/openatc-mark.svg "$OUT/"
cp public/voice/{s1-worker.js,atc-asr-worker.js,atc-asr-core.js,capture-worklet.js,tts-worker.js,tts-g2p.js} "$OUT/voice/"
cp public/voice/gen/s1.js "$OUT/voice/gen/"
cp public/models/tts/atc-lexicon-v1.json "$OUT/models/tts/"
cp public/models/tts/paradee-8m-v1.2/{paradee_int8.onnx,config.json,LICENSE,NOTICE} "$OUT/models/tts/paradee-8m-v1.2/"
du -sh "$OUT"; find "$OUT" -type f | sed "s#^$OUT/##" | sort
