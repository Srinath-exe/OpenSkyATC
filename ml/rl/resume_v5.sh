#!/bin/bash
# Round 5, the deciding scores: v5 (own gate, send 0.92) and v4 on the same clean code. Counts only: do not read blind5's lines.
# Run on a quiet machine (other sessions' wiresim/gatelab make it 10x slower). Result: /root/atc-ship-voice/.tmp/gxo/<model>.<exam>.json
set -u; A=/root/atc; D=/root/atc-ship-voice; cd $D; mkdir -p ml/s1/freeword ml/stt .tmp/gxo
cp $A/ml/stt/gold_chain.ts ml/stt/; for e in ${EX:-blind5 rows steps indep held talk stress skywest}; do cp $A/ml/s1/freeword/$e.json ml/s1/freeword/; done
npx tsc -p .tmp/tsconfig.gx.json | head -3; mkdir -p .tmp/gx/node_modules; ln -sfn ../src .tmp/gx/node_modules/@
for e in ${EX:-blind5 rows steps indep held talk stress skywest}; do for m in 2m-free-v5 2m-free-v4; do echo $m $e; done; done | xargs -P ${P:-4} -L 1 .tmp/gx.sh
rm -rf ml/s1 ml/stt   # so the exams never end up in a build
