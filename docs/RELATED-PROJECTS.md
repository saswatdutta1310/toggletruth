# Related-project research: what ToggleTruth is still missing

Retrieved 2026-11-29 ~12:20 IST. Question: among related open-source experiment
auditors, which check is worth adding to ToggleTruth before the deadline?

## What exists

TrialCheck is a platform-agnostic, zero-dependency auditor that returns PASS/WARN/FAIL
across seven checks: SRM, pre-period covariate balance, primary and continuous metric
tests, peeking risk, practical significance and guardrail movement.[26] `srm-check` is a
stdlib-only Python CLI that refuses to report significance when SRM fires and emits a
fully reproducible JSON artifact; it also reports Bayesian expected loss alongside
chance to win.[27] The Experiment Auditor in `ab-testing-email-marketing` grades any A/B
CSV on SRM, covariate balance, power and peeking.[28]

The common pattern is that all of them stop before the platform-specific part: none of
these tools talks to Flagsmith, so none can connect a readout to the experiment that
produced it. That remains ToggleTruth's moat.

## Gap analysis

| Check | Related projects | ToggleTruth | Verdict |
|---|---|---|---|
| SRM | [26][27][28] | upstream-faithful chi-squared, ≥100 identities | Covered |
| Quarantine / unstable identifier | implied by [26] | exposed count + proportion gate | Covered |
| Credible interval, chance to win | [27] | exact upstream port | Covered |
| Freshness | [26] as peeking risk | `as_of`, failed refreshes | Covered |
| **Expected loss if you ship** | [27] | **absent** | **Add** |
| **Practical significance threshold** | [26] | only 95% probability gate | **Add** |
| Guardrail metric | [26][28] | absent | Defer — needs a second metric from the API |
| Pre-period covariate balance | [26][28] | absent | Defer — needs identity-level data |
| Segment-level SRM | [28] describes Simpson's paradox | absent | Defer — needs segment breakdown in payload |

## Repro of the gap

The current tool can return:

```
VERDICT: TRUSTWORTHY
chance to win: 98.8%
```

with no statement about the cost of being wrong. Flagsmith's own Bayesian explanation
names expected loss as the average cost of picking a variant that is not truly
better,[20] and `srm-check` prints it next to the probability.[27] A 98.8% favourite
with a material expected loss is a different decision from one with negligible loss,
and the tool currently cannot express that difference.

The second gap: a lift can clear the 95% probability gate while being too small to
matter. TrialCheck calls this practical significance.[26] The organisers' guide makes
the same point about statistically significant but trivial results.[3]

## Implemented after the report

The first repro was more serious than a missing metric: upstream's `ResultsSummary`
stores variants as a name-keyed map inside the first metric's `variants` field with `sum_squares`,
while the adapter expected an array of `variants`. A real Flagsmith instance would have
been rejected as "unsupported payload". The adapter now accepts the authoritative
shape, and reads upstream's `srm_p_value` as a cross-check: if Flagsmith reports SRM but
the independent recomputation does not, the tool fails closed as INVALID.

Expected loss and `--min-lift` were implemented as described above.

## Decision — implement two small additions

1. `expectedLoss(control, treatment)` from the same normal approximation already used
   by the upstream stats port, reported in text and JSON.
2. `--min-lift N` (percent): a trustworthy result whose lift is below the threshold is
   reported as INCONCLUSIVE for shipping, with the threshold in the reason.

Both are pure functions over data already fetched. No new endpoint, no new dependency,
no warehouse access. Guardrails and covariate balance are deferred because they need
data the API does not currently expose in the results payload.

## Sources

[3] https://www.wemakedevs.org/blogs/how-to-win-toggle-wars/llms.txt
[20] https://www.flagsmith.com/blog/bayesian-a-b-testing
[26] https://github.com/SidharthKriplani/trialcheck
[27] https://github.com/BatManUtd/srm-check
[28] https://github.com/AdityaDabrase/ab-testing-email-marketing
