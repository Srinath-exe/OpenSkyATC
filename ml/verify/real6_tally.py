"""Real-ATC exam (real6) per instruction kind and per stage: what the live chain sent right / wrong / held, what the rules (L0)
and the command model alone got right.   python3 ml/verify/real6_tally.py ml/verify/out/r6/<tag>.real6.json"""
import collections, json, sys
import os
g = {r["key"]: r for r in json.load(open(f"ml/s1/freeword/{os.environ.get('EXAM', 'real6')}.json"))}
res = json.load(open(sys.argv[1])); K = collections.defaultdict(lambda: collections.Counter()); W = []
for y in res:
    r = g[y["key"]]; c = y["chain"]; k = K[r["kind"]]; t = K["ALL"]
    for z in (k, t):
        z["n"] += 1; z["sent right"] += c["decision"] == "sent" and c["same"]; z["sent wrong"] += c["decision"] == "sent" and not c["same"]
        z["held"] += c["decision"] != "sent"; z["rules right"] += bool(y["l0"]["ok"] and y["l0"]["same"]); z["model right"] += bool(y["model"]["same"])
    if c["decision"] == "sent" and not c["same"]: W.append((r["heard"], r["line"], c["line"]))
cols = ["n", "sent right", "sent wrong", "held", "rules right", "model right"]
print(f"{'kind':10}" + "".join(f"{c:>13}" for c in cols))
for k in sorted(K, key=lambda k: (k == "ALL", -K[k]["n"])): print(f"{k:10}" + "".join(f"{K[k][c]:>13}" for c in cols))
print("\nwrong sends:"); [print("  ", h, "| gold:", l, "| sent:", s) for h, l, s in W[:20]]
