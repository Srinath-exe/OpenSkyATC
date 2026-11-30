"""Command model v5 vs v6 (current rules) on every exam: right / wrong / non-commands sent. Two lines that mean the same in the
game count as the same: an extra "Roger" before or after, "line up and wait R / cleared for takeoff R" for "cleared for
takeoff R", and "contact external" for "contact approach" when the call said "radar".
    python3 ml/verify/compare6.py [model] [exams...]"""
import json, os, re, sys
EX = sys.argv[1:] or "steps skywest indep stress held rows talk blind5 real6 hard6 real6asr".split(); MODELS = tuple(os.environ.get("MODELS", "2m-free-v5,2m-free-v6").split(","))
def norm(line, heard):
    if not line: return line
    s = re.sub(r"(^|(?<= ))Roger / |\s/ Roger$", "", line)
    s = re.sub(r"Line up and wait (\w+) / Cleared for takeoff \1", r"Cleared for takeoff \1", s)
    if "radar" in heard: s = s.replace("Contact external", "Contact approach")
    return s
tot = {}
for e in EX:
    g = {r["key"]: r for r in json.load(open(f"ml/s1/freeword/{e}.json"))}; out = []
    for b in MODELS:
        f = f"ml/verify/out/r6/now.{b}.{e}.json"
        if not os.path.exists(f): out.append(f"{b}: -"); continue
        x = [0, 0, 0, 0, 0]   # right wrong nc-sent commands non-commands
        for y in json.load(open(f)):
            r = g[y["key"]]; c = y["chain"]
            if r["line"] == "SAY AGAIN": x[4] += 1; x[2] += c["decision"] == "sent" and c.get("line") not in r.get("accept", [])
            else:
                x[3] += 1
                if c["decision"] == "sent":
                    same = c["same"] or norm(c.get("line"), r["heard"]) == norm(r["line"], r["heard"])
                    x[0 if same else 1] += 1
        t = tot.setdefault(b, [0] * 5); [t.__setitem__(k, t[k] + x[k]) for k in range(5)]
        out.append(f"{b}: {x[0]:>4} right {x[1]:>3} wrong {x[2]:>2} nc-sent  (of {x[3]}+{x[4]})")
    print(f"{e:9}", "   ".join(out))
print(f"{'TOTAL':9}", "   ".join(f"{b}: {t[0]:>4} right {t[1]:>3} wrong {t[2]:>2} nc-sent" for b, t in tot.items()))
