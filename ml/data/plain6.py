"""Training data, round 6: real-world radio. Round 5 taught the game's own world (numbered callsigns of 45 airlines,
terminal-area altitudes, plain wording). Measured on real controller transmissions (ml/s1/freeword/real6.json, from the
public ATC corpora's test splits) the command model alone got 22 of 211 right: it had never seen a flight level, a letter
callsign (CSA72C), an airline outside the game, a greeting, a unit naming itself, a wind readout round a clearance or a
frequency after "contact". This round adds those, written from ICAO / European and FAA phraseology (not from the corpora's
text: the corpora are evaluation only), on top of a sample of round 5 so nothing learnt is lost.

Each row: a game context from the exporter (ctx); with probability REAL a real-world aircraft is added to it (callsign
with letters or an airline the game does not fly, en route or at the runway) and addressed; the call is built from phrase
banks with radio wrapping, sometimes two or three instructions, sometimes recogniser-style slips. Labels are checked by
the game's parser (ml/data/check5.cjs) before use.

    python3 ml/data/plain6.py ml/data/out3/{KBOS,OMDB,RJTT,VHHH}.jsonl --out ml/data/out10/ds
"""
import argparse, collections, json, random, re, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from plain import ONES, digits, level_words, pick  # noqa: E402
from plain3 import skywest, rw  # noqa: E402
from plain5 import spoken, air_cmd, gnd_cmd, OPEN, TAIL  # noqa: E402

# ---- real-world airlines (radio name, ICAO) the game does not fly, plus some it does, said the way they are on the radio
REAL_AL = [("csa", "CSA"), ("lufthansa", "DLH"), ("swiss", "SWR"), ("alitalia", "AZA"), ("iberia", "IBE"), ("air france", "AFR"), ("klm", "KLM"), ("speedbird", "BAW"),
           ("austrian", "AUA"), ("condor", "CFG"), ("sabena", "SAB"), ("tarom", "ROT"), ("malev", "MAH"), ("lot", "LOT"), ("finnair", "FIN"), ("scandinavian", "SAS"),
           ("aeroflot", "AFL"), ("wizz air", "WZZ"), ("ryanair", "RYR"), ("easy", "EZY"), ("nor shuttle", "NAX"), ("el al", "ELY"), ("belavia", "BRU"), ("air malta", "AMC"),
           ("turkish", "THY"), ("edelweiss", "EDW"), ("tyrolean", "TYR"), ("hapag lloyd", "HLF"), ("air berlin", "BER"), ("germanwings", "GWI"), ("eurowings", "EWG"),
           ("luxair", "LGL"), ("vueling", "VLG"), ("smartwings", "TVS"), ("olympic", "OAL"), ("air portugal", "TAP"), ("shamrock", "EIN"), ("emirates", "UAE"),
           ("qatari", "QTR"), ("delta", "DAL"), ("united", "UAL"), ("american", "AAL"), ("aero lloyd", "AEF"), ("crossair", "CRX"), ("air baltic", "BTI"), ("ice air", "ICE")]
PH = {"A": "alpha", "B": "bravo", "C": "charlie", "D": "delta", "E": "echo", "F": "foxtrot", "G": "golf", "H": "hotel", "I": "india", "J": "juliett", "K": "kilo", "L": "lima",
      "M": "mike", "N": "november", "O": "oscar", "P": "papa", "Q": "quebec", "R": "romeo", "S": "sierra", "T": "tango", "U": "uniform", "V": "victor", "W": "whiskey",
      "X": "xray", "Y": "yankee", "Z": "zulu"}
UNIT = ["prague", "praha", "ruzyne", "zurich", "geneva", "milano", "padova", "roma", "rhein", "langen", "maastricht", "wien", "munchen", "bratislava", "budapest", "warszawa",
        "london", "scottish", "shannon", "brest", "reims", "paris", "marseille", "karlsruhe", "frankfurt", "amsterdam", "brussels", "copenhagen", "stockholm", "oslo", "helsinki",
        "madrid", "barcelona", "lisboa", "athens", "istanbul", "dublin", "manchester", "berlin", "dusseldorf", "hamburg", "stuttgart", "salzburg", "ljubljana", "zagreb"]
