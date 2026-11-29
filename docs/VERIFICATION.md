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
- `npm run check` — typecheck and build exited 0; **35/35 tests passed**, 0 failed.
- `npm run demo` — exit 0, all **6** section markers printed.
- Example app — **4/4 tests passed**, 0 failed.

## GitHub Actions

Three most recent runs on `main`, all with conclusion `success`:

- `8810a9f` — `test(example): verify traffic script end to end against fake app`
- `b845d59` — `feat: add one-command deterministic demo for video recording`
- `9c83a3e` — `docs: link Agent Skill and finalise four-track coverage`

## Credential scan

No token-shaped literals or private-key headers in tracked source (excluding
`node_modules`, `dist` and `.git`).

## Package contents

`npm pack --dry-run` after packaging exclusions: 24 files, 16.9 kB, and no compiled
test files in the tarball. The published surface is the CLI, its types, README,
LICENSE, DISCLOSURE, demo script and GitHub Action.

## Not verified here

- A live self-hosted Flagsmith instance: Docker is unavailable in this environment.
- The exact internal shape of Flagsmith's results/exposures payloads: upstream declares
  them as generic JSON, so the adapters fail loudly with the observed keys instead of
  guessing.
- The demo video and the hackathon submission form: both must be done by the maintainer.
