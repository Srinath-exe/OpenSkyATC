"""Exam 'hard6': hard ground and tower work at the game's six airports, with their real runways and taxiways (labels checked
against each airport's layout). Written with wording of its own, not the training generator's banks (ml/data/plain6.py):
long routes, runway crossings, intersections, conditional clearances, takeoff headings, land-and-hold-short, exits, pushback,
full go-arounds, give way / follow, said densely ("two eight left at mike one", "niner", "tree"). Evaluation only.

    node (layouts: .tmp/airport_lists.json) ; python3 ml/s1/freeword/hard6_build.py ; node ml/s1/freeword/hard6_check.cjs
"""
import json, random, re
from pathlib import Path

rng = random.Random(606); L = json.load(open(".tmp/airport_lists.json"))
ONES = "zero one two three four five six seven eight nine".split()
PH = {"A": "alpha", "B": "bravo", "C": "charlie", "D": "delta", "E": "echo", "F": "foxtrot", "G": "golf", "H": "hotel", "J": "juliett", "K": "kilo", "L": "lima",
      "M": "mike", "N": "november", "P": "papa", "Q": "quebec", "R": "romeo", "S": "sierra", "T": "tango", "U": "uniform", "V": "victor", "W": "whiskey", "Y": "yankee", "Z": "zulu"}
AL = [("UAL", "united"), ("BAW", "speedbird"), ("DLH", "lufthansa"), ("AFR", "air france"), ("UAE", "emirates"), ("SIA", "singapore"), ("JAL", "japan air"), ("ANA", "all nippon"),
      ("DAL", "delta"), ("AAL", "american"), ("QFA", "qantas"), ("CPA", "cathay"), ("KLM", "klm"), ("ETD", "etihad"), ("JBU", "jetblue")]

def dig(c): return {"9": rng.choice(["nine", "niner", "niner"]), "3": rng.choice(["three", "three", "tree"]), "5": rng.choice(["five", "five", "fife"])}.get(c) or ONES[int(c)]
def rwy(r):
    m = re.match(r"(\d+)([LRC]?)$", r); n, s = m.group(1).zfill(2), m.group(2)
    return " ".join(dig(c) for c in n) + {"L": " left", "R": " right", "C": rng.choice([" center", " centre"])}.get(s, "")
def twy(t): return PH[t[0]] + ("" if len(t) == 1 else " " + " ".join(dig(c) for c in t[1:]))
def hdg(h): return " ".join(dig(c) for c in f"{h:03d}")
def alt(ft): return f"{ONES[ft // 1000]} thousand" + (f" {ONES[ft // 100 % 10]} hundred" if ft % 1000 else "")
def flight():
    p, t = rng.choice(AL); n = rng.randrange(10, 1000); return f"{p}{n}", f"{t} {n}", f"{t} {' '.join(ONES[int(c)] for c in str(n))}"
def ctxl(cs, name, ad, fq, ph, alt_ft, h, r): return f"{cs} {name} {ad} {fq} {ph}" + (f" {alt_ft}ft" if alt_ft else "") + f" h{h:03d} {r}"

