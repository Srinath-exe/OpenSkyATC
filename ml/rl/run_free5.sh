#!/usr/bin/env bash
# Round 5, CPU: two starts on the balanced pool (ml/data/pool5.py). A from v4, B from v1.
cd "$(dirname "$0")"; export OMP_NUM_THREADS=2
go() { mkdir -p runs/$1; ../.venv/bin/python sft.py --out runs/$1 --pool ../data/out9/ds/pool.jsonl --lr $3 --start runs/$2 --budget 17000 --est-steps 4200 --eval-every 800 --threads 2 --seed $4 > runs/$1.log 2>&1; }
go plain-v5a plain-v4 1e-4 5 & go plain-v5b plain-v2-s2000 1.5e-4 6 & wait; echo DONE
