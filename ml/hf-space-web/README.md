---
title: OpenATC · talk to the planes
emoji: 🛫
colorFrom: yellow
colorTo: gray
sdk: static
app_file: index.html
pinned: true
license: mit
short_description: Give a clearance by voice; it runs in your browser
models:
- srinath-exe/openatc-asr-110m
- srinath-exe/openatc-command-2m
tags:
- air-traffic-control
- speech-recognition
- tiny-model
- on-device
- webassembly
---

# OpenATC · talk to the planes

Hold the button and give a clearance the way an air traffic controller would. The call is heard, read, checked and read back by the same small models and the same code as the [OpenATC](https://openatc.aeon-labs.site) game, **all in your browser tab**: no server, no GPU.

1. **[ATC-ASR 110M](https://huggingface.co/srinath-exe/openatc-asr-110m)** hears you: NVIDIA Parakeet TDT 110M fine-tuned on 190 hours of air traffic control speech, int8, on ONNX Runtime Web.
2. **The game's rules** read standard phraseology first.
3. **[System One 2M](https://huggingface.co/srinath-exe/openatc-command-2m)** writes one command line when the rules cannot, from the aircraft on frequency and what you said.
4. **The safety gate** (fitted for System One, 30 features) decides: send it, ask you to confirm, or "say again".
5. **The pilot** reads it back in the game's own wording, in a neural voice (Paradee-8M, Apache-2.0).

On 211 real controller recordings the game's chain turns 154 into the right command and sends none wrong; Whisper large-v3-turbo in the same seat gets 117.

[Play OpenATC](https://openatc.aeon-labs.site) · [Code](https://github.com/Srinath-exe/OpenSkyATC) · [How the models were trained](https://openatc.aeon-labs.site/models)
