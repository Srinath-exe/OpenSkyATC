"""Training data, round 5: every command kind, many more ways of saying it, and the rare ones (go around, continue, line up,
give way, exits, wind) no longer rare. Situations from the exporter (ctx), values drawn fresh; labels are parsed by the game and
the text is put through the game's own clean-up before it is kept (ml/data/check5.cjs). The frames noted as misses in the round-4
exams are NOT used here, and a line whose last five words end an exam line is dropped.

    python3 ml/data/plain5.py ml/data/out3/{KBOS,OMDB,RJTT,VHHH}.jsonl --out ml/data/out9/ds
"""
import argparse, collections, json, random, re, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from plain import ONES, digits, level_words, pick  # noqa: E402
from plain3 import TWY, skywest, tw, rw  # noqa: E402

def alt_of(phrases): return phrases
# ---- wording building blocks: opener + verb + value + tail, so frames multiply instead of repeating
OPEN = ["", "", "", "", "okay ", "alright ", "and ", "now ", "so ", "uh ", "er ", "um ", "yeah ", "hi ", "hello ", "right then ", "good morning ", "good evening ", "actually ", "for you ", "if you could ", "ill have you ", "lets ", "id like you to ", "i want you to ", "go ahead and ", "you can ", "please ", "just ", "when able ", "i need you to ", "could you please ", "why dont you "]
VERBAL = OPEN[21:]       # openers that need a bare verb after them
TAIL = ["", "", "", "", "", " please", " thanks", " for now", " now", " thank you", " when youre ready", " if you can", " mate", " sir", " for traffic", " for spacing", " and stay with me", " cheers"]
UP = ["climb", "climb up", "go up", "keep climbing", "start climbing", "carry on climbing", "continue climbing", "get yourself up", "head up", "take her up", "ease up", "start up", "bring it up", "step up", "climb away", "go on up", "push on up", "fly up"]
DN = ["descend", "go down", "come down", "keep descending", "start descending", "carry on descending", "continue descending", "get yourself down", "take her down", "ease down", "start down", "bring it down", "step down", "go on down", "come lower", "drop", "let it down", "slide down", "begin your descent", "lose altitude"]
TO = [" to ", " to ", " and maintain ", " ", " to and maintain ", " and level at ", " and stop at ", " and stay at ", " and hold "]
NOUN_ALT = ["your altitude is now {v}", "new altitude {v}", "your new level is {v}", "cleared to {v}", "cleared level {v}", "{v} is approved", "you are cleared {v}", "new assigned altitude {v}", "i have {v} for you", "{v} is yours", "altitude will be {v}", "next level {v}", "make {v} your altitude", "you want to be at {v}", "maintain {v}", "go to {v}", "fly at {v}", "{v} available now take it"]
HV = ["fly heading {v}", "turn heading {v}", "heading {v}", "take heading {v}", "put it on heading {v}", "set heading {v}", "your heading is {v}", "new heading {v}", "heading should be {v}", "turn to {v} degrees", "fly {v} degrees", "aim for heading {v}", "pick up heading {v}", "get on a heading of {v}", "go on heading {v}", "stay on heading {v} when you get there", "start a turn heading {v}", "track heading {v}", "have a heading of {v}", "make it a heading of {v}", "vector for you heading {v}", "point yourself heading {v}", "line up on heading {v}", "roll out heading {v}", "heading of {v} will do", "adjust heading {v}", "change your heading to {v}", "head over to {v}", "bend it to heading {v}", "fly vector {v}", "let's try heading {v}"]
HD = ["turn {d} heading {v}", "turn {d} to {v}", "{d} turn to {v}", "{d} turn heading {v}", "{d} heading {v}", "{d} to {v}", "make a {d} turn to heading {v}", "bank {d} heading {v}", "go {d} to {v}", "swing it {d} to heading {v}", "hang a {d} to {v}", "start a {d} turn heading {v}", "come {d} heading {v}", "come {d} to {v}", "turn {d} {v}", "{d} hand turn onto {v}", "pull it {d} heading {v}", "break {d} heading {v}", "{d} all the way round to {v}", "keep turning {d} to {v}", "steer {d} heading {v}", "by the {d} heading {v}", "take a {d} heading {v}", "veer {d} heading {v}", "easy {d} turn heading {v}"]
SL = ["reduce speed to {v}", "reduce to {v} knots", "slow to {v}", "slow down to {v}", "slow it up to {v} knots", "speed {v}", "speed back to {v}", "bring the speed down to {v}", "wind it back to {v} knots", "i need you slower at {v} knots", "drop your speed to {v}", "take the speed back to {v}", "knock it back to {v} knots", "ease the speed to {v}", "cut back to {v} knots", "lose some speed make it {v} knots", "minimum speed {v}", "speed not above {v}", "back off to {v} knots", "put the brakes on {v} knots", "throttle back to {v} knots", "get your speed down to {v}", "fly slower {v} knots", "your speed {v}", "maintain {v} knots", "fly {v} knots", "keep {v} knots", "hold your speed at {v}", "assigned speed {v}", "{v} knots is your speed", "{v} knots", "speed will be {v}", "slow as {v} knots"]
FA = ["increase speed to {v}", "increase to {v} knots", "speed up to {v}", "pick it up to {v} knots", "go faster {v} knots", "bring the speed up to {v}", "best speed {v}", "fast as {v} knots", "push it up to {v} knots", "accelerate to {v}", "step on it {v} knots", "give me more speed {v} knots", "speed {v}", "fly {v} knots", "get the speed up to {v}", "open it up to {v} knots", "maintain {v} knots", "raise your speed to {v}", "wind it up to {v} knots"]
GA = ["go around", "go around", "go around i say again go around", "go around go around", "go around please", "execute a go around", "go around immediately", "go around traffic on the runway", "sorry go around", "apologies go around", "youll have to go around", "you need to go around", "i need you to go around", "send it around go around", "abandon the approach go around", "discontinue and go around", "break off and go around", "going to need a go around", "go around now", "pull up and go around", "okay go around", "ive got to send you around go around", "go around there is a vehicle on the runway", "do not land go around", "no landing clearance go around", "not going to work go around", "power up go around", "execute missed approach", "fly the missed approach", "go missed", "take it around", "missed approach please", "go missed approach now", "it isnt clear go around", "go around sorry about that", "afraid you have to go around", "runway is blocked go around", "too close go around"]
CONT = ["continue", "keep going", "keep coming", "youre fine keep going", "continue as you are", "just continue", "okay continue", "proceed as you are", "continue please", "you can continue", "go on", "keep it coming", "all good continue", "nothing further continue"]
ROGER = ["roger", "copy", "copied", "got that", "understood", "thanks for that", "all copied", "thank you copied", "okay", "roger thanks", "noted", "i copy", "alright got it", "no problem roger", "that is copied", "loud and clear roger", "read that", "fair enough roger", "okay thank you", "great thanks", "very good", "perfect thanks", "received", "that is understood", "okay roger that"]
STBY = ["standby", "stand by", "stand by one", "wait", "wait please", "hold on", "hang on a second", "give me a minute", "give me a second", "be with you shortly", "one second", "one moment", "standby please", "ill get back to you", "with you in a second", "standby im busy", "let me check standby", "just a second", "wait a moment", "hang tight", "hold on a moment", "moment please", "bear with me", "two seconds", "call you back", "i will call you back shortly", "patience please standby"]
UNABLE = ["unable due traffic", "unable traffic", "unable due to traffic", "unable at this time traffic", "no can do traffic", "negative traffic", "cant approve that traffic", "cannot do that right now traffic", "not able to because of traffic", "sorry unable there is traffic", "unable for now because of traffic", "i cant give you that due traffic", "request denied due to traffic", "unable we have traffic", "not at the moment traffic", "thats not available due traffic", "no traffic in the way"]
HOLDP = ["hold position", "hold your position", "stay where you are", "stay put", "stop there", "dont move", "remain in position", "hold there", "hold right there", "stop where you are", "just hold position", "freeze", "stop taxi", "stop taxiing", "hold it there", "keep it there", "do not move", "park it there", "stand still", "wait there", "hold it right there", "stop please", "brakes on hold position", "wait where you are"]
CTO = ["cleared for takeoff runway {r}", "runway {r} cleared for takeoff", "{r} cleared for takeoff", "cleared takeoff runway {r}", "you are cleared for takeoff runway {r}", "runway {r} clear for takeoff", "cleared to take off runway {r}", "takeoff clearance runway {r}", "runway {r} wind calm cleared for takeoff", "okay runway {r} cleared for takeoff", "you can go runway {r} cleared for takeoff", "cleared for takeoff on {r}", "runway {r} cleared for immediate takeoff", "cleared for takeoff runway {r} good flight", "runway {r} cleared for takeoff no delay", "wind two one zero at eight runway {r} cleared for takeoff", "surface wind calm runway {r} cleared takeoff", "off you go runway {r} cleared for takeoff", "good to go runway {r} cleared for takeoff", "departure runway {r} cleared for takeoff"]
CTL = ["cleared to land runway {r}", "runway {r} cleared to land", "{r} cleared to land", "you are cleared to land {r}", "runway {r} clear to land", "cleared to land on {r}", "wind calm runway {r} cleared to land", "land runway {r} cleared", "youre clear to land runway {r}", "okay cleared to land runway {r}", "landing clearance runway {r}", "cleared land runway {r}", "you have the runway {r} cleared to land", "runway is yours {r} cleared to land", "wind two seven zero at ten cleared to land runway {r}", "number one cleared to land runway {r}", "traffic is clear runway {r} cleared to land", "happy to clear you to land runway {r}", "runway {r} is clear cleared to land", "you may land runway {r}"]
CANCELT = ["cancel takeoff", "cancel takeoff clearance", "stop cancel takeoff", "abort takeoff", "abort the takeoff", "reject takeoff", "takeoff clearance cancelled", "stop stop cancel takeoff", "cancel your takeoff clearance", "hold position cancel takeoff", "do not take off cancel takeoff", "reject reject", "cancel that takeoff clearance"]
WIND = ["wind two two zero at one one", "surface wind two seven zero degrees eight knots", "wind check", "wind is three one zero at one five", "current wind one eight zero at six", "wind check three zero zero at ten", "the wind is two nine zero at one two gusting two zero"]
LUAW = ["line up and wait runway {r}", "runway {r} line up and wait", "line up runway {r}", "line up and wait {r}", "enter and line up runway {r}", "you can line up and wait runway {r}", "into position and wait runway {r}", "position and hold runway {r}", "line up on runway {r} and wait", "roll on and line up runway {r}", "take the runway {r} line up and wait", "enter runway {r} line up and wait"]
ILSW = ["cleared ils runway {r}", "cleared ils runway {r} report established", "cleared for the ils runway {r}", "cleared ils approach runway {r}", "cleared the ils {r} call me established", "you are cleared for the ils runway {r} report established", "cleared approach ils {r}", "fly the ils runway {r} report established", "cleared for ils approach runway {r} advise established", "join the ils runway {r} report when established", "intercept the localizer cleared ils runway {r}", "clear ils {r} report established on the localizer", "runway {r} ils cleared", "go for the ils runway {r} youre cleared", "you can have the ils {r} cleared approach", "the ils runway {r} is yours cleared approach"]
EXP = ["expect ils runway {r}", "expect the ils {r}", "plan ils runway {r}", "you can expect ils runway {r}", "expect runway {r} ils", "expect an ils approach to runway {r}", "expect vectors ils runway {r}", "itll be ils runway {r}", "this will be the ils runway {r}", "set up for the ils runway {r}", "your approach will be ils runway {r}", "youre getting the ils {r}", "plan for the ils to {r}", "brief the ils {r}", "anticipate the ils runway {r}", "looking at an ils to runway {r}", "youll have ils {r} today", "figure on the ils runway {r}"]
RC = ["radar contact expect runway {r}", "radar contact expect ils runway {r}", "identified expect runway {r}", "i have you on radar expect runway {r}", "radar contact plan runway {r}", "youre identified expect ils {r}", "radar contact good day expect ils approach runway {r}", "radar contact landing runway {r}", "got you on radar expect the ils {r}", "in radar contact expect runway {r}", "identified expect vectors ils runway {r}", "see you on the scope expect runway {r}"]
XR = ["cross runway {r}", "cross {r}", "cleared to cross runway {r}", "you can cross runway {r}", "cross runway {r} report vacated", "cross runway {r} report clear", "continue across runway {r}", "expedite across runway {r}", "cross active runway {r}", "clear to cross runway {r}", "okay to cross runway {r}", "go over runway {r}", "no traffic cross runway {r}", "keep rolling cross runway {r}", "cross runway {r} and let me know when clear", "go ahead over runway {r}", "crossing approved runway {r}", "cross runway {r} on reaching", "cross runway {r} please and call clear", "make the crossing runway {r}", "{r} is clear cross it", "proceed across runway {r}"]
HSR = ["hold short runway {r}", "hold short of runway {r}", "hold short {r}", "stop short of runway {r}", "holding short of runway {r} please", "do not enter runway {r} hold short", "do not cross runway {r} hold short", "stay short of runway {r}", "wait short of runway {r}", "hold before runway {r}", "keep clear of runway {r} hold short", "hold at runway {r}", "dont cross runway {r} hold short of it", "stop before runway {r}", "negative crossing hold short of runway {r}", "remain short of runway {r}", "i need you to hold short of runway {r}", "not yet hold short of runway {r}"]
CO = {"tower": ["contact tower", "tower now", "over to tower", "call tower", "switch to tower", "go to tower", "talk to the tower", "tower is waiting for you", "change to tower", "contact tower good day", "monitor tower", "bye bye contact tower", "tower will have landing clearance for you contact them", "tower frequency now see you", "hand you to the tower"],
      "ground": ["contact ground", "ground now", "over to ground", "call ground", "switch to ground", "go to ground", "talk to ground", "change to ground", "contact ground good day", "ground has you next", "give ground a call", "ground will take you from here"],
      "departure": ["contact departure", "over to departure", "departure now", "call departure", "switch to departure", "talk to departure", "go to departure", "contact departure safe flight", "departure next for you"],
      "external": ["contact center", "contact control", "over to center", "call center now", "switch to control", "next frequency good day", "continue with center", "go to center"]}
