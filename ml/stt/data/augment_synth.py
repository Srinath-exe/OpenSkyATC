"""One listening condition per synthetic clip (ml/data/stt/synth/audio -> ml/data/stt/synth/aug/<engine>/<id>.wav), so
the fine-tune does not learn studio-clean voices only. Deterministic per id, resumable.
    ml/stt/.venv/bin/python ml/stt/data/augment_synth.py
  clean 25 %   as synthesised, with 0-150 ms of room tone before and after
  radio 35 %   the game's radio chain (ml/tts/synth.py radio: 300-3400 Hz band-pass, compression, hiss, squelch), hiss -40..-26 dB
  laptop 25 %  pink-ish noise at 12-30 dB SNR, a little room echo (one reflection 8-25 ms), level -6..-20 dB
  phone 15 %   8 kHz telephone band (down to 8 kHz and back) plus light noise: the UWB-ATCC recordings sound like this"""
import hashlib, json, sys
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import lfilter, resample_poly

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "ml/tts"))
from synth import radio

import os
S = ROOT / "ml/data/stt" / os.environ.get("STT_SYNTH", "synth")
VARIANT = os.environ.get("STT_VARIANT", "")   # "b": a second, different condition per clip, in aug_b/
CONDS = [("clean", 25), ("radio", 35), ("laptop", 25), ("phone", 15)]
# round 3 (synth3): real VHF is worse than the game's radio. Added: "vhf" heavy static with carrier dropouts, "stepped" a
# second transmission under the first (another clip played backwards, so it has a voice's sound but no words to learn)
# with a heterodyne whistle, "clipped" an overdriven mic with dropouts.
if S.name.startswith("synth3"): CONDS = [("clean", 8), ("radio", 22), ("laptop", 10), ("phone", 12), ("vhf", 22), ("stepped", 13), ("clipped", 13)]
SHARD = os.environ.get("AUG_SHARD", "")   # "k/n": every n-th line from k (several processes)


def cond_for(i):
    h = int(hashlib.md5((i + VARIANT).encode()).hexdigest(), 16) % 100
    if VARIANT:   # never the same condition as the first copy
        first = int(hashlib.md5(i.encode()).hexdigest(), 16) % 100; acc = 0; cf = None
        for c, p in CONDS:
            acc += p
            if first < acc: cf = c; break
        rest = [(c, p) for c, p in CONDS if c != cf]; h = h * sum(p for _, p in rest) // 100
        for c, p in rest:
            if h < p: return c
            h -= p
    for c, p in CONDS:
        if h < p: return c
        h -= p


def pink(n, rng):
    w = rng.standard_normal(n)
    return lfilter([0.049922035, -0.095993537, 0.050612699, -0.004408786], [1, -2.494956002, 2.017265875, -0.522189400], w)


def apply(x, cond, rng):
    sr = 16000
    pad = lambda: np.zeros(int(rng.uniform(0, 0.15) * sr), np.float32)
    x = np.concatenate([pad(), x, pad()])
    if cond == "radio":
        y = radio(x, sr=sr, seed=int(rng.integers(1 << 30)), noise_db=float(rng.uniform(-40, -26)), drive=float(rng.uniform(1.5, 3.5)))
    elif cond == "laptop":
        d = int(rng.uniform(0.008, 0.025) * sr); y = x.copy(); y[d:] += x[:-d] * rng.uniform(0.15, 0.4)
        n = pink(len(y), rng); snr = rng.uniform(12, 30)
        y = y + n / (np.std(n) + 1e-9) * np.std(y) * 10 ** (-snr / 20)
        y = y / (np.abs(y).max() + 1e-9) * 10 ** (rng.uniform(-20, -6) / 20)
    elif cond == "phone":
        y = resample_poly(resample_poly(x, 1, 2), 2, 1)[: len(x)]
        y = y + rng.standard_normal(len(y)) * np.std(y) * 10 ** (-rng.uniform(25, 40) / 20)
        y = y / (np.abs(y).max() + 1e-9) * 0.8
    elif cond in ("vhf", "stepped", "clipped"):
        if cond == "stepped":   # someone else keyed up at the same time: their call, backwards, under part of ours, and the whistle
            o = OTHER(rng); n = len(x); k = int(n * rng.uniform(0.15, 0.45)); o = np.resize(o[::-1], k)
            at = 0 if rng.random() < 0.5 else n - k
            x = x.copy(); x[at:at + k] += o / (np.std(o) + 1e-9) * np.std(x) * 10 ** (rng.uniform(-14, -6) / 20)
            t = np.arange(k) / sr; x[at:at + k] += np.sin(2 * np.pi * rng.uniform(600, 2400) * t) * np.std(x) * 10 ** (rng.uniform(-20, -10) / 20)
        drive = float(rng.uniform(4, 8)) if cond == "clipped" else float(rng.uniform(1.5, 3.5))
        y = radio(x, sr=sr, seed=int(rng.integers(1 << 30)), noise_db=float(rng.uniform(-26, -14) if cond == "vhf" else rng.uniform(-36, -24)), drive=drive)
        for _ in range(int(rng.integers(1, 4)) if cond != "stepped" else 0):   # the carrier drops for 40-160 ms
            d = int(rng.uniform(0.04, 0.16) * sr); at = int(rng.integers(0, max(1, len(y) - d)))
            y[at:at + d] = y[at:at + d] * rng.uniform(0, 0.15) + rng.standard_normal(d) * np.std(y) * 0.3
        if cond == "clipped": g = rng.uniform(1.5, 3); y = np.clip(y * g, -0.6, 0.6) / 0.6 * 0.9
    else:
        y = x + rng.standard_normal(len(x)) * 10 ** (-70 / 20)
    return np.clip(y, -1, 1).astype(np.float32)


_POOL = []
def OTHER(rng):
    """Another clip of the same round (a few loaded once per process)."""
    if not _POOL:
        rows = [json.loads(l) for l in open(S / "lines.jsonl")][:400]
        for r in rows:
            f = S / "audio" / r["engine"] / f"{r['id']}.wav"
            if f.exists(): _POOL.append(sf.read(str(f), dtype="float32")[0])
            if len(_POOL) >= 60: break
    return _POOL[int(rng.integers(len(_POOL)))] if _POOL else rng.standard_normal(16000).astype(np.float32) * 0.1


def main():
    rows = [json.loads(l) for l in open(S / "lines.jsonl")]
    done = skipped = 0
    if SHARD: k, n = map(int, SHARD.split("/")); rows = rows[k::n]
    for r in rows:
        src = S / "audio" / r["engine"] / f"{r['id']}.wav"; dst = S / ("aug_" + VARIANT if VARIANT else "aug") / r["engine"] / f"{r['id']}.wav"
        if not src.exists() or dst.exists(): skipped += 1; continue
        x, sr = sf.read(str(src), dtype="float32")
        rng = np.random.default_rng(int(hashlib.md5((r["id"] + VARIANT).encode()).hexdigest()[:8], 16))
        dst.parent.mkdir(parents=True, exist_ok=True)
        sf.write(str(dst), apply(x, cond_for(r["id"]), rng), 16000, subtype="PCM_16"); done += 1
    print(f"augmented {done}, skipped {skipped} (missing or done)")


if __name__ == "__main__":
    main()
