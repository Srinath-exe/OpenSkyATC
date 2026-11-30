#!/usr/bin/env bash
# v6/v5 weight blends (plain-v6m5 = half each, plain-v6m7 = 70 % v6): export and score on all exams.
set -uo pipefail; cd "$(dirname "$0")/../.."; PY=ml/.venv/bin/python; export OMP_NUM_THREADS=2
S=/tmp/claude-0/-root-atc/fa3a93e9-08da-451c-86ae-c9816b78a7de/scratchpad/exams.sh
for k in 5 7; do $PY ml/edge/export_web.py --run ml/rl/runs/plain-v6m$k --name s1-cand/2m-free-v6m$k --int8 --check 300 --data ml/data/out4/ds/val.jsonl | tail -1; rm -rf public/models/s1/2m-free-v6m$k; cp -r public/models/s1-cand/2m-free-v6m$k public/models/s1/; done
$S now 2m-free-v6m5 & $S now 2m-free-v6m7 & wait; echo "$(date -u +%T) ALL-DONE"
