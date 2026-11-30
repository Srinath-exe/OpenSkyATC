"""Round-5 pool: all of plain5, part of rounds 3 and 4, everyday wording (out5, out6), and standard phraseology in which the rare
kinds are brought up to 1,500-2,500 lines each (round 4 had 74 go-arounds in 54,000 lines and forgot them).
python3 ml/data/pool5.py -> ml/data/out9/ds/pool.jsonl"""
import collections, json, random, sys
sys.path.insert(0, "ml/data"); from plain3 import skywest
rng = random.Random(5); D = "ml/data/out9/ds"; load = lambda p: [json.loads(l) for l in open(p) if l.strip()]
p5 = load(f"{D}/new.jsonl"); r4 = load(f"{D}/r4.jsonl"); r3 = load(f"{D}/r3.jsonl"); rng.shuffle(r4); rng.shuffle(r3)
r4 = [r for r in r4 if r["line"] != "SAY AGAIN"] + [r for r in r4 if r["line"] == "SAY AGAIN"][:2500]
plain = load("ml/data/out5/ds/train_plain.jsonl") + load("ml/data/out6/ds/v2.jsonl"); rng.shuffle(plain)
by = collections.defaultdict(list)
for r in load("ml/data/out4/ds/train.jsonl"): by[r["kind"]].append(skywest(r))
std = []
for k, v in by.items():
    n = {"heading": 4000, "taxi": 3500, "altitude": 3000, "speed": 2000, "sayAgain": 1500}.get(k, min(1500, len(v)))
    rng.shuffle(v); std += v[:n]; 
    if len(v) < 800 and k not in ("priority", "holdAll"): std += v[:400]
pool = p5 + r4[:9000] + r3[:9000] + plain[:24000] + std; rng.shuffle(pool)
open(f"{D}/pool.jsonl", "w").write("\n".join(json.dumps({k: r[k] for k in ("ctx", "said", "line", "kind", "src", "icao") if k in r}) for r in pool) + "\n")
print("plain5", len(p5), "r4", len(r4[:9000]), "r3", len(r3[:9000]), "plain", len(plain[:24000]), "std", len(std), "pool", len(pool), "say again", sum(r["line"] == "SAY AGAIN" for r in pool), "go around", sum("Go around" in r["line"] for r in pool))