GW = ["give way to the {n}", "give way to {n}", "let {n} go first", "let {n} pass", "give way to {n} on your left", "give way to {n} coming from the right", "after {n} continue", "wait for {n} to go by", "yield to {n}", "youre following {n} let them past", "hold back for {n}", "{n} goes first", "let the {n} by first", "stay behind for {n}"]
VIA = ["via {a}", "on {a}", "along {a}", "using {a}", "down {a}", "up {a}", "through {a}", "by way of {a}"]
TX = ["taxi", "continue", "proceed", "roll", "keep going", "go", "carry on", "move along", "follow", "take it", "run along", "start taxiing", "taxi out"]
STOPAT = ["hold short of {h}", "stop short of {h}", "stop before {h}", "hold before {h}", "stop at {h}", "hold at {h}", "wait at {h}", "wait before {h}", "dont go beyond {h}", "dont cross {h}", "no further than {h}", "hold at the {h} intersection", "pause at {h}", "and that is it until {h}", "to {h} and stop", "until you reach {h}", "till {h}", "only as far as {h}", "give way at {h}", "leave {h} clear", "keep clear of {h}", "stay this side of {h}", "expect to stop at {h}", "short of {h}"]
REPT = ["", "", "", "", " and call me", " then call", " and report", " tell me when there", " ill call you", " and wait for my call", " and stay there", " until i call", " then speak to me", " until advised", " for crossing traffic"]
ONLYTO = ["taxi up to {h} and hold short", "pull forward to {h} and hold", "move up and hold short of {h}", "roll forward and stop at {h}", "proceed up to {h} and wait", "taxi as far as {h}", "go up to {h} but do not cross it", "creep up to {h}", "taxi forward hold short of {h}", "taxi to hold short {h}", "continue taxi hold short {h}", "come up to {h} and stop", "keep rolling until {h}", "advance to {h} and hold short", "taxi and hold short of {h}", "go forward and stop before {h}", "next stop is {h} taxi there", "you can move up to {h}", "inch up to {h}", "come forward until {h} and stop"]
XTHEN = ["cross {r} and hold short of {h}", "cross {r} then hold short of {h}", "cross runway {r} hold short {h}", "over runway {r} and stop before {h}", "cross {r} and wait at {h}", "you may cross {r} hold short of {h} after", "cleared across runway {r} then hold at {h}", "after crossing {r} hold short of {h}", "cross runway {r} and no further than {h}", "cross {r} and then stop at {h}", "go over {r} and hold at {h}", "cross runway {r} on the other side hold short of {h}", "proceed across {r} stop short of {h}", "cross {r} with a stop at {h}", "when across {r} hold short {h}", "pass over runway {r} then wait short of {h}", "cross runway {r} and expect to hold short of {h}", "make it over {r} and hold before {h}", "through runway {r} then hold short {h}", "clear to cross {r} but stop at {h} please"]
VIATHEN = ["{go} {via} {stop}", "{go} {via} and {stop}", "{go} {via} then {stop}", "{via} {stop}", "{go} {via} but {stop}", "{stop} {via}"]
ASK = {
 "ride": ["how is the ride", "hows the air up there", "hows it riding", "any turbulence", "is the ride okay", "are you getting turbulence", "ride report please", "give me a ride report", "smooth or bumpy", "bumpy up there", "what is the ride like", "let me know the ride", "can you tell me about turbulence", "how smooth is it", "do you have any chop", "say the ride conditions", "feeling any bumps", "comfortable ride so far", "what are the conditions at your altitude", "any rough air there", "hows the flight is it smooth", "any light chop or worse", "pilot report on turbulence please"],
 "fuel": ["fuel remaining", "say fuel remaining in minutes", "what is your fuel state", "how much fuel remaining", "say endurance", "how is the fuel", "what fuel do you have left", "fuel state please", "can you tell me your fuel", "how many minutes of fuel", "are you okay for fuel how much is there", "what is in the tanks", "how long will your fuel last", "report your fuel", "let me know your fuel remaining", "how much longer can you fly on fuel", "check your fuel and report", "remaining fuel please", "say your remaining fuel", "what does your fuel look like"],
 "pob": ["say people on board", "number of people on board", "how many people have you got on board", "souls on board please", "total on board", "passengers and crew how many", "how many aboard", "say number on board", "how many people are with you", "confirm souls on board", "what is your total people on board", "persons on board please", "how many souls are on that plane", "people on board count please", "report souls on board"],
 "position": ["report position", "say your position", "position please", "where exactly are you", "whats your location", "tell me your position", "which taxiway are you on right now", "where have you got to", "report your present position", "say where you are", "where am i looking for you", "i lost you where are you", "can you say your position", "your location please", "confirm your position"],
 "altitude": ["report altitude", "say altitude", "what is your altitude", "confirm your altitude", "what altitude are you passing", "altitude please", "how high are you right now", "whats your height", "check altitude what do you show", "say passing level", "confirm level", "tell me your altitude", "what level are you at now", "passing altitude please"],
 "airspeed": ["report airspeed", "say speed", "what is your speed", "confirm your airspeed", "indicated airspeed please", "how fast are you now", "what speed do you have", "speed check please", "say indicated speed", "your airspeed please", "tell me your speed"],
 "heading": ["report heading", "say heading", "what is your heading", "confirm your heading", "present heading please", "say present heading", "what heading do you have", "your heading please", "which way are you heading", "what heading are you on at the moment", "tell me your heading", "can you give me your heading", "check your heading and tell me"],
 "ready": ["report ready", "report ready for departure", "are you ready", "ready to go", "advise ready", "call ready", "let me know when ready", "call me when ready for departure", "tell me when you are ready", "say when ready", "you ready for takeoff", "are you good to go yet", "report when ready", "will you be ready on reaching", "advise when ready for departure", "are you all set"],
 "established": ["report established", "report established on the localizer", "are you established on the ils", "call established", "let me know when established", "advise established", "have you captured the localizer", "are you on the localizer", "say when you are established", "confirm established", "tell me when you are on the ils", "localizer captured", "do you have the localizer"],
 "vacated": ["report vacated", "report runway vacated", "report clear of the runway", "call clear of the runway", "advise when vacated", "let me know when you are clear of the runway", "are you out of the runway", "confirm you have vacated", "say when clear of the runway", "is the runway clear behind you", "runway vacated yet", "tell me when you have left the runway", "confirm clear of the runway"],
 "reason": ["say reason for the go around", "what is the reason", "report reason", "why was that", "reason please", "what was the problem", "can you say the reason", "what caused the go around", "what happened there", "why did you abort"],
 "intentions": ["say intentions", "report intentions", "what are you planning", "what would you like", "say your intentions", "advise intentions", "what do you intend to do", "let me know your intentions", "what is your plan", "how would you like to proceed", "what do you need from me", "tell me your plan", "what would you prefer to do"],
}
NEG = ["sorry about that", "sorry for the delay", "thanks for your help", "that was {n} i was talking to", "i was talking to someone else", "ignore my last it was for another aircraft", "that was not for you", "i will have {v} for you later", "expect lower in about ten miles", "higher shortly", "expect further climb in two minutes", "ill get you down to {v} in a bit", "later on youll turn to heading {h}", "you will be crossing {r} at some point", "did you hear {n}", "the one ahead is going to {v}", "the aircraft in front is at {s} knots", "other traffic is cleared to land {r}", "{n} is on the ils {r}", "traffic is a boeing descending to {v}", "i told {n} to turn heading {h}", "earlier you had {v} right", "you did well with that turn", "last time i gave you heading {h}",
       "were you given {v} by the last controller", "i think someone said runway {r}", "what did you say", "say again please i missed it", "you were unreadable", "two people talked at once", "did you call", "who was that calling", "was that for me", "i dont know yet", "im thinking about {r} for you", "maybe {v} in a while", "perhaps a left turn later", "would heading {h} help", "would {s} knots be a problem", "might need you at {s} knots later", "not {v} yet", "not cleared to land yet", "forget the heading i gave you", "never mind about {v}", "cancel that i meant another aircraft", "if it gets busy ill give you heading {h}", "we are changing runways soon maybe {r}", "coffee please", "can someone get the phone", "hey can you take this strip", "i need a break after this", "nice landing", "have a good one", "happy new year", "what a lovely day", "say hello to the crew", "how long is the flight today", "where are you off to today", "did you enjoy the holiday", "looks like rain later", "i wonder if {r} is better",
       "you dont need {v}", "dont worry about speed {s}", "i havent cleared you for the ils {r}", "you havent been cleared to cross {r}", "nobody cleared you to {v}", "why are you at {v}", "why did you turn heading {h}", "why are you crossing {r}", "that isnt what i said", "that readback was wrong", "dont go to {v}", "stop asking for {v}", "the plan was heading {h} but hold on", "were going to use {r} after you", "let me see if {v} is available", "i was about to give you {v}", "i nearly gave you heading {h}", "there is nothing on {t}", "{t} is closed today", "{r} is closed", "{r} is out of service", "bird activity near {r}", "expect delays on {t}"]
