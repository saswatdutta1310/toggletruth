#!/usr/bin/env bash
# Deterministic demo for the Toggle Wars video. Every command is in-process;
# no Docker, network or credentials are needed.
set -uo pipefail

cd "$(dirname "$0")"
if [ ! -f dist/index.js ]; then npm run build >/dev/null; fi

section() {
  printf '\n──────── %s ────────\n' "$1"
  sleep 1
}

section "1/6  The problem"
echo "A dashboard shows a confident win probability. That is not a verdict."

section "2/6  Broken experiment"
node dist/index.js check --demo --scenario broken || true
echo "(exit 1 = INVALID)"

section "3/6  Same experiment, identifier fixed"
node dist/index.js check --demo --scenario fixed
echo "(exit 0 = TRUSTWORTHY)"

section "4/6  Exposures behind the result"
node dist/index.js exposures --demo

section "5/6  Preflight before the next test"
node dist/index.js preflight --baseline 0.05 --mde 0.1 --traffic 400 --days-until 2

section "6/6  Human approval gate"
node dist/index.js propose --request "Test two pricing headlines on the pricing page"
node dist/index.js propose --request "Test two pricing headlines on the pricing page" --approve

printf '\nDemo complete. Record 2–3 minutes and cut to the first six sections.\n'
