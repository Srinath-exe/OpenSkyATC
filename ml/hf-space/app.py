"""OpenATC on Hugging Face: say a clearance, watch it become a command.

The two models from the game, as they are published:
  ATC-ASR 110M   (srinath-exe/openatc-asr-110m)      speech to text, sherpa-onnx, int8, CPU
  System One 2M  (srinath-exe/openatc-command-2m)    text + the aircraft on frequency -> one command line
The game wraps them in text clean-up rules, its own command parser and a fitted safety gate; this demo shows the two
models on their own, with System One's confidence in what it wrote.
"""
import math
import sys
import time

import gradio as gr
import numpy as np
import sherpa_onnx
import torch
from huggingface_hub import hf_hub_download, snapshot_download
from safetensors.torch import load_file

ASR_REPO, CMD_REPO = "srinath-exe/openatc-asr-110m", "srinath-exe/openatc-command-2m"

# ── the models ──
asr_dir = snapshot_download(ASR_REPO, allow_patterns=["*.onnx", "tokens.txt", "example.wav"])
asr = sherpa_onnx.OfflineRecognizer.from_transducer(
    encoder=f"{asr_dir}/encoder.int8.onnx", decoder=f"{asr_dir}/decoder.int8.onnx", joiner=f"{asr_dir}/joiner.int8.onnx",
    tokens=f"{asr_dir}/tokens.txt", model_type="nemo_transducer", num_threads=2,
)
cmd_dir = snapshot_download(CMD_REPO, allow_patterns=["model.py", "bpe.py", "model.safetensors", "tokenizer.json"])
sys.path.insert(0, cmd_dir)
from model import Config, GPT  # noqa: E402
from bpe import BPE  # noqa: E402

torch.set_num_threads(2)
model = GPT(Config(vocab=1349, d=192, layers=4, heads=6, max_len=512))
model.load_state_dict(load_file(f"{cmd_dir}/model.safetensors"))
model.eval()
tok = BPE.load(f"{cmd_dir}/tokenizer.json")
EOS = tok.special["<eos>"]

# ── scenes: the aircraft on frequency, written the way the game writes them for the model ──
SCENES = {
    "San Francisco · Tower": (
        "@TWR 28R 28L 01R 01L\n"
        "UAL214 united 214 DEP TWR hold_short h280 28R\n"
        "DAL40 delta 40 ARR TWR landing 800ft h284 28L\n"
        "ASA331 alaska 331 DEP DEP climb 5000ft h300 28R\n"
        "SWA221 southwest 221 DEP GND taxi h010 01R",
        ["united two one four runway two eight right cleared for takeoff", "delta forty wind two eight zero at one six runway two eight left cleared to land",
         "southwest two two one hold short of runway two eight left", "united two fourteen line up and wait runway two eight right"],
    ),
    "San Francisco · Approach": (
        "@APP 28R 28L\n"
        "ASA331 alaska 331 ARR APP approach 9000ft h250 28R\n"
        "UAE225 emirates 225 ARR APP approach 11000ft h095 28L\n"
        "JBU16 jetblue 16 ARR APP approach 7000ft h190 28R",
        ["alaska three thirty one, let's get you down to five thousand", "emirates two two five turn left heading two seven zero",
         "jetblue sixteen reduce speed one eight zero knots", "jetblue one six cleared ils runway two eight right"],
    ),
    "New York JFK · Ground": (
        "@GND 31L 13R 22R 04L\n"
        "AAL100 american 100 DEP GND parked h040 31L\n"
        "JBU446 jetblue 446 DEP GND taxi h310 31L\n"
        "BAW178 speedbird 178 ARR TWR rollout h310 22R\n"
        "DAL402 delta 402 ARR GND taxi h130 13R\n"
        "DLH455 lufthansa 455 DEP GND taxi h130 31L",
        ["american one hundred cleared to push face north expect runway three one left", "jetblue four four six taxi to runway three one left via bravo",
         "speedbird one seven eight vacate at kilo", "delta four zero two hold position", "lufthansa four fifty five continue taxi"],
    ),
    "Singapore · Tower": (
        "@TWR 02L 02C 20R 20C\n"
        "SIA322 singapore 322 DEP TWR hold_short h020 02C\n"
        "QTR309 qatari 309 ARR TWR landing 1200ft h017 02L\n"
        "ANA614 all nippon 614 DEP GND taxi h200 02C",
        ["singapore three two two runway zero two charlie cleared for takeoff", "qatari three zero nine runway zero two left cleared to land",
         "singapore three two two line up and wait runway zero two charlie", "qatari three zero nine go around", "all nippon six one four hold position"],
    ),
}


