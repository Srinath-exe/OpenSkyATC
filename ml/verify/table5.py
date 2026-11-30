import json, sys
B = {"live1": "ml/verify/out/free4/live", "v4old": "ml/verify/out/free4/v4"}
def score(tag, exams):
    R = {}
    for t in exams:
        rows = {r["key"]: r for r in json.load(open(f"ml/s1/freeword/{t}.json"))}; x = dict(cmd=0, right=0, wrong=0, neg=0, sent=0, model=0)
        for y in json.load(open(f"{B.get(tag, 'ml/verify/out/free5/' + tag)}.{t}.json")):
            r = rows[y["key"]]; c = y["chain"]
            if r["line"] == "SAY AGAIN": x["neg"] += 1; x["sent"] += c["decision"] == "sent" and c.get("line") not in r.get("accept", [])
            else:
                x["cmd"] += 1; x["model"] += bool(y["model"]["same"])
                if c["decision"] == "sent": x["right" if c["same"] else "wrong"] += 1
        R[t] = x
    return R
tags = sys.argv[1].split(","); exams = sys.argv[2].split(",") if len(sys.argv) > 2 else "steps skywest indep stress held rows talk".split()
S = {t: score(t, exams) for t in tags}
for e in exams + ["total"]:
    print(f"{e:8}", "   ".join(f"{t}: " + (lambda x: f"{x['right']:3}/{x['wrong']}/{x['sent']} m{x['model']} of {x['cmd']}+{x['neg']}")(S[t][e] if e != "total" else {k: sum(S[t][q][k] for q in exams) for k in S[t][exams[0]]}) for t in tags))
