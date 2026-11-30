"""Whisper on the real-ATC exam clips (ml/s1/freeword/real6.json: test splits of ATCO2, UWB-ATCC, ATCOSIM), with the
callsigns on frequency in its prompt (the same help our model gets as hotwords), for the comparison on /models.
    ml/stt/.venv/bin/python ml/stt/bench2/whisper_real6.py <model> <out hyp.jsonl>      e.g. large-v3-turbo
Writes {id, heard} rows, the input of ml/s1/freeword/asr_exam.py make."""
import json, re, sys, time
sys.path.insert(0, "ml/stt/bench2")
from transcribe_fw import names, build_prompt
from faster_whisper import WhisperModel
import numpy as np, soundfile as sf
from scipy.signal import resample_poly
model, out = sys.argv[1], sys.argv[2]
m = WhisperModel(model, device="cpu", compute_type="int8", cpu_threads=3)
done = set()
try: done = {json.loads(l)["id"] for l in open(out)}
except FileNotFoundError: pass
with open(out, "a") as fo:
    for r in json.load(open("ml/s1/freeword/real6.json")):
        if r["key"] in done: continue
        t = time.time(); x, sr = sf.read(r["audio"], dtype="float32"); x = x if x.ndim == 1 else x.mean(1); x = x if sr == 16000 else resample_poly(x, 16000, sr).astype(np.float32)
        segs, _ = m.transcribe(x, language="en", beam_size=1, initial_prompt=build_prompt(names(r["ctx"])), vad_filter=False)
        txt = " ".join(s.text for s in segs).strip()
        heard = re.sub(r"\s+", " ", re.sub(r"[^\w\s']", " ", txt.lower())).strip()
        fo.write(json.dumps({"id": r["key"], "heard": heard, "raw": txt, "ms": int((time.time() - t) * 1000)}) + "\n"); fo.flush()
