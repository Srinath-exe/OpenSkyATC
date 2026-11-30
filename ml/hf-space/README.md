---
title: OpenATC · talk to the planes
emoji: 🛫
colorFrom: yellow
colorTo: gray
sdk: gradio
sdk_version: 6.32.0
app_file: app.py
pinned: true
license: mit
short_description: Say a clearance; two tiny models turn it into a command
models:
- srinath-exe/openatc-asr-110m
- srinath-exe/openatc-command-2m
tags:
- air-traffic-control
- speech-recognition
- tiny-model
- on-device
---

# OpenATC · talk to the planes

Say a clearance the way a controller would, and watch the two models inside [OpenATC](https://openatc.aeon-labs.site) turn it into a command:

1. **[ATC-ASR 110M](https://huggingface.co/srinath-exe/openatc-asr-110m)** hears it: NVIDIA Parakeet TDT 110M fine-tuned on 190 hours of air traffic control speech, int8, on a CPU.
2. **[System One 2M](https://huggingface.co/srinath-exe/openatc-command-2m)** reads it: a 2-million-parameter transformer trained from scratch, given the aircraft on frequency, writes one command line such as `UAL214 Cleared for takeoff 28R`.

Then you see how sure System One was, and whether the call would be sent, held for you to confirm, or met with "say again".

In the game these run on your phone or in your browser tab, wrapped in clean-up rules, the game's own command parser and a fitted safety gate. On 211 real controller recordings that whole chain turns 154 into the right command and sends none wrong; Whisper large-v3-turbo in the same seat gets 117.

[Play OpenATC](https://openatc.aeon-labs.site) · [Code](https://github.com/Srinath-exe/OpenSkyATC) · [How the models were trained](https://openatc.aeon-labs.site/models)
