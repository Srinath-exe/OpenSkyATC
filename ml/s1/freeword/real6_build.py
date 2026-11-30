"""Exam 'real6': real controller transmissions from the public ATC corpora (ATCO2 test hour, UWB-ATCC test, ATCOSIM test),
labelled with the game's command lines. Only lines whose every instruction the game has are kept (levels, headings, speeds,
takeoff / landing / line-up clearances, ILS, contact, squawk, go around), so the exam measures understanding, not coverage.
Labels come from the patterns below and are checked with the game's own parser (real6_check.cjs); the result is reviewed by
hand before use. Evaluation only: the corpora are non-commercial / evaluation licences and never go into training.

    python3 ml/s1/freeword/real6_build.py > ml/s1/freeword/real6.candidates.jsonl
"""
import json, random, re, sys
from pathlib import Path

M = Path("ml/data/stt/manifests")
NUM = {"zero": 0, "one": 1, "two": 2, "three": 3, "tree": 3, "four": 4, "fower": 4, "five": 5, "fife": 5, "six": 6, "seven": 7, "eight": 8, "nine": 9, "niner": 9}
TEENS = {"ten": 10, "eleven": 11, "twelve": 12, "thirteen": 13, "fourteen": 14, "fifteen": 15, "sixteen": 16, "seventeen": 17, "eighteen": 18, "nineteen": 19}
TENS = {"twenty": 20, "thirty": 30, "forty": 40, "fifty": 50, "sixty": 60, "seventy": 70, "eighty": 80, "ninety": 90}
PHON = {"alpha": "A", "alfa": "A", "bravo": "B", "charlie": "C", "delta": "D", "echo": "E", "foxtrot": "F", "golf": "G", "hotel": "H", "india": "I", "juliett": "J", "juliet": "J",
        "kilo": "K", "lima": "L", "mike": "M", "november": "N", "oscar": "O", "papa": "P", "quebec": "Q", "romeo": "R", "sierra": "S", "tango": "T", "uniform": "U",
        "victor": "V", "whiskey": "W", "whisky": "W", "xray": "X", "x-ray": "X", "yankee": "Y", "zulu": "Z"}
# airline radio names in the corpora -> ICAO prefix (the game's own list first, then the common European ones)
TEL = {"speedbird": "BAW", "united": "UAL", "american": "AAL", "delta": "DAL", "lufthansa": "DLH", "air france": "AFR", "klm": "KLM", "emirates": "UAE", "qatari": "QTR",
       "singapore": "SIA", "cathay": "CPA", "qantas": "QFA", "swiss": "SWR", "swiss air": "SWR", "swissair": "SWR", "shamrock": "EIN", "ryanair": "RYR", "ryan air": "RYR", "easy": "EZY",
       "virgin": "VIR", "turkish": "THY", "transavia": "TRA", "csa": "CSA", "czech airlines": "CSA", "aero lloyd": "AEF", "u s air": "USA", "us air": "USA", "el al": "ELY",
       "nor shuttle": "NAX", "alitalia": "AZA", "iberia": "IBE", "condor": "CFG", "sabena": "SAB", "austrian": "AUA", "tyrolean": "TYR", "britannia": "BAL", "hapag lloyd": "HLF",
       "air berlin": "BER", "germanwings": "GWI", "finnair": "FIN", "scandinavian": "SAS", "sas": "SAS", "aeroflot": "AFL", "lot": "LOT", "pollot": "LOT", "malev": "MAH", "tarom": "ROT",
       "wizz air": "WZZ", "wizzair": "WZZ", "smartwings": "TVS", "travel service": "TVS", "bel avia": "BRU", "belavia": "BRU", "jet airways": "JAI", "edelweiss": "EDW", "crossair": "CRX",
       "air malta": "AMC", "olympic": "OAL", "tap": "TAP", "air portugal": "TAP", "brussels": "BEL", "dan air": "DAN", "monarch": "MON", "air europa": "AEA", "spanair": "JKK",
       "eurowings": "EWG", "luxair": "LGL", "cityjet": "BCY", "aer lingus": "EIN", "air canada": "ACA", "fedex": "FDX", "ups": "UPS", "dhl": "DHK", "skytravel": "SKT", "quality": "QAJ"}

def words(t): return t.lower().replace("-", " ").split()