CUT = ["climb and maintain", "climb", "descend to", "descend", "go down to", "come up to", "maintain", "turn left heading", "turn right heading", "fly heading", "turn left", "heading", "left turn to", "speed", "reduce speed to", "increase speed to", "slow down to", "cleared for takeoff on", "cross runway", "cross", "hold short of runway", "hold short", "taxi via", "continue via", "taxi to runway", "proceed to", "proceed direct", "direct to", "expect runway", "expect the", "contact", "switch to", "line up and wait runway", "line up and", "pushback approved expect runway", "start up approved expect", "give way to", "let the", "taxi via {t} then", "taxi via {t} and", "cross {r} then", "cross {r} and", "turn left and", "climb to {v} and then", "behind the", "follow the", "go to", "exit", "vacate at", "hold at", "your heading is", "and then", "can you", "i want you to", "okay so", "what i need is"]

def spoken(name, rng):
    if rng.random() < 0.3: return " ".join(digits(x) if x.isdigit() else x for x in name.split())
    return " ".join(" ".join(ONES[int(c)] if c.isdigit() else c for c in x) if x[:1].isdigit() else x for x in name.split())

def rwy(r, rng): return rw(r, rng).replace("runway ", "").replace("the ", "")

def air_cmd(rng, alt, arr, rwys, phase, names, fixes):
    k = rng.choices(["alt", "hdg", "hdgd", "spd", "ils", "exp", "rc", "ga", "ctl", "cont", "exped", "contact", "direct", "ask", "std"], [16, 9, 12, 12, 6, 5, 4, 8, 5, 3, 3, 6, 4, 14, 8])[0]
    if k == "alt":
        ft = rng.choice([x for x in list(range(2000, 15001, 1000)) + [2500, 3500, 4500] if abs(x - alt) >= 500] or [5000]); v = level_words(ft, rng)
        if rng.random() < 0.35: return pick(rng, NOUN_ALT).format(v=v), f"Altitude {ft}"
        s = pick(rng, UP if ft > alt else DN) + pick(rng, TO) + v
        if rng.random() < 0.1: return s + pick(rng, [" expedite", " and expedite", " quickly expedite"]), f"Altitude {ft}, expedite"
        return s, f"Altitude {ft}"
    if k in ("hdg", "hdgd"):
        h = rng.randrange(5, 361, 5) if rng.random() < .8 else rng.randrange(1, 361); v = digits(h, 3)
        if k == "hdg": return pick(rng, HV).format(v=v), f"Fly heading {h:03d}"
        d = pick(rng, ["left", "right"]); return pick(rng, HD).format(d=d, v=v), f"Turn {d} heading {h:03d}"
    if k == "spd":
        v = rng.randrange(150, 291, 10); w = digits(v); return pick(rng, SL if rng.random() < .7 else FA).format(v=w), f"Speed {v}"
    if k == "ask":
        it = pick(rng, [x for x in ASK if x not in ("ready", "vacated")]); return pick(rng, ASK[it]), f"Report {it}"
    if k == "ga": return pick(rng, GA), "Go around"
    if k == "exped":
        up = not arr; return pick(rng, ["expedite {x}", "expedite your {x}", "hurry the {x}", "faster {x} please", "expedite the {x} please", "increase your rate of {x}", "more rate on the {x}", "give me a better rate of {x}", "best rate of {x}", "good rate of {x} please"]).format(x="climb" if up else "descent"), f"Expedite {'climb' if up else 'descent'}"
    if k == "cont": return pick(rng, CONT + ["continue approach"]), None
    if k == "std": return pick(rng, [("r", ROGER), ("s", STBY), ("u", UNABLE)]), None
    if k == "contact":
        w = pick(rng, ["tower", "tower", "external"] if arr else ["departure", "external", "external"]); return pick(rng, CO[w]), f"Contact {w}"
    if k == "direct" and fixes:
        f = pick(rng, fixes); w = f.lower() if rng.random() < .6 else f.lower(); return pick(rng, ["proceed direct {f}", "direct {f}", "go direct {f}", "you can go direct to {f}", "cleared direct {f}", "fly direct to {f}", "when able direct {f}", "head straight to {f}", "make it direct {f}", "present position direct {f}", "route direct {f}", "own navigation direct {f}", "straight to {f} please", "take {f} direct", "shortcut direct {f}"]).format(f=w), f"Direct {f}"
    if not rwys: return None
    r = pick(rng, rwys); w = rwy(r, rng)
    if not arr: return None
    if k == "ils": return pick(rng, ILSW).format(r=w), f"Cleared ILS {r}, report established"
    if k == "exp": return pick(rng, EXP).format(r=w), f"Expect ILS {r}"
    if k == "rc": return pick(rng, RC).format(r=w), f"Radar contact, expect {r}"
    if k == "ctl": return pick(rng, CTL).format(r=w), f"Cleared to land {r}"
    return None

