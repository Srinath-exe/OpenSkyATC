#!/usr/bin/env bash
# Build this tree's voice code into its own folder and run exams side by side: score5.sh <tag> <model> [exams...]  -> ml/verify/out/free5/<tag>.<exam>.json
set -eu; cd "$(dirname "$0")/../.."; TAG=$1; MODEL=$2; shift 2; EX=${*:-steps skywest indep stress held rows talk}
B=.tmp/gold5-$TAG; mkdir -p ml/verify/out/free5; echo "{ \"extends\": \"./tsconfig.sim.json\", \"compilerOptions\": { \"outDir\": \"gold5-$TAG\" }, \"files\": [\"../ml/stt/gold_chain.ts\"] }" > .tmp/tsconfig.gold5-$TAG.json
npx tsc -p .tmp/tsconfig.gold5-$TAG.json > /dev/null || true; mkdir -p $B/node_modules; ln -sfn ../src $B/node_modules/@
P=(); for t in $EX; do node $B/ml/stt/gold_chain.js chain ml/s1/freeword/$t.json public/models/s1/$MODEL > ml/verify/out/free5/$TAG.$t.json & P+=($!); done; for p in "${P[@]}"; do wait $p; done
