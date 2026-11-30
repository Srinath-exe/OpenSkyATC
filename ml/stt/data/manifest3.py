"""Round 3 manifests on the GPU box: the round-2 training list (ml/data/stt/manifests/train_all.jsonl, paths moved to
this machine) plus the round-3 clips (ml/data/stt/synth3, two listening conditions each, lines3.py), and a held-out
round-3 test list (3 % of lines, one condition).

    python ml/stt/data/manifest3.py --root /opt/atc/repo   ->  manifests/train_r3.jsonl, manifests/test_r3.jsonl
"""
import argparse, hashlib, json, sys
from pathlib import Path

import soundfile as sf

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "ml/stt/data"))
from textnorm import norm


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--root", default=str(ROOT)); a = ap.parse_args()
    M = ROOT / "ml/data/stt/manifests"; S = ROOT / "ml/data/stt/synth3"
    old = []; listed = 0
    for l in open(M / "train_all.jsonl"):
        listed += 1
        r = json.loads(l); r["audio_filepath"] = r["audio_filepath"].replace("/root/atc", a.root, 1)
        if Path(r["audio_filepath"]).exists(): old.append(r)
    new, test, missing = [], [], 0
    for r in map(json.loads, open(S / "lines.jsonl")):
        held = int(hashlib.md5(r["id"].encode()).hexdigest(), 16) % 100 < 3
        for v in (("aug",) if held else ("aug", "aug_b")):
            wav = S / v / r["engine"] / f"{r['id']}.wav"
            if not wav.exists(): missing += 1; continue
            row = {"audio_filepath": str(wav), "duration": round(sf.info(str(wav)).duration, 3), "text": norm(r["text"]), "source": "synth3-kokoro", "voice": r["voice"]}
            (test if held else new).append(row)
    for name, rows in (("train_r3", old + new), ("test_r3", test)):
        with open(M / f"{name}.jsonl", "w") as fo: fo.write("".join(json.dumps(x) + "\n" for x in rows))
    h = lambda rows: round(sum(x["duration"] for x in rows) / 3600, 1)
    if len(old) < 0.95 * listed or len(new) < 20000: raise SystemExit(f"too few clips: old {len(old)} of {listed}, new {len(new)}")
    print(f"old {len(old)} clips {h(old)} h (of the round-2 list), new {len(new)} clips {h(new)} h, test {len(test)}, missing {missing}")


if __name__ == "__main__":
    main()
