"""Exam 'real6' from the reviewed candidates (real6_build.py): drops self-corrections and ambiguous callsigns, caps each
source x instruction so one airport's routine calls do not dominate, and gives every line a game context (the aircraft in a
state that fits the instruction, plus four other aircraft on frequency).

    python3 ml/s1/freeword/real6_make.py   ->  ml/s1/freeword/real6.json  (then: node ml/s1/freeword/real6_check.cjs)

real6.json is FROZEN after the hand review of 2026-11-28 (every row read; 211 kept): re-running this script refills the caps with
rows nobody has read, so do not regenerate it; build a new exam under a new name instead.
"""
import collections, json, random, re
from pathlib import Path

import os
D = Path("ml/s1/freeword"); rng = random.Random(66); NAME = os.environ.get("NAME", "real6"); X = int(os.environ.get("CAPX", "1"))
rows = [json.loads(l) for l in open(D / f"{NAME}.candidates.jsonl")]
rows = [r for r in rows if not re.search(r"\b(correction|sorry|disregard|i say again|negative)\b", r["heard"])]
rows = [r for r in rows if not re.match(r"^[A-Z]{3}\d+[A-Z]+\d", r["code"])]          # "csa eight mike three": unclear callsign
# dropped on hand review (2026-11-28): callsigns the decoder misreads (restarts, stray letters, grouped flight numbers) and
# lines with an instruction the game does not have (a route, a hand-off to an area centre)
REVIEW_DROP = ["wizz air four k wizz air four quebec sierra", "lufthansa one kilo k contact", "lufthansa eight lima l runway", "csa eight mike three contact",
               "lufthansa four seven hundred climb", "lufthansa four thousand seven hundred", "alitalia four o four", "air malta one hundred good morning",
               "set course to morok", "contact rhein radar"]
rows = [r for r in rows if not any(x in r["heard"] for x in REVIEW_DROP)]
CAP = {"alt": 70, "cto": 40, "luaw": 32, "contact": 40, "sq": 30, "ctl": 30, "hdg": 30, "spd": 10, "ils": 10, "ga": 10}
rng.shuffle(rows); n = collections.Counter(); keep = []
for r in rows:
    k = (r["src"], tuple(r["kinds"]))
    if n[k] >= X * CAP.get(r["kinds"][0], 20) // (2 if r["src"] in ("uwb", "uwb_atcc") else 1): continue
    n[k] += 1; keep.append(r)
GAME = [("BAW", "speedbird"), ("UAL", "united"), ("DLH", "lufthansa"), ("AFR", "air france"), ("KLM", "klm"), ("RYR", "ryanair"), ("EZY", "easy"), ("SWR", "swiss"), ("UAE", "emirates")]

def name(code, spoken):
    m = re.match(r"^[A-Z]{3}(\d+)([A-Z]*)$", code); tel = re.sub(r"\s+(zero|one|two|three|four|five|six|seven|eight|nine|niner|tree|fife|\w+teen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety).*$", "", spoken)
    return f"{tel} {m.group(1)}" + ("".join(" " + {v: k for k, v in PH.items()}[c] for c in m.group(2)) if m.group(2) else "")
PH = {"alpha": "A", "bravo": "B", "charlie": "C", "delta": "D", "echo": "E", "foxtrot": "F", "golf": "G", "hotel": "H", "india": "I", "juliett": "J", "kilo": "K", "lima": "L", "mike": "M",
      "november": "N", "oscar": "O", "papa": "P", "quebec": "Q", "romeo": "R", "sierra": "S", "tango": "T", "uniform": "U", "victor": "V", "whiskey": "W", "xray": "X", "yankee": "Y", "zulu": "Z"}

def state(r):
    """(arr/dep, frequency, phase, altitude ft or None, runway) that fits the instruction."""
    k = r["kinds"]; rw = next((p[1] for p in r["pieces"] if p[0] in ("cto", "ctl", "luaw", "ils")), None)
    if "cto" in k or "luaw" in k: return "DEP", "TWR", "hold_short", None, rw
    if "ctl" in k or "ga" in k: return "ARR", "TWR", "landing", 900, rw
    if "ils" in k: return "ARR", "APP", "approach", 3000, rw
    alt = next((p[1] for p in r["pieces"] if p[0] == "alt"), None); h = r["heard"]
    if k == ["contact"]:
        to = r["pieces"][0][1]
        return {"ground": ("ARR", "TWR", "rollout", None, "31"), "tower": ("ARR", "APP", "approach", 3000, "31"), "departure": ("DEP", "TWR", "climb", 2500, "31")}.get(to, ("ARR", "APP", "cruise", 24000, None))
    if alt and re.search(r"\bclimb", h): return "DEP", "DEP", "climb", max(2000, alt - rng.choice([2000, 4000, 6000])), None
    if alt and re.search(r"\bdescend", h): return "ARR", "APP", "descent", min(45000, alt + rng.choice([2000, 4000, 6000])), None
    return "ARR", "APP", "cruise", rng.choice([12000, 18000, 24000, 31000, 35000]), None

out = []
for i, r in enumerate(keep):
    ad, fq, ph, alt, rw = state(r); rw = rw or rng.choice(["24", "27", "31", "06"])
    opp = f"{(int(rw[:2]) + 18 - 1) % 36 + 1:02d}" + {"L": "R", "R": "L", "C": "C"}.get(rw[2:], "")
    me = f"{r['code']} {name(r['code'], r['spoken'])} {ad} {fq} {ph}" + (f" {alt}ft" if alt else "") + f" h{rng.randrange(5, 361, 5):03d} {rw}"
    others = []
    for _ in range(4):
        o = rng.choice(keep)
        if rng.random() < 0.5 or o["code"] == r["code"]: p, t = rng.choice(GAME); c, nm = f"{p}{rng.randrange(10, 999)}", None; nm = f"{t} {c[3:]}"
        else: c, nm = o["code"], name(o["code"], o["spoken"])
        if c == r["code"] or any(x.startswith(c + " ") for x in others): continue
        a2 = rng.choice([("ARR", "APP", "cruise", rng.randrange(6000, 36000, 1000)), ("DEP", "DEP", "climb", rng.randrange(3000, 30000, 1000)), ("DEP", "GND", "taxi", None)])
        others.append(f"{c} {nm} {a2[0]} {a2[1]} {a2[2]}" + (f" {a2[3]}ft" if a2[3] else "") + f" h{rng.randrange(5, 361, 5):03d} {rw}")
    lines = [me] + others; rng.shuffle(lines)
    out.append({"key": f"r{i}", "style": "real", "src": r["src"], "kind": r["kinds"][0], "heard": r["heard"], "ctx": f"@{fq} {rw} {opp}\n" + "\n".join(lines),
                "icao": "", "line": r["line"], "audio": r["audio"]})
assert NAME != "real6" or os.environ.get("REBUILD_REAL6"), "real6.json is frozen (hand-reviewed): set NAME=<other> for a new exam"
(D / f"{NAME}.json").write_text(json.dumps(out, indent=0))
print(len(out), collections.Counter(r["src"] for r in out), collections.Counter(r["kind"] for r in out))
