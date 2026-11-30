#!/usr/bin/env bash
# After run_free6.sh: export plain-v6a as public/models/s1/2m-free-v6 (a candidate: the game still loads the URL in l1.ts),
# rebuild the exam chain on the current rules, score v5 and v6 on all twelve exams. Then: python3 ml/verify/v5v6.py
set -uo pipefail; cd "$(dirname "$0")/../.."; PY=ml/.venv/bin/python; export OMP_NUM_THREADS=2
t() { echo "$(date -u +%T) $*"; }
while pgrep -f 'sft.py --out runs/plain-v6[a]' > /dev/null; do sleep 30; done; t trained
[ -f ml/rl/runs/plain-v6a/config.json ] || cp ml/rl/runs/plain-v5a/config.json ml/rl/runs/plain-v6a/ 2>/dev/null || cp ml/rl/runs/plain-v4/config.json ml/rl/runs/plain-v6a/
$PY ml/edge/export_web.py --run ml/rl/runs/plain-v6a --name s1-cand/2m-free-v6 --int8 --check 300 --data ml/data/out4/ds/val.jsonl | tail -2
rm -rf public/models/s1/2m-free-v6; cp -r public/models/s1-cand/2m-free-v6 public/models/s1/2m-free-v6; t exported
npx tsc -p .tmp/tsconfig.gold6-now.json > /dev/null; t chain rebuilt
S=/tmp/claude-0/-root-atc/fa3a93e9-08da-451c-86ae-c9816b78a7de/scratchpad/exams.sh
$S now 2m-free-v5; $S now 2m-free-v6; t DONE
