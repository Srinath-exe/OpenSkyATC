"""The real-ATC exam as a speech model hears it: real6.json with each line's words replaced by what the recogniser made of
the clip (game settings: callsigns on frequency as hotwords).
    python3 ml/s1/freeword/asr_exam.py list  > list.jsonl                      # clips for ml/stt/data/check.cjs
    OPENATC_STT_PARAKEET_DIR=<model> node ml/stt/data/check.cjs list.jsonl hyp.jsonl --names
    python3 ml/s1/freeword/asr_exam.py make hyp.jsonl ml/s1/freeword/real6asr<tag>.json
"""
import json, sys
from pathlib import Path
sys.path.insert(0, "ml/stt/data")
from wer import wer_num
from textnorm import norm
R = json.load(open("ml/s1/freeword/real6.json"))
if sys.argv[1] == "list":
    for r in R: print(json.dumps({"id": r["key"], "wav": r["audio"], "ctx": r["ctx"]}))
else:
    h = {x["id"]: x["heard"] or "" for x in map(json.loads, open(sys.argv[2]))}
    out = [{**r, "heard": h[r["key"]], "ref": r["heard"]} for r in R if r["key"] in h]
    errs = sum(wer_num(norm(r["ref"]), norm(r["heard"])) * len(r["ref"].split()) for r in out); words = sum(len(r["ref"].split()) for r in out)
    Path(sys.argv[3]).write_text(json.dumps(out, indent=0)); print(len(out), "clips, WER", round(errs / words, 4))