GREET = ["good morning", "good afternoon", "good evening", "good day", "hello", "hi", "morning", "evening"]
BYE = ["good bye", "bye bye", "bye", "good day", "thank you good bye", "see you", "have a nice flight", "have a good one", "cheers", "servus", "ciao"]
KNOTS_W = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "one zero", "one two", "one five", "two zero"]

def fl_words(fl, rng):
    """'three five zero', 'three hundred', 'two seventy' (flight level as said)."""
    if fl % 100 == 0 and rng.random() < 0.35: return f"{ONES[fl // 100]} hundred"
    if fl % 10 == 0 and fl >= 200 and rng.random() < 0.1: return f"{ONES[fl // 100]} {['', 'ten', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'][fl // 10 % 10]}".strip()
    return " ".join(ONES[int(c)] for c in f"{fl:03d}")

def real_aircraft(rng):
    """A real-world aircraft: (callsign, ctx name, said name). Letters after the number half the time; numbers sometimes grouped."""
    tel, icao = pick(rng, REAL_AL)
    n = rng.choice([rng.randrange(1, 10), rng.randrange(10, 100), rng.randrange(100, 1000), rng.randrange(1000, 10000)])
    letters = "".join(rng.choice("ABCDEFGHJKLMNPQRSTUVWXYZ") for _ in range(rng.choice([1, 2]))) if rng.random() < 0.5 and n < 1000 else ""     # CSA72C, DLH9TP; not DLH3776NF
    cs = f"{icao}{n}{letters}"
    if rng.random() < 0.15 and 100 <= n < 1000 and not letters and n % 100: num = f"{ONES[n // 100]} {'twenty thirty forty fifty sixty seventy eighty ninety'.split()[n // 10 % 10 - 2] if n // 10 % 10 >= 2 else digits(n % 100)}" if n % 10 == 0 else digits(n)
    elif rng.random() < 0.08 and n >= 1000 and n % 100 == 0: num = f"{ONES[n // 1000]} {ONES[n // 100 % 10]} hundred"
    else: num = " ".join(ONES[int(c)] for c in str(n))
    said = f"{tel} {num}" + ("".join(" " + PH[c] for c in letters) if letters else "")
    name = f"{tel} {n}" + ("".join(" " + PH[c].replace('juliett', 'juliett') for c in letters) if letters else "")
    return cs, name, said

def wind(rng):
    if rng.random() < 0.2: return pick(rng, ["wind calm", "wind is calm", "wind variable three knots"])
    d = rng.randrange(1, 37) * 10; return f"wind {' '.join(ONES[int(c)] for c in f'{d:03d}')} degrees {pick(rng, KNOTS_W)} knots" + (f" gusting {pick(rng, ['two zero', 'two five', 'three zero'])}" if rng.random() < 0.1 else "")

def freq(rng):
    a = rng.randrange(118, 137); b = rng.choice(["one", "two", "two five", "three seven five", "four", "five", "five five", "six", "seven", "seven five", "eight", "nine", "zero two five"])
    return f"{' '.join(ONES[int(c)] for c in str(a))} {pick(rng, ['decimal', 'decimal', 'point'])} {b}"

def rwy_words(r, rng): return rw(r, rng).replace("the ", "").replace("runway ", "")

