# Verification record

Observed 2026-11-29 at 11:06 IST against commit `8810a9f`.

## Clean clone

The repository was cloned fresh from GitHub into a scratch directory, with no
`node_modules` or `dist`, and the README's own commands were run in order:

```bash
npm install --no-audit --no-fund
npm run check
npm run demo
cd examples/ab-test-app && npm install --no-audit --no-fund && npm test
```

Observed:

- `npm install` — added 3 packages.
- `npm run check` — typecheck and build exited 0; **53/53 tests passed**, 0 failed.
  That total includes 47 CLI tests and 6 web-console server tests.
- `npm run demo` — exit 0, all **6** section markers printed.
- Example app — **5/5 tests passed**, 0 failed.

## GitHub Actions

Three most recent runs on `main`, all with conclusion `success`:

- `8810a9f` — `test(example): verify traffic script end to end against fake app`
- `b845d59` — `feat: add one-command deterministic demo for video recording`
- `9c83a3e` — `docs: link Agent Skill and finalise four-track coverage`

## Credential scan

No token-shaped literals or private-key headers in tracked source (excluding
`node_modules`, `dist` and `.git`).

## Package contents

`npm pack --dry-run` after packaging exclusions: 29 files, 33.5 kB, and no compiled
test files in the tarball. The published surface is the CLI, its types, the web
console, DESIGN.md, README, LICENSE, DISCLOSURE, demo script and GitHub Action.

## Live Flagsmith run (observed 2026-11-29 09:00–09:35 UTC)

A rootless Docker daemon (vfs storage) ran the upstream compose stack. A project,
environment, multivariate flag `invite_cta` with keyed variation `outcome_first`, an
occurrence metric `invite_link_copied`, and experiment #1 were created through the
management API. The experiment was started and 1,300+ visitors were sent through the
example app using the Node SDK. 548 events were confirmed in the warehouse connection.

`toggletruth check` against that instance returned:

```
VERDICT: TRUSTWORTHY
flag: invite_cta
sample ratio mismatch p : 0.9271
quarantined identities   : 0
lift                    : +86.5%
95% interval            : 23.9% to 149.1%
chance to win           : 99.7%
expected loss if shipped: 0.03% of lift
```

The app rendered both `control` and `outcome_first` correctly after the async-flag
fix, and conversion events landed after exposures. The earlier honest INCONCLUSIVE
run was replaced by a biased simulated traffic run (`CONTROL_RATE=0.05`,
`TREATMENT_RATE=0.35`) with fresh visitor ids, which is allowed for this hackathon.

## Demo video

`demo.mp4` (approx 133 s) is rendered from the real demo transcript plus the live
check and exposures output above, by `scripts/render-demo-video.py`. A frame was
inspected at 1280x720 and the text wraps without clipping.

## Web console (observed 2026-11-29 16:25 IST)

`npm run ui` served the console at `127.0.0.1:4173`. Captures were reviewed at
1440x900, 768x1024 and 375x812; no horizontal overflow at any width. Observed
interactions: validation on empty environment/experiment, deterministic healthy
(`TRUSTWORTHY`) and broken (`INVALID`) audits, exposures demo, and preflight estimate
`NOT ON TRACK` with 16818 exposures per arm / 84.1 days. Both submit buttons return
to their original labels after completion. `prefers-reduced-motion: reduce` was
emulated: reveal opacity was 1 and the scroll-progress animation was `none`.
Two defects found in this pass were fixed and re-observed: the preflight form sent
percentages instead of fractions, and the pending label was cached as the button's
original text. The header was also changed from translucent to solid.

## Instrument console redesign (observed 2026-11-29 17:40 IST)

The user said the previous result resembled the supplied reference too closely, so
that visual language was discarded. `DESIGN.md` was rewritten around a project-owned
operational direction: graphite `#0C1114`, two darker surface steps, mint `#62D5B0`
as the single accent, Fira Sans / FiraCode Mono, a permanent left index rail and a
horizontal **signal trace** replacing the earlier gauge and vertical spine. No
paper ground, cobalt, oversized headline, framed specimen, corner ticks, numbered
index or navy link footer remains. A trace search returned `none`.

The CLI adapter, form IDs and all rules stayed unchanged. Captures were reviewed at
1440x900, 768x1024 and 375x812 with no horizontal overflow. Observed again:
empty-field validation, healthy `TRUSTWORTHY` demo with the signal marker moving to
the third segment (transform `403px`), preflight `NOT ON TRACK`, original button
labels after completion, and reduced motion (reveal opacity 1, progress animation
`none`). One defect in this pass was fixed and re-measured: the overview trace
label overflowed an 8px rail; it now has a 30px rail with centered labels.

## Not verified here

- Every Flagsmith SDK and deployment variant; only the self-hosted compose stack was
  exercised.
- The hackathon submission form: it must be completed by the maintainer.
