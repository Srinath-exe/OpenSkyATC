#!/usr/bin/env bash
# After run_free5.sh: export A and B (and their average), score the models alone on the seven development exams, gate the best one,
# and score it (and v4, v1 on the same code) on the seven and the blind exam. Live gate files are put back. Result: ml/verify/out/free5/summary.txt
set -uo pipefail; cd "$(dirname "$0")/../.."; ROOT=$PWD; export OMP_NUM_THREADS=2; O=ml/verify/out/free5; mkdir -p $O; PY=ml/.venv/bin/python
VM=src/lib/voice/verify-model.ts; VJ=public/models/verifier/roundtrip-v1/verifier.json
t() { echo "$(date -u +%T) $*"; }
while pgrep -f '^bash ml/rl/run_free5.s[h]|sft.py --out runs/plain-v5' > /dev/null; do sleep 30; done; t trained
$PY - <<'PY'
import torch, shutil, os
L = lambda n: torch.load(f"ml/rl/runs/{n}/model.pt", map_location="cpu", weights_only=True)
def mix(out, ps):
    ds = [(L(n), w) for n, w in ps]; d = {k: sum(x[k].float() * w for x, w in ds) for k in ds[0][0]}
    os.makedirs(f"ml/rl/runs/{out}", exist_ok=True); torch.save(d, f"ml/rl/runs/{out}/model.pt"); shutil.copy("ml/rl/runs/plain-v4/config.json", f"ml/rl/runs/{out}/config.json")
mix("plain-v5c", [("plain-v5a", .5), ("plain-v5b", .5)]); mix("plain-v5d", [("plain-v5a", .75), ("plain-v4", .25)])
PY
for k in a b c d; do [ -f ml/rl/runs/plain-v5$k/config.json ] || cp ml/rl/runs/plain-v4/config.json ml/rl/runs/plain-v5$k/; $PY ml/edge/export_web.py --run ml/rl/runs/plain-v5$k --name s1-cand/2m-free-v5$k --int8 --check 300 --data ml/data/out4/ds/val.jsonl | tail -1; done; t exported
for k in a b c d; do ml/verify/score5.sh v5$k ../s1-cand/2m-free-v5$k; done; t scored without a gate of their own
python3 ml/verify/table5.py v4c,v5a,v5b,v5c,v5d | tee $O/models.txt
BEST=$(python3 - <<'PY'
import sys; sys.argv = ["x", "v4c"]; sys.path.insert(0, "ml/verify"); import io, contextlib
with contextlib.redirect_stdout(io.StringIO()): import table5
E = "steps skywest indep stress held rows talk".split()
def m(k):
    S = table5.score("v5" + k, E); return sum(x["model"] for x in S.values())
print(max("abcd", key=m))
PY
); t best alone: $BEST
NAME=2m-free-v5; rm -rf public/models/s1/$NAME; cp -r public/models/s1-cand/2m-free-v5$BEST public/models/s1/$NAME; echo $BEST > $O/best
export MODEL=public/models/s1/$NAME; ml/verify/run_gen.sh trainA noisy & P1=$!; ml/verify/run_gen.sh trainB val stt & P2=$!; ml/verify/run_gen.sh syd & P3=$!; wait $P1 $P2 $P3; t generated
ml/verify/build.sh; P=(); for s in val syd stt noisy trainA trainB; do node ml/verify/post.cjs $NAME $s & P+=($!); done; for p in "${P[@]}"; do wait $p; done; t post
cp $VM $O/verify-model.live.ts; cp $VJ $O/verifier.live.json
$PY ml/verify/fit.py --s1-model public/models/s1/$NAME > $O/fit.log 2>&1; grep thresholds_full $O/fit.log
cp $VM $O/verify-model.new.ts; cp $VJ $O/verifier.new.json
ml/verify/score5.sh v5 $NAME steps skywest indep stress held rows talk blind5; cp $O/verify-model.live.ts $VM; cp $O/verifier.live.json $VJ; t live gate back
ml/verify/score5.sh v4b $(basename public/models/s1/2m-free-v4) blind5; ml/verify/score5.sh v1b 2m-free-v1 steps skywest indep stress held rows talk blind5
{ python3 ml/verify/table5.py live1,v1b,v4old,v4c,v5; cp $O/v4b.blind5.json $O/v4c.blind5.json; python3 ml/verify/table5.py v1b,v4c,v5 blind5; } | tee $O/summary.txt; t DONE