@torch.no_grad()
def command(ctx: str, said: str, max_new: int = 48):
    """The command line, and the probability System One gave each piece of it."""
    ids = tok.encode(f"<ctx>{ctx}<said> {said}<cmd>")[-500:]
    caches = model.new_cache()
    logits = model(torch.tensor([ids]), caches, start=0)[0, -1]
    pos, out, probs = len(ids), [], []
    for _ in range(max_new):
        p = torch.softmax(logits, -1)
        nxt = int(p.argmax())
        if nxt == EOS:
            break
        out.append(nxt)
        probs.append(float(p[nxt]))
        logits = model(torch.tensor([[nxt]]), caches, start=pos)[0, -1]
        pos += 1
    return tok.decode(out).strip(), probs


def decide(line: str, probs, ctx: str):
    """Send, ask to confirm or say again, from System One's confidence (the game adds its fitted safety gate)."""
    on_freq = {l.split()[0] for l in ctx.splitlines()[1:] if l.strip()}
    if not line or line.upper().startswith("SAY AGAIN"):
        return "say again", 0.0
    if line.split()[0] not in on_freq:
        return "say again", 0.0
    conf = math.exp(sum(math.log(max(p, 1e-9)) for p in probs) / max(1, len(probs)))  # geometric mean
    low = min(probs) if probs else 0
    if conf >= 0.95 and low >= 0.6:
        return "send", conf
    if conf >= 0.7:
        return "confirm", conf
    return "say again", conf


def run(audio, typed, scene, ctx):
    t0 = time.perf_counter()
    heard, asr_ms = (typed or "").strip(), None
    if audio is not None:
        sr, x = audio
        x = x.astype(np.float32)
        if x.ndim > 1:
            x = x.mean(axis=1)
        if np.abs(x).max() > 1.5:
            x /= 32768.0
        s = asr.create_stream()
        s.accept_waveform(sr, x)
        asr.decode_stream(s)
        heard = s.result.text.strip().lower()
        asr_ms = (time.perf_counter() - t0) * 1000
    if not heard:
        return card("", "", "say again", 0, None, None, "Record a call, upload a WAV, or type what you would say.")
    t1 = time.perf_counter()
    line, probs = command(ctx, heard)
    cmd_ms = (time.perf_counter() - t1) * 1000
    verdict, conf = decide(line, probs, ctx)
    return card(heard, line, verdict, conf, asr_ms, cmd_ms)


def card(heard, line, verdict, conf, asr_ms, cmd_ms, note=""):
    color = {"send": "#5cffb0", "confirm": "#f8d36b", "say again": "#ff8a7a"}[verdict]
    what = {"send": "Sent: the pilot reads it back and flies it.", "confirm": "Held: the game would ask you to confirm it first.",
            "say again": "Not sent: the pilot asks you to say again."}[verdict]
    t = []
    if asr_ms is not None:
        t.append(f"heard in {asr_ms:.0f} ms")
    if cmd_ms is not None:
        t.append(f"command in {cmd_ms:.0f} ms")
    timing = " · ".join(t) + (" · on this Space's CPU" if t else "")
    return f"""
<div class="oc">
  <div class="row"><span class="k">HEARD</span><span class="v">{heard or '—'}</span></div>
  <div class="row"><span class="k">COMMAND</span><span class="cmd">{line or 'SAY AGAIN'}</span></div>
  <div class="verdict" style="--c:{color}"><b>{verdict.upper()}</b><span>{what}</span><i>confidence {conf * 100:.0f}%</i></div>
  <div class="t">{note or timing}</div>
</div>"""


