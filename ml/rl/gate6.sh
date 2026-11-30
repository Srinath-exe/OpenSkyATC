#!/usr/bin/env bash
# Own gates for the v6 blends (ml/verify/refit.sh adds an entry per model; v5's live entry is kept), then all exams again.
set -uo pipefail; cd "$(dirname "$0")/../.."
S=/tmp/claude-0/-root-atc/fa3a93e9-08da-451c-86ae-c9816b78a7de/scratchpad/exams.sh
for k in 7 5; do ml/verify/refit.sh public/models/s1/2m-free-v6m$k > ml/rl/runs/gate6m$k.log 2>&1 || echo "refit m$k failed"; echo "$(date -u +%T) refit m$k"; done
npx tsc -p .tmp/tsconfig.gold6-now.json > /dev/null; mkdir -p ml/verify/out/r6/ungated; cp ml/verify/out/r6/now.2m-free-v6m*.json ml/verify/out/r6/ungated/
$S now 2m-free-v6m7 & $S now 2m-free-v6m5 & wait; echo "$(date -u +%T) ALL-DONE"
