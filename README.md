# ToggleTruth

Independent experiment integrity checks for self-hosted Flagsmith.

A Flagsmith dashboard can show a confident win probability on an experiment whose
traffic split is broken and whose identities were contaminated. ToggleTruth reads the
experiment results from **your** self-hosted Flagsmith, recomputes the statistics
independently, and returns a verdict you can put in a CI gate.

Submitting to Toggle Wars? See [SUBMISSION.md](SUBMISSION.md) for the demo script
and submission checklist. Clean-clone and live-run evidence is in
[docs/VERIFICATION.md](docs/VERIFICATION.md).

## What it does

- `check` — audits one experiment and returns `TRUSTWORTHY`, `INCONCLUSIVE` or `INVALID`.
- `preflight` — estimates the traffic an experiment needs before you start it.
- A local **web console** at [`web/`](web/README.md) wraps the same CLI: enter a
  connection, read the verdict with its integrity ledger, inspect exposures and
  estimate traffic without leaving the browser.
- A minimal Track 01 app lives in [`examples/ab-test-app`](examples/ab-test-app/README.md)

  and runs one real experiment so the same repo can also be entered in that track.
- A Track 04 Agent Skill lives in [`skills/toggletruth-experiment-audit`](skills/toggletruth-experiment-audit/SKILL.md)

  and takes an agent from audit to approval-gated rollout.

The verdict is based on checks that upstream Flagsmith itself implements:

| Check | Source |
|---|---|
| Lift, 95% interval, chance to win (delta method) | `api/experimentation/stats.py::compare_to_control` |
| Sample ratio mismatch (chi-squared survival) | `api/experimentation/stats.py::srm_p_value` |
| Quarantined identities exposed to multiple variants | `api/experimentation/results_query.py::exposures_cte` |

Ported at Flagsmith commit `f4de7145` (v2.295.2).

## Install

Requires Node 20 or newer.

Install from source (the npm package is not published yet):

```bash
git clone https://github.com/saswatdutta1310/toggletruth.git
cd toggletruth
npm install
npm run check       # typecheck, build, 53 tests
npm link
```

The package is ready to publish but has not been published to the npm registry.

## Run

```bash
# Against your self-hosted Flagsmith
toggletruth check \
  --api-url http://localhost:8000 \
  --token "$FLAGSMITH_TOKEN" \
  --environment <environment-api-key> \
  --experiment 7
```

The token is read from your environment; it is only placed in an outbound
`Authorization: Token …` header. It is never logged, printed or written to disk.
`--api-url` falls back to `FLAGSMITH_API_URL` and `--token` to `FLAGSMITH_TOKEN`,
so a master key never has to appear in the process argument list:

```bash
export FLAGSMITH_API_URL=http://localhost:8000
export FLAGSMITH_TOKEN=...
toggletruth check --environment <key> --experiment 7
```

Results older than 24 hours, or results whose last refresh failed, are reported as
INCONCLUSIVE. Use `--max-age-hours N` to change the threshold. Upstream wraps results
as `{"results": {"payload": ...}}`; the tool unwraps that shape before auditing.

The report also prints **expected loss** — the cost of shipping a variant that is not
actually better, in percentage points of lift. Use `--min-lift PCT` to reject a result
that is statistically clear but too small to be worth shipping.

The verdict mirrors Flagsmith's own thresholds: SRM is only judged once there are at
least 100 identities, a small number of quarantined identities is reported rather than
treated as fatal, and experiments below 50 identities or 5 conversions per arm show
`Collecting data` instead of a verdict.

```
VERDICT: INVALID
flag: invite_cta  as of 2026-11-27T18:00:00Z

  sample ratio mismatch p : <1e-6
  quarantined identities   : 312

  - Sample ratio mismatch: p=<1e-6 (threshold 0.001). The traffic split does not match the configured weights.
  - 312 identities were exposed to more than one variant and were quarantined.
```

