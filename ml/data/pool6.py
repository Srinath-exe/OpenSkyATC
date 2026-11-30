"""Round-6 pool: all of plain6 (real-world radio, ml/data/plain6.py) + 90,000 rows of the round-5 pool, so the game's own
wording is kept.   python3 ml/data/pool6.py -> ml/data/out10/ds/pool.jsonl"""
import json, random
rng = random.Random(6); D = "ml/data/out10/ds"; load = lambda p: [json.loads(l) for l in open(p) if l.strip()]
p6 = load(f"{D}/new.jsonl"); p5 = load("ml/data/out9/ds/pool.jsonl"); rng.shuffle(p5)
pool = p6 + p5[:85000]; rng.shuffle(pool)
open(f"{D}/pool.jsonl", "w").write("\n".join(json.dumps({k: r[k] for k in ("ctx", "said", "line", "kind", "src", "icao") if k in r}) for r in pool) + "\n")
print("plain6", len(p6), "round 5", 85000, "pool", len(pool))
