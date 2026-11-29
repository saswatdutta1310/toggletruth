# Multi-track strategy: can one project enter Tracks 01, 02 and 03?

Retrieval date: 2026-11-29, ~10:30 IST. Deadline: 20:00 IST today.

## Short answer

**Yes.** Rule 05 says "You can enter more than one track, and your project is judged in each track you enter."[7] Rule 01 says each team submits one project, so the mechanism is one repo judged in several tracks, not several repos.[7] Rule 08 requires a public GitHub repo, a README with setup and how Flagsmith is used, and a short demo video.[7]

The rules do **not** state whether prize amounts stack. That is a retrieval gap: ask the organisers in Discord rather than assume it.[7]

## What each track actually needs, and where ToggleTruth stands today

| Track | Explicit asks | Current status |
|---|---|---|
| 01 — Test Something Real | clear hypothesis, both versions behind a flag, metric from real events, results you can explain; simulated traffic is fine[8][3] | **Now covered.** `examples/ab-test-app` runs one multivariate flag, a stable visitor id, one conversion event and a seeded traffic script. The live run must be done on your own instance. |
| 02 — AI Agents and Feature Flags | CLI/API/MCP, time actually saved, **a human approves changes**, clear output[8][3] | **Covered.** The tool uses the management API and CLI-style commands, and `propose` emits commands only after an explicit `--approve`. |
| 03 — Build on Open Source Flagsmith | self-hosted Flagsmith, integrations/plugins, developer tooling, easy for others to reuse[8][3] | **Strong.** Self-host-first CLI, zero runtime deps, README, GitHub Action, deterministic demo. |
| 04 — Flagsmith Agent Skills | complete job, token efficiency, creative CLI use, production safety[8] | **Bonus covered.** `skills/toggletruth-experiment-audit` follows the published spec and gates rollout on human approval. |

The shared scorecard applies in every track: use of Flagsmith, impact, creativity, demo video — and the demo video is explicitly a quarter of the score.[3][8]

## What the resources changed in the implementation

The documentation revealed three correctness defects in the current tool:

1. **SRM needs at least 100 identities.** The statistics glossary says Flagsmith only warns when the imbalance is a one-in-a-thousand event or rarer *and* only checks once there are at least 100 identities.[12] ToggleTruth currently evaluates SRM with any sample size, so it can call INVALID on a two-user experiment. Fix: skip the SRM check below 100 total identities.

2. **A small number of quarantined identities is normal.** The analyse docs say "A small number is normal; a growing one means users are slipping between variations."[16] ToggleTruth calls INVALID on a single excluded identity. Fix: use a proportion of total exposures, not zero.

3. **"Collecting data" state.** Below 50 identities per variation, or below 5 conversions for occurrence metrics, Flagsmith shows *Collecting data* rather than a verdict.[16] ToggleTruth should report the same state instead of a confident-looking INCONCLUSIVE reason.

Other grounded constraints worth encoding: exposures are deduplicated per identity and counted in the first variation seen;[15] variation labels are required or exposures are not counted;[15] event names are case-sensitive and unmatched events are silently ignored;[15] results refresh at most once every five minutes;[16] the flag is locked while an experiment runs;[15] and self-hosted experimentation has no plan restriction on warehouses.[19]

## Plan for the remaining hours

1. **Done.** The three correctness defects were fixed in separate commits.
2. **Done.** `toggletruth propose` reads a feature request, proposes flag/variation/metric plus CLI commands, and emits them only after an explicit `--approve` from a human. This makes the human-approval criterion visible in the video.[8][3]
3. **Done.** `examples/ab-test-app` contains a minimal multivariate flag, stable anonymous
   visitor id, one conversion event and a seeded traffic script — the Track 01 loop.[4][11][15]
4. **Done.** The Track 03 README and GitHub Action are the reuse story, and a Track 04 Agent Skill covers the full audit-to-approval workflow. Record the demo video before the last hour.[3]

## Scope discipline

Do not build a dashboard, an agent framework, a warehouse client or a second CLI. The three tracks are covered by one narrow tool plus one small example app, because the scorecard rewards a small tool that solves one annoyance completely over a platform that solves five things halfway.[3]

## Retrieval gaps

- The demo app linked from the resources page returns 404 from the GitHub API; the resources page still lists it.[6]
- The demo video is a Screen Studio link; no transcript was retrieved.
- Whether prizes stack across tracks is not stated in the rules.[7]
- Statistics are described as beta and, on Cloud, Enterprise-gated; the self-hosted path has no plan restriction.[12][19]
- No live Flagsmith instance was available in this environment, so payload shapes beyond the checked-in serializers remain unconfirmed.

## Sources

[1] https://www.wemakedevs.org/hackathons/flagsmith/resources/llms.txt — retrieval failed (404)
[2] https://www.wemakedevs.org/hackathons/flagsmith/rules/llms.txt — retrieval failed (404)
[3] https://www.wemakedevs.org/blogs/how-to-win-toggle-wars/llms.txt
[4] https://www.wemakedevs.org/blogs/toggle-wars-project-ideas-and-getting-started/llms.txt
[5] https://www.wemakedevs.org/hackathons/flagsmith/llms.txt — retrieval failed (404)
[6] https://www.wemakedevs.org/hackathons/flagsmith/resources
[7] https://www.wemakedevs.org/hackathons/flagsmith/rules
[8] https://www.wemakedevs.org/hackathons/flagsmith
[9] https://www.wemakedevs.org/blogs/how-to-run-a-real-ab-test-with-flagsmith-experimentation/llms.txt
[10] https://docs.flagsmith.com/experimentation
[11] https://docs.flagsmith.com/experimentation/example-paypal-button
[12] https://docs.flagsmith.com/experimentation/statistics
[13] https://docs.flagsmith.com/deployment-self-hosting/hosting-guides/docker
[14] https://docs.flagsmith.com/getting-started/feature-flags
[15] https://docs.flagsmith.com/experimentation/run-an-experiment
[16] https://docs.flagsmith.com/experimentation/analyse-an-experiment
[17] https://docs.flagsmith.com/experimentation/create-metrics
[18] https://docs.flagsmith.com/experimentation/create-an-experiment
[19] https://docs.flagsmith.com/experimentation/connect-a-warehouse
[20] https://www.flagsmith.com/blog/bayesian-a-b-testing
[21] https://www.flagsmith.com/blog/dogfooding-experimentation
[22] https://agentskills.io/specification