def number(ws, i):
    """A spoken number at ws[i]: digit by digit ('two seven zero'), grouped ('two seventy', 'twenty five'), or with hundred/thousand.
    Returns (value, next index) or (None, i)."""
    j, ds = i, []
    while j < len(ws) and ws[j] in NUM: ds.append(str(NUM[ws[j]])); j += 1
    if ds and j < len(ws) and ws[j] in ("thousand", "hundred"):
        v = int("".join(ds)) * (1000 if ws[j] == "thousand" else 100); j += 1
        if ws[j - 1] == "thousand" and j + 1 < len(ws) and ws[j] in NUM and ws[j + 1] == "hundred": v += NUM[ws[j]] * 100; j += 2
        return v, j
    if ds and j < len(ws) and (ws[j] in TENS or ws[j] in TEENS):
        v = int("".join(ds)) * 100 + (TENS.get(ws[j]) or TEENS[ws[j]]); j += 1
        if ws[j - 1] in TENS and j < len(ws) and ws[j] in NUM and ws[j] != "zero": v += NUM[ws[j]]; j += 1
        return v, j
    if ds: return int("".join(ds)), j
    if j < len(ws) and ws[j] in TENS:
        v = TENS[ws[j]]; j += 1
        if j < len(ws) and ws[j] in NUM and ws[j] != "zero": v += NUM[ws[j]]; j += 1
        if j < len(ws) and ws[j] == "thousand": v *= 1000; j += 1
        return v, j
    if j < len(ws) and ws[j] in TEENS:
        v = TEENS[ws[j]]; j += 1
        if j < len(ws) and ws[j] == "thousand": v *= 1000; j += 1
        return v, j
    return None, i

def callsign(ws):
    """The callsign at the start of a transmission: radio name + flight number (+ letters). (code, spoken name, words used)."""
    for n in (3, 2, 1):
        name = " ".join(ws[:n])
        if name in TEL: break
    else: return None
    j, ds, ls = n, "", ""
    while j < len(ws) and ws[j] in NUM and not ls: ds += str(NUM[ws[j]]); j += 1
    if j < len(ws) and (ws[j] in TENS or ws[j] in TEENS) and len(ds) <= 1:     # grouped: "four twenty six", "twenty one"
        v, k = number(ws, n)
        if v is not None and v < 10000 and (k >= len(ws) or ws[k] not in ("thousand", "hundred")): ds, j = str(v), k
    while j < len(ws) and ws[j] in PHON and len(ls) < 2 and ds: ls += PHON[ws[j]]; j += 1
    if not ds or len(ds) > 4: return None
    spoken = name + " " + ds + (" " + " ".join(x for x in ws[n:j] if x in PHON) if ls else "")
    return TEL[name] + ds + ls, spoken, j

RWY = r"(?:runway )((?:zero|one|two|three|tree|four|five|fife|six|seven|eight|nine|niner)(?: (?:zero|one|two|three|tree|four|five|fife|six|seven|eight|nine|niner))?)(?: (left|right|center|centre))?"
def rwy(m):
    d = "".join(str(NUM[w]) for w in m.group(1).split()); d = d.zfill(2)
    return d + ({"left": "L", "right": "R", "center": "C", "centre": "C"}[m.group(2)] if m.group(2) else "")