def real_call(rng, st, r):
    """(said, line) for the real-world aircraft in state st ('enroute' / 'tma' / 'dep' / 'arr' / 'rollout')."""
    parts, lines = [], []
    if st in ("enroute", "tma"):
        nk = rng.choices([1, 2, 3], [70, 24, 6])[0]; kinds = rng.sample(["alt", "alt", "hdg", "spd", "sq"], nk)
        if "sq" in kinds and kinds[0] != "sq": kinds.remove("sq"); kinds.insert(0, "sq")      # "squawk ..., climb ..." is the usual order
        for k in dict.fromkeys(kinds):
            if k == "alt":
                if st == "enroute":
                    fl = rng.randrange(60, 411, 10); up = rng.random() < 0.5
                    v = f"flight level {fl_words(fl, rng)}"; ft = fl * 100
                else:
                    ft = rng.choice(list(range(2000, 13001, 1000)) + [2500, 3500, 4500, 5500]); up = rng.random() < 0.4
                    v = level_words(ft, rng) + pick(rng, ["", "", " feet", " feet qnh one zero one three", " on qnh one zero two two"])
                verb = pick(rng, ["climb", "climb to", "climb and maintain", "climb now to", "climb straight to", "when ready climb", "start climb to", "climb further to"]) if up else \
                       pick(rng, ["descend", "descend to", "descend and maintain", "descend now to", "when ready descend to", "start descent to", "descend further to"])
                s = f"{verb} {v}" + pick(rng, ["", "", "", " initially", " expect higher later", " due traffic", " rate two thousand or more", " rate not above one five zero zero feet", " level by bravo"])
                if "level by" in s: s = s.replace(" level by bravo", "")
                parts.append(s); lines.append(f"altitude {ft}" + (" when ready" if "when ready" in verb else ""))
            elif k == "hdg":
                h = rng.randrange(1, 37) * 10 if rng.random() < .7 else rng.randrange(5, 361, 5); d = rng.choice([None, "left", "right"])
                w = " ".join(ONES[int(c)] for c in f"{h:03d}")
                s = (f"turn {d} heading {w}" if d and rng.random() < .7 else f"{pick(rng, ['', 'further '])}{d} heading {w}" if d else f"{pick(rng, ['fly', 'continue', 'fly', ''])} heading {w}").strip()
                s += pick(rng, ["", "", " vectors for ils", " for separation", " due traffic", " for sequencing", " i will call you back for navigation"])
                parts.append(s); lines.append(f"{d + ' ' if d else ''}heading {h:03d}")
            elif k == "spd":
                v = rng.randrange(14, 33) * 10; w = digits(v)
                s = pick(rng, [f"reduce speed {w} knots", f"speed {w} knots", f"reduce to {w} knots", f"speed {w} or less", f"maintain {w} knots", f"reduce speed {w} knots until four miles final",
                               f"speed {w} till four miles", f"reduce {w} knots till four miles final", f"increase speed {w} knots", f"speed {w} knots or greater"])
                parts.append(s); lines.append(f"speed {v}" + (" until 4 NM" if re.search(r"(until|till) four miles", s) else ""))
            elif k == "sq":
                c = "".join(str(rng.randrange(0, 8)) for _ in range(4))
                if c in ("7500", "7600", "7700"): c = "4521"
                parts.append(pick(rng, ["squawk ", "squawk ", "reset squawk ", "squawk code "]) + " ".join(ONES[int(x)] for x in c)); lines.append(f"squawk {c}")
        if rng.random() < 0.35 and st == "enroute":
            parts.insert(0, pick(rng, ["identified", "is identified", "roger"]))     # (not "radar contact": that is a game command)
        said = " ".join(parts)
    else:
        rr = r
        if st == "dep":
            k = rng.choice(["cto", "cto", "luaw"])
            if k == "cto":
                said = pick(rng, [f"runway {rwy_words(rr, rng)} cleared for takeoff {wind(rng)}", f"{wind(rng)} runway {rwy_words(rr, rng)} cleared for takeoff",
                                  f"line up runway {rwy_words(rr, rng)} cleared for takeoff {wind(rng)}", f"runway {rwy_words(rr, rng)} cleared for take off"]); lines.append(f"cleared for takeoff {rr}")
            else:
                said = pick(rng, [f"line up runway {rwy_words(rr, rng)}", f"line up and wait runway {rwy_words(rr, rng)}", f"runway {rwy_words(rr, rng)} line up and wait", f"line up runway {rwy_words(rr, rng)} and wait"]); lines.append(f"line up and wait {rr}")
        elif st == "arr":
            said = pick(rng, [f"runway {rwy_words(rr, rng)} cleared to land {wind(rng)}", f"{wind(rng)} runway {rwy_words(rr, rng)} cleared to land", f"cleared to land runway {rwy_words(rr, rng)} {wind(rng)}"]); lines.append(f"cleared to land {rr}")
        else:
            to = pick(rng, ["ground", "ground", "tower", "departure", "radar", "control"])
            said = f"contact {pick(rng, UNIT) + ' ' if rng.random() < .6 else ''}{to}" + (f" {freq(rng)}" if rng.random() < .75 else "") + (f" {pick(rng, BYE)}" if rng.random() < .5 else "")
            lines.append("contact " + {"radar": "approach", "control": "external"}.get(to, to))
    line = ", ".join(lines); return said, line[0].upper() + line[1:]

