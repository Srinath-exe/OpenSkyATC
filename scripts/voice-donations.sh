#!/usr/bin/env bash
# Donated radio calls (the opt-in "Help train the speech model"), from arrival to deletion: docs/voice-donations.md
#   scripts/voice-donations.sh stats               what is held: inbox, batches, the ledger of what was trained and deleted
#   scripts/voice-donations.sh batch r4            freeze the inbox for training run r4: 16 kHz WAVs + manifest.jsonl
#   scripts/voice-donations.sh done r4 [model]     after the run: delete batch r4, keep only counts in ledger.jsonl
#   scripts/voice-donations.sh expire              daily backstop (voice-donations-expire.timer): inbox > 90 days, batches > 60 days
# DONATE_DIR overrides the folder (default data/voice-donations of the checkout).
#   scripts/voice-donations.sh install-timer       install and start that daily timer (systemd)
set -euo pipefail
cd "$(dirname "$0")/.."; mkdir -p .tmp
if [ "${1:-}" = install-timer ]; then
  cp scripts/systemd/voice-donations-expire.service scripts/systemd/voice-donations-expire.timer /etc/systemd/system/
  systemctl daemon-reload && systemctl enable --now voice-donations-expire.timer && systemctl list-timers voice-donations-expire.timer --no-pager; exit 0
fi
[ -d node_modules ] && npx esbuild scripts/donations/cli.ts --bundle --platform=node --format=cjs --log-level=error --outfile=.tmp/donations.cjs
exec node .tmp/donations.cjs "$@"
