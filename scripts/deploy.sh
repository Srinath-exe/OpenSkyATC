#!/usr/bin/env bash
# Build and redeploy the live site: next build -> copy static + public into the standalone bundle -> restart the
# openatc systemd service (127.0.0.1:3005 behind nginx).
set -euo pipefail
cd "$(dirname "$0")/.."
# The bundler walks ml/ (the gold-set route reads ml/data/gold at run time) and panics on a relative symlink that leads
# out of the repo, which every new Python venv has (bin/python -> python3 -> /usr/bin/python3): point those straight at
# their absolute target first (same file, the venv still works)
find ml -path '*/.git' -prune -o -type l ! -lname '/*' -print 2>/dev/null | while read -r l; do
  t=$(readlink -f "$l") || continue
  case "$t" in "$PWD"/*|"") ;; *) ln -sfn "$t" "$l" && echo "deploy: symlink $l -> $t (absolute)";; esac
done
# The live server runs from .next/standalone and writes cache files into it, and `next build` empties all of .next:
# deleting the live bundle under the running server failed half-way once (ENOTEMPTY) and left the site serving a
# half-deleted bundle. So the live bundle waits OUTSIDE .next during the build (the running server keeps its renamed
# folder), and goes back in as .next/standalone-before-* afterwards, for rollback; prune-builds.sh tidies those.
aside=""
if [ -d .next/standalone ]; then aside=".standalone-before-$(date +%Y%m%d-%H%M%S)"; mv .next/standalone "$aside"; fi
park() { [ -n "$aside" ] && [ -d "$aside" ] && mv "$aside" ".next/${aside#.}" || true; }
# a failed build puts the live bundle back where the service expects it
trap 'if [ -n "$aside" ] && [ -d "$aside" ] && [ ! -d .next/standalone ]; then mkdir -p .next && mv "$aside" .next/standalone; fi' ERR
npm run build    # prebuild compiles the browser voice engine (scripts/build-voice.sh)
rm -rf .next/standalone/.next/static .next/standalone/public
cp -r .next/static .next/standalone/.next/static
cp -r public .next/standalone/public
systemctl restart openatc
park
for i in $(seq 1 40); do [ "$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3005/)" = 200 ] && { echo "live"; scripts/prune-builds.sh || true; exit 0; }; sleep 0.5; done
echo "server did not come up"; systemctl status openatc --no-pager | tail -20; exit 1