def wrap(rng, said, name, st):
    """Radio round the call: callsign first (sometimes again at the end), greetings, the unit naming itself, goodbyes."""
    head = name
    if rng.random() < 0.25: head += " " + pick(rng, UNIT) + " " + ({"dep": "tower", "arr": "tower", "rollout": "tower"}.get(st) or pick(rng, ["radar", "control", "approach", "director"]))
    if rng.random() < 0.3: head += " " + pick(rng, GREET)
    if rng.random() < 0.08: head += " roger"
    s = f"{head} {said}"
    if rng.random() < 0.15: s += " " + pick(rng, BYE)
    if rng.random() < 0.08: s += " " + name
    return s


# ---- hard ground and tower: every runway / taxi command the game has, said densely, the way a busy tower or ground says it
TWY6 = [f"{l}{d}" for l in "ABCDEFGHJKLMNPRSTWZ" for d in ("", "", "1", "2", "3", "4", "5", "7")]
def twy_words(t): return PH[t[0]] + ("" if len(t) == 1 else " " + " ".join(ONES[int(c)] for c in t[1:]))
def rwd(r, rng):
    """'two eight left', 'one niner right', 'zero niner', 'three six center' (ICAO digits sometimes)."""
    m = re.match(r"(\d+)([LRC]?)$", r); num, side = (m.group(1).zfill(2), m.group(2)) if m else ("27", "")
    d = " ".join(("niner" if c == "9" and rng.random() < .5 else "tree" if c == "3" and rng.random() < .2 else "fife" if c == "5" and rng.random() < .2 else ONES[int(c)]) for c in num)
    return d + {"L": " left", "R": " right", "C": pick(rng, [" center", " centre"])}.get(side, "")
def route(rng, n):
    ts = rng.sample(TWY6, n); return ts, ", ".join(ts)
def joinw(rng, ws): return pick(rng, [" ", " ", ", ", " then ", " and "]).join(ws) if len(ws) > 1 else ws[0]