Add `--json` for machine-readable output.

## Web console

A local browser console uses the same CLI module — it does not reimplement the
statistics:

```bash
npm run ui
# open http://127.0.0.1:4173
```

Enter the API URL, environment key and experiment id, then choose **Run check** or
**View exposures**. The result panel shows the verdict, an integrity ledger
(freshness, split, quarantine, interval), the measured metrics and the raw CLI
output. The preflight form and deterministic demo buttons work without a Flagsmith
instance.

Set `FLAGSMITH_TOKEN` and `FLAGSMITH_API_URL` before `npm run ui` to prefill the
connection, or type a token into the form. The token is sent only in the POST body
for that request and is never stored, logged or displayed again. The server bind is
`127.0.0.1` by default; set `HOST` and `PORT` to change it. Visual tokens and
component rules are in [DESIGN.md](DESIGN.md).

### Deterministic demo (no server needed)

```bash
toggletruth check --demo --scenario broken   # exit 1, INVALID
toggletruth check --demo --scenario fixed    # exit 0, TRUSTWORTHY
```

### Exposures report

```bash
toggletruth exposures --demo
toggletruth exposures --environment <key> --experiment 7
```

Reports new identities per variant, quarantined identities and time buckets from
Flagsmith's `ExposuresSummary`. Excluded identities saw more than one variant; a small
share is normal, while a growing share makes `check` return INVALID.

### Approval-gated proposal (Track 02)

```bash
toggletruth propose --request "Test two pricing headlines on the pricing page"
toggletruth propose --request "..." --approve
```

Turns a feature request into a concrete flag, metric, rollout and CLI steps. Without
`--approve` it prints `APPROVAL REQUIRED`; only after a human reviews and passes the
flag does it print `APPROVED`. Nothing is executed or written by the tool.

### Configured weights

`--auto-shares` reads `default_percentage_allocation` from the experiment detail
endpoint instead of requiring `--expected-shares`. It is opt-in because option order
must be confirmed against a live results payload.

### Preflight

```bash
toggletruth preflight --baseline 0.05 --mde 0.1 --traffic 400 --days-until 2
```

## Exit codes

| Code | Meaning |
|---|---|
| 0 | TRUSTWORTHY |
| 1 | INVALID, or a client/API error |
| 2 | INCONCLUSIVE, or missing arguments |

This makes the command usable as a CI gate. `action.yml` wraps it for GitHub Actions.

## How Flagsmith is core

ToggleTruth has no independent data source. It calls these management API endpoints:

- `GET /api/v1/environments/{key}/experiments/{id}/results/`
- `GET /api/v1/environments/{key}/experiments/{id}/exposures/`
- `GET /api/v1/environments/{key}/experiments/{id}/` (only with `--auto-shares`)

These are documented in the checked-in `openapi.yaml` of Flagsmith. The verdict engine
reproduces upstream formulas so an audit agrees with the platform by construction.
Remove Flagsmith and the tool has nothing to audit.

## Limitations

- Upstream declares the results `payload` as generic JSON. ToggleTruth adapts the
  common shapes and **fails loudly with the observed keys** on anything else; it never
  guesses numbers. Please open an issue with those keys if your shape differs.
- `normalCdf` uses Abramowitz & Stegun 7.1.26 (max error ~1.5e-7), which is why the
  ported chance-to-win can differ from Python's `NormalDist` in the seventh decimal.
- Preflight is a normal-approximation estimate, not a power analysis.
- This is a gate, not a replacement for reading the result. An interval crossing zero
  stays inconclusive no matter how green the dashboard looks.

## Development

```bash
npm install
npm run check        # typecheck -> build -> tests
npm run demo         # the full deterministic six-section demo for recording
```

Tests are colocated with source and run from `dist/`. Source files import with explicit
`.js` extensions (NodeNext). Runtime dependencies: none; Node built-ins only.

## Licence

MIT. Copyright (c) 2026 Saswat Dutta.