def label(rest):
    """Game command pieces in the order they were said, or None if anything instruction-like is left unexplained.
    Word by word: a trigger, then the longest spoken number that follows."""
    ws = rest.split(); n = len(ws); out = []; used = set()
    def num_at(i):
        v, k = number(ws, i); return (v, k) if v is not None else (None, i)
    def mark(a, b, piece): out.append((a, piece)); used.update(range(a, b))
    i = 0
    while i < n:
        w = ws[i]
        if w in ("descend", "climb", "descending", "climbing"):
            j = i + 1
            for filler in (["and", "maintain"], ["to", "and", "maintain"], ["now", "to"], ["straight", "to"], ["when", "ready", "to"], ["to"], ["maintain"]):
                if ws[j:j + len(filler)] == filler: j += len(filler); break
            fl = ws[j:j + 2] == ["flight", "level"]
            if fl: j += 2
            elif ws[j:j + 1] == ["altitude"]: j += 1
            v, k = num_at(j)
            if v is not None:
                alt = v * 100 if fl else v
                if ws[k:k + 1] == ["feet"]: k += 1
                if 1000 <= alt <= 45000: mark(i, k, ("alt", alt)); i = k; continue
        if w == "heading":
            d = None; a = i
            if i >= 2 and ws[i - 2] == "turn" and ws[i - 1] in ("left", "right"): d = ws[i - 1]; a = i - 2
            elif i >= 1 and ws[i - 1] in ("left", "right"): d = ws[i - 1]; a = i - 1
            elif i >= 1 and ws[i - 1] in ("fly", "continue"): a = i - 1
            v, k = num_at(i + 1)
            if v is not None and 1 <= v <= 360 and k - (i + 1) == 3: mark(a, k, ("hdg", d, v)); i = k; continue
        if w == "speed":
            a = i - 1 if i >= 1 and ws[i - 1] in ("reduce", "increase") else i
            j = i + 1 + (ws[i + 1:i + 2] == ["to"])
            v, k = num_at(j)
            if v is not None and 120 <= v <= 350:
                if ws[k:k + 1] == ["knots"]: k += 1
                mark(a, k, ("spd", v)); i = k; continue
        if w == "squawk":
            ds = ws[i + 1:i + 5]
            if len(ds) == 4 and all(x in NUM and NUM[x] <= 7 for x in ds): mark(i, i + 5, ("sq", "".join(str(NUM[x]) for x in ds))); i += 5; continue
        if w == "go" and ws[i + 1:i + 2] == ["around"]: mark(i, i + 2, ("ga",)); i += 2; continue
        if w == "contact":
            for k in range(i + 1, min(n, i + 4)):
                if ws[k] in ("tower", "ground", "approach", "radar", "departure"):
                    e = k + 1
                    while e < n and (ws[e] in NUM or ws[e] in ("decimal", "point")): e += 1
                    mark(i, e, ("contact", {"radar": "approach"}.get(ws[k], ws[k]))); i = e; break
            else: i += 1
            continue
        i += 1
    s = " " + " ".join(ws) + " "
    for pat, kind in ((r" " + RWY + r" cleared for take ?off", "cto"), (r" cleared for take ?off " + RWY, "cto"), (r" " + RWY + r" cleared to land", "ctl"),
                      (r" cleared to land " + RWY, "ctl"), (r" line up (?:and wait )?" + RWY + r"(?: and wait)?", "luaw"), (r" " + RWY + r" line up(?: and wait)?", "luaw"),
                      (r" cleared (?:for )?(?:the )?i l s (?:approach )?" + RWY, "ils")):
        for m in re.finditer(pat, s):
            a = len(s[:m.start() + 1].split()); b = len(s[:m.end()].split()); mark(a, b, (kind, rwy(m)))
    if not out: return None
    left = " ".join(x for k, x in enumerate(ws) if k not in used)
    if re.search(r"\b(direct|proceed|expect|report|via|hold|cross|after|behind|until|own|descend|climb|heading|speed|cleared|maintain|contact|squawk|vectors?|leave|join|route|approved|stop|taxi|backtrack|vacate|continue|qnh|information|level|altitude|line|runway|land|takeoff|take|approach|turn|reduce|increase|expedite|immediately|when|ready)\b", left): return None
    out.sort(); pieces = []
    for _, p in out:
        if p not in pieces: pieces.append(p)
    if any(p[0] == "cto" for p in pieces): pieces = [p for p in pieces if p[0] != "luaw"]    # "line up runway 31, cleared for takeoff" is one clearance
    txt = []
    for p in pieces:
        k = p[0]
        if k == "alt": txt.append(f"altitude {p[1]}")
        elif k == "hdg": txt.append(f"{p[1] + ' ' if p[1] else ''}heading {p[2]:03d}")
        elif k == "spd": txt.append(f"speed {p[1]}")
        elif k == "cto": txt.append(f"cleared for takeoff {p[1]}")
        elif k == "ctl": txt.append(f"cleared to land {p[1]}")
        elif k == "luaw": txt.append(f"line up and wait {p[1]}")
        elif k == "ils": txt.append(f"cleared ILS {p[1]}")
        elif k == "contact": txt.append(f"contact {p[1]}")
        elif k == "sq": txt.append(f"squawk {p[1]}")
        elif k == "ga": txt.append("go around")
    line = ", ".join(txt); line = line[0].upper() + line[1:]
    return line, [p[0] for p in pieces], pieces

def main():
    rng = random.Random(6); rows = []
    # --train: the corpora's training split, for a development exam (realdev6) that tuning may look at; real6 stays unseen
    files = [("train_all", "train")] if "--train" in sys.argv else [("test_atco2", "atco2"), ("test_uwb", "uwb"), ("test_atcosim", "atcosim")]
    for f, src in files:
        for l in open(M / f"{f}.jsonl"):
            r = json.loads(l)
            if src == "train" and r.get("source") not in ("uwb_atcc", "atcosim"): continue
            if r.get("role") == "pilot": continue
            ws = words(r["text"]); c = callsign(ws)
            if not c: continue
            code, spoken, j = c
            rest = " ".join(ws[j:])
            lab = label(rest)
            if not lab: continue
            line, kinds, pieces = lab
            rows.append({"src": r.get("source", src) if src == "train" else src, "heard": r["text"].lower(), "code": code, "spoken": spoken, "line": f"{code} {line}", "kinds": kinds, "pieces": pieces,
                         "audio": r["audio_filepath"]})
    seen = set(); out = []
    for r in rows:
        if r["heard"] in seen: continue
        seen.add(r["heard"]); out.append(r)
    for r in out: print(json.dumps(r))
    print(len(out), file=sys.stderr)

if __name__ == "__main__": main()