def gnd_cmd(rng, dep, rwys, phase, names):
    k = rng.choices(["viathen", "only", "xthen", "x", "hsr", "hst", "holdp", "gw", "cto", "luaw", "cancel", "contact", "ask", "std", "cont", "via2"], [12, 10, 13, 8, 8, 4, 6, 5, 6, 5, 3, 4, 7, 6, 2, 6])[0]
    a, b, h = rng.sample(TWY, 3)
    if k == "viathen":
        return pick(rng, VIATHEN).format(go=pick(rng, TX), via=pick(rng, VIA).format(a=tw(a)), stop=pick(rng, STOPAT).format(h=tw(h))) + pick(rng, REPT), f"Taxi via {a}, hold short twy {h}"
    if k == "via2":
        j = pick(rng, [" ", " and ", " then ", " onto "]); return f"{pick(rng, TX)} {pick(rng, VIA).format(a=tw(a))}{j}{tw(b)} {pick(rng, STOPAT).format(h=tw(h))}" + pick(rng, REPT), f"Taxi via {a}, {b}, hold short twy {h}"
    if k == "only": return pick(rng, ONLYTO).format(h=tw(h)) + pick(rng, REPT), f"Taxi hold short twy {h}"
    if k == "hst": return pick(rng, ["hold short of taxiway {h}", "hold short of {h}", "hold short {h}", "stay short of {h}", "remain short of taxiway {h}"]).format(h=tw(h)), f"Hold short twy {h}"
    if k == "holdp":
        if rng.random() < .3: return pick(rng, HOLDP) + pick(rng, [" traffic", " for traffic", " due traffic"]), "Hold position (traffic)"
        return pick(rng, HOLDP), "Hold position"
    if k == "gw" and names: cs, n = pick(rng, names); return pick(rng, GW).format(n=n), f"Give way to {cs}"
    if k == "ask": it = pick(rng, ["ready", "vacated", "position", "intentions", "fuel", "pob"]); return pick(rng, ASK[it]), f"Report {it}"
    if k == "std": return pick(rng, [("r", ROGER), ("s", STBY), ("u", UNABLE)]), None
    if k == "cont": return pick(rng, CONT), None
    if k == "contact": w = pick(rng, ["tower", "ground"]); return pick(rng, CO[w]), f"Contact {w}"
    if k == "cancel": return pick(rng, CANCELT), "Cancel takeoff"
    if not rwys: return None
    r = pick(rng, rwys); w = rwy(r, rng)
    if k == "xthen": return pick(rng, XTHEN).format(r=w, h=tw(h)) + pick(rng, REPT), f"Taxi cross {r}, hold short twy {h}"
    if k == "x": return pick(rng, XR).format(r=w), f"Cross {r}"
    if k == "hsr": return pick(rng, HSR).format(r=w), f"Hold short {r}"
    if not dep: return None
    if k == "cto": return pick(rng, CTO).format(r=w), f"Cleared for takeoff {r}"
    if k == "luaw": return pick(rng, LUAW).format(r=w), f"Line up and wait {r}"
    return None