CSS = """
.gradio-container { max-width: 980px !important; }
#hero h1 { font-family: 'Playfair Display', Georgia, serif; font-weight: 400; font-size: 46px; letter-spacing: -.02em; margin: 6px 0 4px; }
#hero h1 em { color: #f5933f; }
#hero p { opacity: .75; font-size: 16px; }
.oc { border-radius: 18px; padding: 22px 24px; background: #0e0e12; border: 1px solid #26262c; color: #f3efe6; font-family: ui-monospace, 'DM Mono', monospace; }
.oc .row { display: flex; gap: 16px; align-items: baseline; padding: 8px 0; border-bottom: 1px solid #1d1d22; }
.oc .k { width: 92px; flex: none; font-size: 12px; letter-spacing: .14em; color: #f5933f; }
.oc .v { font-size: 16px; color: #d8d4cb; }
.oc .cmd { font-size: 26px; font-weight: 600; color: #fff; }
.oc .verdict { margin-top: 16px; display: flex; gap: 14px; align-items: center; flex-wrap: wrap; padding: 14px 16px; border-radius: 12px; background: color-mix(in srgb, var(--c) 12%, transparent); border: 1px solid color-mix(in srgb, var(--c) 45%, transparent); }
.oc .verdict b { color: var(--c); letter-spacing: .1em; }
.oc .verdict span { color: #e9e5dc; font-family: system-ui, sans-serif; }
.oc .verdict i { margin-left: auto; font-style: normal; color: #a9a59c; font-size: 13px; }
.oc .t { margin-top: 12px; font-size: 12px; color: #8b877f; }
"""

HERO = """<div id="hero">
<h1>Talk to the planes. <em>Watch it fly.</em></h1>
<p>The two models inside <a href="https://openatc.aeon-labs.site">OpenATC</a>, an air traffic control game you play with your voice:
<b>ATC-ASR</b> (110M, speech to text, fine-tuned on 190 hours of ATC radio) and <b>System One</b> (2M, what you said → one command line).
Both run on a CPU; in the game they run on your phone or in your browser tab.</p>
</div>"""

THEME = gr.themes.Base(primary_hue="orange", neutral_hue="stone")

with gr.Blocks(title="OpenATC") as demo:
    gr.HTML(HERO)
    with gr.Row():
        with gr.Column(scale=5):
            scene = gr.Dropdown(list(SCENES), value=list(SCENES)[0], label="Your seat")
            ctx = gr.Textbox(SCENES[list(SCENES)[0]][0], label="Aircraft on frequency (as the game gives them to System One)", lines=6)
            audio = gr.Audio(sources=["microphone", "upload"], type="numpy", label="Say a clearance (16 kHz is best)")
            typed = gr.Textbox(label="…or type what you would say", placeholder="united two one four runway two eight right cleared for takeoff")
            go = gr.Button("Transmit", variant="primary")
        with gr.Column(scale=6):
            out = gr.HTML(card("", "", "say again", 0, None, None, "Pick a seat, then say or type a clearance for one of the aircraft on frequency."))
            gr.Examples(examples=[[f"{asr_dir}/example.wav", "New York JFK · Ground", SCENES["New York JFK · Ground"][0]]], inputs=[audio, scene, ctx], label="A recorded call (Lufthansa 455)")
            gr.Examples(examples=[[name, c, line] for name, (c, lines) in SCENES.items() for line in lines], inputs=[scene, ctx, typed], label="Try saying (sets the seat too)", examples_per_page=8)
    scene.change(lambda s: SCENES[s][0], scene, ctx)
    go.click(run, [audio, typed, scene, ctx], out)
    typed.submit(run, [audio, typed, scene, ctx], out)
    gr.Markdown(
        "**In the game** these two are wrapped in text clean-up rules, the game's own command parser and a fitted safety gate "
        "(30 measured features) that decides send, confirm or say again; here the decision comes from System One's own confidence. "
        "On 211 real controller recordings the full chain turns 154 into the right command and sends none wrong.  \n"
        "[Play OpenATC](https://openatc.aeon-labs.site) · [Code on GitHub](https://github.com/Srinath-exe/OpenSkyATC) · "
        "[ATC-ASR](https://huggingface.co/srinath-exe/openatc-asr-110m) · [System One](https://huggingface.co/srinath-exe/openatc-command-2m) · "
        "[How they were trained](https://openatc.aeon-labs.site/models)"
    )

if __name__ == "__main__":
    demo.launch(css=CSS, theme=THEME)
