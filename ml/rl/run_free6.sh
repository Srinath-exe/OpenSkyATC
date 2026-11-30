#!/usr/bin/env bash
# Round 6, CPU: real-world radio (ml/data/plain6.py) on top of round 5, started from v5 (plain-v5a).
cd "$(dirname "$0")"; export OMP_NUM_THREADS=4
mkdir -p runs/plain-v6a
nice -n 5 ../.venv/bin/python sft.py --out runs/plain-v6a --pool ../data/out10/ds/pool.jsonl --lr 1e-4 --start runs/plain-v5a --budget 16000 --est-steps 4000 --eval-every 800 --threads 4 --seed 61 > runs/plain-v6a.log 2>&1
echo DONE >> runs/plain-v6a.log