FIX5 = ["correction", "correction", "sorry", "i mean", "no", "make that", "rather", "actually", "my bad", "wait", "oops", "i meant"]
def corrected(rng, said, line):
    """The same command said with one wrong value first: 'heading three one zero correction three four zero'."""
    m = re.match(r"^Speed (\d+)$|^Fly heading (\d+)$|^Altitude (\d+)$", line)
    if not m: return None
    f = pick(rng, FIX5)
    if m.group(1): w = rng.choice([x for x in range(150, 291, 10) if str(x) != m.group(1)]); return f"speed {digits(w)} {f} {digits(int(m.group(1)))}"
    if m.group(2): w = rng.randrange(5, 361, 5); return f"heading {digits(w, 3)} {f} heading {digits(int(m.group(2)), 3)}"
    return None

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("inputs", nargs="+"); ap.add_argument("--out", default="ml/data/out9/ds"); ap.add_argument("--seed", type=int, default=55); ap.add_argument("--n", type=int, default=44000)
    a = ap.parse_args(); rng = random.Random(a.seed); out = Path(a.out); out.mkdir(parents=True, exist_ok=True)
    tails = {tuple(re.sub("'", "", r["heard"]).split()[-5:]) for p in ("steps", "skywest", "indep", "stress", "held", "talk") for r in json.loads(Path(f"ml/s1/freeword/{p}.json").read_text()) if len(r["heard"].split()) >= 8}
    recs = [skywest(json.loads(l)) for p in a.inputs for l in open(p)]; fx = collections.defaultdict(set)
    for r in recs:
        m = re.search(r" Direct ([A-Z]{3,6})$", r["line"])
        if m: fx[r["icao"]].add(m.group(1))
    rows = []; dropped = 0; WHAT = {"r": "Roger", "s": "Standby", "u": "Unable (traffic)"}
    while len(rows) < a.n:
        rec = pick(rng, recs); lines = rec["ctx"].splitlines()
        if len(lines) < 2: continue
        rwys = [r for r in lines[0].split()[1:] if r[:1].isdigit()]; w = pick(rng, lines[1:]).split(); i = next((k for k, x in enumerate(w) if x in ("ARR", "DEP")), None)
        if i is None: continue
        cs, name, phase = w[0], " ".join(w[1:i]), w[i + 2] if len(w) > i + 2 else ""; arr = w[i] == "ARR"
        alt = next((int(x[:-2]) for x in w if x.endswith("ft")), None); air = alt is not None and alt > 1500
        names = []
        for l in lines[1:]:
            v = l.split(); j = next((k for k, x in enumerate(v) if x in ("ARR", "DEP")), None)
            if j and v[0] != cs: names.append((v[0], spoken(" ".join(v[1:j]), rng)))
        z = rng.random(); kind = None
        if z < 0.06:
            n = pick(rng, names)[1] if names else "the other one"
            said = pick(rng, NEG).format(n=n, v=level_words(rng.randrange(2000, 15001, 1000), rng), s=digits(rng.randrange(150, 251, 10)), h=digits(rng.randrange(5, 361, 5), 3), r=rw(pick(rng, rwys or ["27"]), rng), t=tw(pick(rng, TWY))); line = "SAY AGAIN"
        elif z < 0.10:
            said = pick(rng, CUT).format(v=level_words(rng.randrange(2000, 15001, 1000), rng), r=rw(pick(rng, rwys or ["27"]), rng), t=tw(pick(rng, TWY))); line = "SAY AGAIN"
        else:
            c = air_cmd(rng, alt, arr, rwys, phase, names, sorted(fx[rec["icao"]])) if air else gnd_cmd(rng, not arr, rwys, phase, names) if phase in ("taxi", "hold_short", "rollout", "lineup") else None
            if not c: continue
            said, line = c
            if isinstance(said, tuple): line = WHAT[said[0]]; said = pick(rng, said[1])
            elif line is None: line = "Continue" if said != "continue approach" else "Continue approach"
            if line != "Continue approach" and rng.random() < 0.08:
                c2 = corrected(rng, said, line); said = c2 or said
            op = pick(rng, OPEN)
            if op in VERBAL and not re.match(r"^(climb|go|come|descend|turn|fly|reduce|slow|taxi|cross|hold|stop|wait|proceed|contact|call|switch|continue|give|take|make|set|keep|drop|bring|increase|speed up|move|roll)\b", said): op = ""
            said = op + said + (pick(rng, TAIL) if line not in ("Standby", "Roger") else "")
            line = f"{cs} {line}"
        nm = spoken(name, rng); said = f"{said} {nm}" if rng.random() < 0.08 and line != "SAY AGAIN" else f"{nm} {said}" if rng.random() > 0.04 or line == "SAY AGAIN" else f"{nm} {said} {nm}"
        said = re.sub(r"\s+", " ", said.replace("'", "")).strip()
        if tuple(said.split()[-5:]) in tails: dropped += 1; continue
        s = line.split(" ", 1)[-1]
        kind = "sayAgain" if line == "SAY AGAIN" else "ask" if s.startswith("Report") else "step" if s.startswith("Taxi") else re.split(r"[ (]", s)[0].lower()
        rows.append({"key": f"v{len(rows)}", "ctx": rec["ctx"], "said": said, "heard": said, "line": line, "kind": kind, "src": "plain5", "icao": rec["icao"], "gate": True})
    (out / "unchecked.jsonl").write_text("\n".join(json.dumps(r) for r in rows))
    print(len(rows), collections.Counter(r["kind"] for r in rows), "equal to an exam tail, dropped:", dropped)
    for r in rng.sample(rows, 24): print(" ", r["said"], " => ", r["line"])

if __name__ == "__main__": main()