rows = []
for icao, A in L.items():
    T = [t for t in A["taxiways"] if t[0] in PH]; R = A["runways"]
    for _ in range(26):
        cs, name, said = flight(); ocs, oname, osaid = flight()
        while ocs == cs: ocs, oname, osaid = flight()
        r = rng.choice(R); xs = [x for x in R if x[:2] != r[:2]]; x = rng.choice(xs) if xs else None
        route = rng.sample(T, rng.choice([3, 3, 4, 4, 5])); rw_ = ", ".join(route); rsaid = rng.choice([" ", ", ", " and "]).join(twy(t) for t in route) if rng.random() < .6 else " ".join(twy(t) for t in route)
        t1 = rng.choice(T); h = rng.randrange(1, 37) * 10; a = rng.choice([2000, 3000, 4000, 5000])
        k = rng.choice(["taxi", "taxi2", "taxix", "taxint", "luawint", "luawbeh", "crossbeh", "ctohdg", "ctoimm", "ctllahso", "ctlexit", "vacate", "holdshort", "push", "ga", "giveway", "follow"])
        st = ("DEP", "GND", "taxi", None)
        if k == "taxi": s, l = f"{said} taxi holding point runway {rwy(r)} via {rsaid}", f"Taxi RWY {r} via {rw_}"
        elif k == "taxi2": s, l = f"{said} via {rsaid} taxi to runway {rwy(r)}", f"Taxi RWY {r} via {rw_}"
        elif k == "taxix" and x: s, l = f"{said} taxi runway {rwy(r)} via {rsaid} crossing runway {rwy(x)}", f"Taxi RWY {r} via {rw_}, cross {x}"
        elif k == "taxint": s, l = f"{said} for departure runway {rwy(r)} intersection {twy(t1)} taxi via {rsaid}", f"Taxi RWY {r} at {t1} via {rw_}"
        elif k == "luawint": s, l, st = f"{said} from {twy(t1)} line up runway {rwy(r)} and wait", f"Line up and wait {r} at {t1}", ("DEP", "TWR", "hold_short", None)
        elif k == "luawbeh": s, l, st = f"{said} behind {osaid} on short final runway {rwy(r)} line up and wait behind", f"Line up and wait {r}, behind {ocs}", ("DEP", "TWR", "hold_short", None)
        elif k == "crossbeh" and x: s, l = f"{said} after the landing {osaid} cross runway {rwy(x)}", f"Cross {x}, behind {ocs}"
        elif k == "ctohdg": s, l, st = f"{said} runway {rwy(r)} clear for takeoff turn left heading {hdg(h)}", f"Cleared for takeoff {r}, hdg {h:03d}", ("DEP", "TWR", "hold_short", None)
        elif k == "ctoimm": s, l, st = f"{said} wind {hdg(rng.randrange(1, 37) * 10)} at {ONES[rng.randrange(2, 10)]} runway {rwy(r)} cleared for immediate takeoff", f"Cleared for immediate takeoff {r}", ("DEP", "TWR", "hold_short", None)
        elif k == "ctllahso" and x: s, l, st = f"{said} cleared to land runway {rwy(r)} hold short of crossing runway {rwy(x)}", f"Cleared to land {r}, hold short {x}", ("ARR", "TWR", "landing", 800)
        elif k == "ctlexit": s, l, st = f"{said} runway {rwy(r)} cleared to land plan to exit {twy(t1)}", f"Cleared to land {r}, exit {t1}", ("ARR", "TWR", "landing", 800)
        elif k == "vacate": s, l, st = f"{said} vacate at {twy(t1)}", f"Vacate runway via {t1}", ("ARR", "TWR", "rollout", None)
        elif k == "holdshort": s, l = f"{said} hold short of runway {rwy(r)} traffic on short final", f"Hold short {r}"
        elif k == "push":
            d = rng.choice(["north", "south", "east", "west"]); s, l, st = f"{said} cleared to push face {d} expect runway {rwy(r)}", f"Pushback approved, face {d[0].upper()}, expect {r}", ("DEP", "GND", "parked", None)
        elif k == "ga": s, l, st = f"{said} go around go around climb {alt(a)} heading {hdg(h)}", f"Go around, hdg {h:03d}, climb {a}", ("ARR", "TWR", "landing", 600)
        elif k == "giveway": s, l = f"{said} give way to the {osaid} passing left to right", f"Give way to {ocs}"
        elif k == "follow": s, l = f"{said} follow the {osaid} to the holding point", f"Follow {ocs}"
        else: continue
        me = ctxl(cs, name, st[0], st[1], st[2], st[3], rng.randrange(5, 361, 5), r)
        other = ctxl(ocs, oname, rng.choice(["ARR", "DEP"]), rng.choice(["TWR", "GND"]), rng.choice(["landing", "taxi"]), None, rng.randrange(5, 361, 5), r)
        extra = [ctxl(*flight()[:2], "DEP", "GND", "taxi", None, rng.randrange(5, 361, 5), rng.choice(R)) for _ in range(2)]
        lines = [me, other] + extra; rng.shuffle(lines)
        rows.append({"key": f"h{len(rows)}", "style": "hard", "kind": k, "heard": s, "ctx": f"@{st[1]} " + " ".join(R[:4]) + "\n" + "\n".join(lines), "icao": icao, "line": f"{cs} {l}"})
Path("ml/s1/freeword/hard6.json").write_text(json.dumps(rows, indent=0)); print(len(rows))
