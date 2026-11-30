"""Round 3 lines for the speech model (ml/data/stt/synth3/lines.jsonl): real-world radio and hard ground work, said by
many voices, some with an accent, some fast. Text comes from the command model's checked round-6 data
(ml/data/out10/ds/new.jsonl, ml/data/plain6.py: real airlines, flight levels in hundreds, letter callsigns, greetings,
wind and unit names round the instruction; long taxi routes, crossings, intersections, conditional clearances), which
already drops anything ending like an exam line. Labels are the words said.

    python3 ml/stt/data/lines3.py [--n 16000]
"""
import argparse, json, random, re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
# Kokoro-82M voices. English ones through their own pipeline; the others read English through the American one, which
# keeps their speaker's voice and gives the English a Spanish / French / Hindi / Italian / Portuguese colour.
NATIVE = ("af_heart af_bella af_nicole af_sarah af_sky af_nova af_river af_jessica af_alloy af_aoede af_kore am_adam am_michael "
          "am_echo am_eric am_fenrir am_liam am_onyx am_puck bf_emma bf_isabella bf_alice bf_lily bm_george bm_lewis bm_daniel bm_fable").split()
ACCENT = "ef_dora em_alex ff_siwis hf_alpha hf_beta hm_omega hm_psi if_sara im_nicola pf_dora pm_alex".split()


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--n", type=int, default=16000); ap.add_argument("--seed", type=int, default=303); a = ap.parse_args()
    rng = random.Random(a.seed)
    rows = [json.loads(l) for l in open(ROOT / "ml/data/out10/ds/new.jsonl")]
    hard = [r for r in rows if r["src"] == "plain6h"]; rest = [r for r in rows if r["src"] != "plain6h"]
    pick = rng.sample(hard, min(len(hard), a.n * 2 // 5)); pick += rng.sample(rest, a.n - len(pick)); rng.shuffle(pick)
    out = []
    for i, r in enumerate(pick):
        said = re.sub(r"\s+", " ", r["said"]).strip()
        v = rng.choice(ACCENT) if rng.random() < 0.35 else rng.choice(NATIVE)
        speed = round(rng.uniform(1.15, 1.4) if rng.random() < 0.3 else rng.uniform(0.92, 1.15), 2)   # a third said fast, as busy controllers do
        out.append({"id": f"u{i:05d}", "engine": "kokoro", "voice": v, "speed": speed, "say": said, "text": said, "src": r["src"],
                    "line": r["line"], "kind": r["kind"], "icao": r.get("icao"), "ctx": r["ctx"]})
    p = ROOT / "ml/data/stt/synth3/lines.jsonl"; p.write_text("\n".join(json.dumps(x) for x in out) + "\n")
    print(len(out), "lines ->", p, sum(x["voice"] in ACCENT for x in out), "accented", sum(x["speed"] >= 1.15 for x in out), "fast")


if __name__ == "__main__":
    main()
