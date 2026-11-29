---
name: toggletruth-experiment-audit
description: Audit a running Flagsmith experiment with independent statistics, read the verdict honestly, and only roll out the winner after an explicit human approval. Use when asked to verify, check, end or roll out a Flagsmith A/B test, or before changing production traffic on a flagged feature.
license: MIT
compatibility: Requires Node 20+, toggletruth, the Flagsmith CLI, jq, and a Flagsmith master API token supplied through the environment. Never commit credentials.
metadata:
  author: saswatdutta1310
  version: "0.1.0"
---

# ToggleTruth experiment audit

An end-to-end workflow for a Flagsmith experiment: find it, verify its data, decide
whether the result can be trusted, and only then roll out the winner. The agent does
not change production traffic until a human says so.

## Non-negotiable rules

1. Read-only until approval. `check`, `exposures` and `api GET` are allowed. Any PATCH,
   experiment end, or rollout requires an explicit human "yes" for that specific action.
2. Never print or persist `FLAGSMITH_TOKEN` or an environment API key.
3. A win probability is not a verdict. If the credible interval crosses zero, the
   answer is "not enough traffic". Say so plainly.
4. Do not act on INVALID results. Find and fix the cause first.
5. Keep output small: use `--json` and `jq` to select fields. Record the token count of
   the demo run.

## 1. Verify the connection

```bash
flagsmith api /projects/ --json | jq '[.[] | {id, name}]'
```

Pick the project, then list its environments:

```bash
flagsmith api '/environments/?project=PROJECT_ID' --json | jq '[.results[] | {id, name, api_key}]'
```

The `api_key` here is the environment API key used by the SDK, not the master token.

## 2. Find the running experiment

```bash
flagsmith api '/environments/ENV_KEY/experiments/?status=RUNNING' --json \
  | jq '[.results[] | {id, name, feature, status}]'
```

If the result is paginated, follow `next` rather than guessing an id.

## 3. Audit the result

```bash
toggletruth check \
  --api-url "$FLAGSMITH_API_URL" \
  --environment ENV_KEY \
  --experiment EXPERIMENT_ID \
  --json \
  | jq '{verdict, exitCode, srm, quarantined, lift: .inference.lift, chance: .inference.chanceToWin, ci: [.inference.ciLow, .inference.ciHigh]}'
```

The command's exit code is part of the answer: `0` trustworthy, `1` invalid, `2`
inconclusive. `jq` hides that code, so preserve it:

```bash
toggletruth check ... --json > /tmp/tt.json; echo "exit=$?"; jq '{verdict: .verdict}' /tmp/tt.json
```

## 4. Read the exposures

```bash
toggletruth exposures \
  --environment ENV_KEY \
  --experiment EXPERIMENT_ID --json \
  | jq '{perVariant, excluded, buckets}'
```

A small excluded count is normal. A growing one means users are moving between
variations. The identifier in the application must be stable.

## 5. Decide

| Verdict | Action |
|---|---|
| INVALID | Stop. Report the SRM or quarantine reason. Do not roll out. |
| INCONCLUSIVE | Stop. Report the interval or "Collecting data". State what more traffic would take. |
| TRUSTWORTHY | Present the lift, interval and chance to win. Ask the human whether to roll out. |

Example wording: `Variant outcome_first: +40% lift, 95% interval [5.1%, 74.9%], 98.8% chance to win. Roll out to everyone?`

## 6. Roll out only after approval

Wait for an explicit, specific human confirmation. Then, and only then:

1. End the experiment (this freezes results and unlocks the flag).
2. Set the winning variation as the flag's default for the environment.
3. Verify with `flagsmith api '/environments/ENV_KEY/flags/' --json | jq '...'` and one
   `toggletruth check` after the change.
4. Record what changed and who approved it.

Use `flagsmith api --help` to confirm the exact PATCH syntax for your CLI version before
issuing any write. Do not invent a command. If you cannot verify the write command, stop
and ask the human to perform it in the dashboard.

## Rollback

Keep the losing variation available until the rollout is confirmed. If error rates move
or the result was misread, restore the previous flag value with the same reviewed API
call rather than editing the database.

## Token-efficiency checklist

- One `check` call, one `exposures` call, one verification call.
- `jq` projections only; never dump raw payloads.
- Record the measured token count of the run in the submission notes.