def hard_ground(rng, rwys, other_cs, other_said):
    """(said, line) for a departure or arrival on the ground / at the runway."""
    r = pick(rng, rwys); w = rwd(r, rng); xs = [x for x in rwys if x != r] or [r]
    k = rng.choices(["taxi", "taxix", "luaw_int", "luaw_behind", "cto_hdg", "cto_imm", "ctl_lahso", "ctl_exit", "exit", "vacate", "cross_behind", "cont_hs", "push", "ga_full", "x_exp"],
                    [16, 14, 6, 7, 6, 4, 4, 5, 5, 3, 5, 5, 5, 5, 3])[0]
    if k in ("taxi", "taxix"):
        ts, lab = route(rng, rng.choice([2, 3, 3, 4, 5, 6])); via = joinw(rng, [twy_words(x) for x in ts])
        at = pick(rng, TWY6) if rng.random() < 0.25 else None
        dest = f"runway {w}" + (f" {pick(rng, ['at', 'at intersection', 'intersection'])} {twy_words(at)}" if at else "")
        xs2 = [x for x in xs if x[:2] != r[:2]]; cross = rng.sample(xs2, min(len(xs2), rng.choice([1, 1, 2]))) if k == "taxix" and xs2 else []   # never the departure runway itself
        hs = None if cross or rng.random() < .5 else pick(rng, TWY6)
        s = pick(rng, [f"taxi to holding point {dest} via {via}", f"taxi {dest} via {via}", f"taxi via {via} to {dest}", f"{dest} taxi via {via}", f"taxi to {dest} via {via}"])
        if cross: s += " " + " ".join(pick(rng, [f"cross runway {rwd(c, rng)}", f"cross {rwd(c, rng)}"]) for c in cross)
        if hs: s += f" hold short of {pick(rng, ['taxiway ', ''])}{twy_words(hs)}"
        line = f"Taxi RWY {r}" + (f" at {at}" if at else "") + f" via {lab}" + ("".join(f", cross {c}" for c in cross)) + (f", hold short twy {hs}" if hs else "")
        return s, line
    if k == "luaw_int":
        at = pick(rng, TWY6); return pick(rng, [f"runway {w} at {twy_words(at)} line up and wait", f"line up and wait runway {w} intersection {twy_words(at)}", f"via {twy_words(at)} line up and wait runway {w}"]), f"Line up and wait {r} at {at}"
    if k == "luaw_behind" and other_cs:
        return pick(rng, [f"behind the landing {other_said} line up and wait runway {w} behind", f"behind {other_said} on short final line up and wait runway {w}",
                          f"after the landing {other_said} line up runway {w} and wait"]), f"Line up and wait {r}, behind {other_cs}"
    if k == "cto_hdg":
        h = rng.randrange(1, 37) * 10; hw = " ".join(ONES[int(c)] for c in f"{h:03d}")
        return pick(rng, [f"runway {w} cleared for takeoff turn right heading {hw}", f"fly heading {hw} runway {w} cleared for takeoff", f"after departure fly heading {hw} runway {w} cleared for takeoff",
                          f"runway {w} cleared for takeoff {wind(rng)} fly heading {hw}"]), f"Cleared for takeoff {r}, hdg {h:03d}"
    if k == "cto_imm":
        return pick(rng, [f"runway {w} cleared for immediate takeoff", f"cleared for immediate takeoff runway {w} traffic on final", f"traffic two mile final runway {w} cleared for immediate takeoff no delay"]), f"Cleared for immediate takeoff {r}"
    if k == "ctl_lahso" and xs:
        x = pick(rng, xs); return pick(rng, [f"runway {w} cleared to land hold short of runway {rwd(x, rng)}", f"cleared to land runway {w} hold short {rwd(x, rng)}", f"{wind(rng)} runway {w} cleared to land hold short runway {rwd(x, rng)} for crossing traffic"]), f"Cleared to land {r}, hold short {x}"
    if k == "ctl_exit":
        e = pick(rng, TWY6); return pick(rng, [f"runway {w} cleared to land expect exit {twy_words(e)}", f"cleared to land runway {w} exit {pick(rng, ['left', 'right'])} {twy_words(e)}", f"runway {w} cleared to land {wind(rng)} vacate via {twy_words(e)}"]), f"Cleared to land {r}, exit {e}"
    if k == "exit":
        e = pick(rng, TWY6); return pick(rng, [f"exit {pick(rng, ['left', 'right'])} {twy_words(e)} contact ground", f"turn {pick(rng, ['left', 'right'])} at {twy_words(e)} contact ground one two one decimal eight", f"take {twy_words(e)} when able contact ground"]), f"Exit {e}, contact ground"
    if k == "vacate":
        e = pick(rng, TWY6); return pick(rng, [f"vacate runway via {twy_words(e)}", f"vacate via {twy_words(e)}", f"vacate the runway at {twy_words(e)}"]), f"Vacate runway via {e}"
    if k == "cross_behind" and other_cs:
        return pick(rng, [f"behind the landing {other_said} cross runway {w}", f"after the departing {other_said} cross runway {w} behind", f"cross runway {w} behind {other_said}"]), f"Cross {r}, behind {other_cs}"
    if k == "cont_hs":
        return pick(rng, [f"continue taxi hold short runway {w}", f"continue and hold short of runway {w}", f"keep going hold short {w}", f"continue hold short runway {w} landing traffic"]), f"Continue, hold short {r}"
    if k == "push":
        d = pick(rng, ["north", "south", "east", "west"])
        return pick(rng, [f"push and start approved face {d} expect runway {w}", f"pushback approved tail {d} expect {w}", f"push back facing {d} expect runway {w}"]), f"Pushback approved, face {d[0].upper()}, expect {r}"
    if k == "ga_full":
        h = rng.randrange(1, 37) * 10; a = rng.choice([2000, 3000, 4000, 5000]); hw = " ".join(ONES[int(c)] for c in f"{h:03d}")
        return pick(rng, [f"go around fly heading {hw} climb {level_words(a, rng)}", f"go around i say again go around fly heading {hw} climb and maintain {level_words(a, rng)}", f"go around runway occupied heading {hw} climb {level_words(a, rng)}"]), f"Go around, hdg {h:03d}, climb {a}"
    if k == "x_exp":
        return pick(rng, ["expedite crossing", "expedite crossing traffic on final", "expedite across the runway"]), "Expedite crossing"
    return None

SLIP = [("flight level", "level"), ("flight level", "flight lever"), ("descend", "descent"), ("climb", "climbing"), ("heading", "heading heading"), ("squawk", "squawking"),
        ("runway", "runaway"), ("cleared", "clear"), ("decimal", "decimals"), ("knots", "nots"), ("contact", "contacts"), ("to ", "two "), ("for ", "four ")]
def slip(rng, s):
    """A recogniser-style slip that keeps the meaning: one word changed or dropped."""
    a, b = pick(rng, SLIP)
    if a in s: return s.replace(a, b, 1)
    w = s.split()
    if len(w) > 6:
        i = rng.randrange(1, len(w) - 1)
        if w[i] in ("good", "morning", "afternoon", "bye", "and", "now", "the", "to"): del w[i]
    return " ".join(w)

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("inputs", nargs="+"); ap.add_argument("--out", default="ml/data/out10/ds"); ap.add_argument("--seed", type=int, default=66)
    ap.add_argument("--n", type=int, default=48000); ap.add_argument("--real", type=float, default=0.6); ap.add_argument("--hard", type=float, default=0.7)
    a = ap.parse_args(); rng = random.Random(a.seed); out = Path(a.out); out.mkdir(parents=True, exist_ok=True)
    # never copy an exam line: drop a row whose last five words end any exam line (all exams, including the real ones)
    tails = set()
    for p in ("steps", "skywest", "indep", "stress", "held", "talk", "real6", "realdev6"):
        f = Path(f"ml/s1/freeword/{p}.json")
        if f.exists(): tails |= {tuple(re.sub("'", "", r["heard"]).split()[-5:]) for r in json.loads(f.read_text()) if len(r["heard"].split()) >= 8}
    recs = [skywest(json.loads(l)) for p in a.inputs for l in open(p)]
    rows = []; dropped = 0
    while len(rows) < a.n:
        rec = pick(rng, recs); lines = rec["ctx"].splitlines()
        if len(lines) < 2: continue
        rwys = [x for x in lines[0].split()[1:] if x[:1].isdigit()] or ["27"]
        if rng.random() < a.real:
            cs, name, said_name = real_aircraft(rng)
            st = rng.choices(["enroute", "tma", "dep", "arr", "rollout"], [38, 22, 16, 12, 12])[0]; r = pick(rng, rwys)
            said, line = real_call(rng, st, r)
            if st == "enroute": ctxl = f"{cs} {name} {pick(rng, ['ARR', 'DEP'])} {pick(rng, ['APP', 'DEP', 'EXT'])} cruise {rng.randrange(80, 400, 10) * 100}ft h{rng.randrange(5, 361, 5):03d} {r}"
            elif st == "tma": ctxl = f"{cs} {name} ARR APP descent {rng.randrange(3, 15) * 1000}ft h{rng.randrange(5, 361, 5):03d} {r}"
            elif st == "dep": ctxl = f"{cs} {name} DEP TWR hold_short h{rng.randrange(5, 361, 5):03d} {r}"
            elif st == "arr": ctxl = f"{cs} {name} ARR TWR landing {rng.randrange(5, 20) * 100}ft h{rng.randrange(5, 361, 5):03d} {r}"
            else: ctxl = f"{cs} {name} ARR TWR rollout h{rng.randrange(5, 361, 5):03d} {r}"
            body = lines[1:]; body.insert(rng.randrange(len(body) + 1), ctxl)
            ctx = lines[0] + "\n" + "\n".join(body)
            s = wrap(rng, said, said_name, st)
            if rng.random() < 0.25: s = slip(rng, s)
            line = f"{cs} {line}"
        else:
            # a round-5 style call to one of the game's own aircraft, with this round's radio wrapping round it
            w = pick(rng, lines[1:]).split(); i = next((k for k, x in enumerate(w) if x in ("ARR", "DEP")), None)
            if i is None: continue
            if rng.random() < a.hard and w[i + 2:i + 3] and w[i + 2] in ("taxi", "hold_short", "parked", "pushback", "startup", "rollout", "landing", "approach", "takeoff"):
                o = [l.split() for l in lines[1:] if l.split()[0] != w[0]]; ow = pick(rng, o) if o else None
                oj = next((k for k, x in enumerate(ow) if x in ("ARR", "DEP")), None) if ow else None
                hc = hard_ground(rng, rwys, ow[0] if oj else None, spoken(" ".join(ow[1:oj]), rng) if oj else None)
                if not hc: continue
                said, line = hc
                s = wrap(rng, said, spoken(" ".join(w[1:i]), rng), "dep"); line = f"{w[0]} {line}"; ctx = rec["ctx"]
                s = re.sub(r"\s+", " ", s.replace("'", "")).strip()
                if tuple(s.split()[-5:]) in tails: dropped += 1; continue
                k = line.split(" ", 1)[1]
                rows.append({"key": f"w{len(rows)}", "ctx": ctx, "said": s, "heard": s, "line": line, "kind": re.split(r"[ ,(]", k)[0].lower(), "src": "plain6h", "icao": rec["icao"], "gate": True})
                continue
            cs, nm, phase = w[0], " ".join(w[1:i]), w[i + 2] if len(w) > i + 2 else ""; arr = w[i] == "ARR"
            alt = next((int(x[:-2]) for x in w if x.endswith("ft")), None); air = alt is not None and alt > 1500
            c = air_cmd(rng, alt, arr, rwys, phase, [], []) if air else gnd_cmd(rng, not arr, rwys, phase, []) if phase in ("taxi", "hold_short", "rollout", "lineup") else None
            if not c or not isinstance(c[0], str) or c[1] is None: continue
            said, line = c; ctx = rec["ctx"]
            s = wrap(rng, pick(rng, OPEN) + said + pick(rng, TAIL), spoken(nm, rng), "tma"); line = f"{cs} {line}"
        s = re.sub(r"\s+", " ", s.replace("'", "")).strip()
        if tuple(s.split()[-5:]) in tails: dropped += 1; continue
        k = line.split(" ", 1)[1]
        rows.append({"key": f"w{len(rows)}", "ctx": ctx, "said": s, "heard": s, "line": line, "kind": re.split(r"[ ,(]", k)[0].lower(), "src": "plain6", "icao": rec["icao"], "gate": True})
    (out / "unchecked.jsonl").write_text("\n".join(json.dumps(r) for r in rows) + "\n")
    print(len(rows), collections.Counter(r["kind"] for r in rows).most_common(12), "dropped as exam tails:", dropped)
    for r in rng.sample(rows, 20): print(" ", r["said"], " => ", r["line"])

if __name__ == "__main__": main()
