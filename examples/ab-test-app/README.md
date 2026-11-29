# Overlap invite — Track 01 example

A deliberately small app that runs one real Flagsmith experiment. It exists so the
same repository can be entered in Track 01: an app with a hypothesis, both versions
behind a multivariate flag, one event that counts, and results you can explain.

The question: does naming the outcome ("Get everyone's times") get more people to copy
the invite than naming the action ("Copy invite link")?

## Setup on your self-hosted Flagsmith

1. Start Flagsmith as the resources page describes:

   ```bash
   curl -o docker-compose.yml https://raw.githubusercontent.com/Flagsmith/flagsmith/main/docker-compose.yml
   docker compose up
   ```

   Open `http://localhost:8000`, create an account and a project.

2. In the Development environment, connect the warehouse (self-hosted has no plan
   restriction). Enable Experimentation is already the compose default.

3. Create a **multivariate** flag named `invite_cta`. Keep the flag's own value as the
   control and add one variation with the **key** `outcome_first`. A variation without
   a key records no exposures.

4. Create a metric named `invite_link_copied`:

   - aggregation: **Occurrence**
   - direction: **Higher is better**
   - event name: `invite_link_copied` (case-sensitive, must match exactly)

5. Create an experiment on `invite_cta`:

   - hypothesis: "Naming the outcome gets more invites copied than naming the action."
   - rollout: 10%, split evenly between control and `outcome_first`
   - primary metric: `invite_link_copied`

6. Find the Development environment's **client-side SDK key** under SDK Keys.

## Run

```bash
cd examples/ab-test-app
npm install
export FLAGSMITH_API_URL=http://localhost:8000
export FLAGSMITH_ENVIRONMENT_KEY=<client-side-sdk-key>
npm start              # http://localhost:3000
```

In another terminal:

```bash
APP_URL=http://localhost:3000 VISITORS=500 npm run traffic
```

The traffic script sends stable visitor ids, so each visitor keeps the same variation
and the exposure/conversion events join on one identifier.

## Check the result

In the Flagsmith dashboard, confirm both variations are accumulating exposures and
conversions before trusting anything. Then audit the same experiment independently:

```bash
toggletruth check \
  --api-url http://localhost:8000 \
  --token <master-api-key> \
  --environment <environment-api-key> \
  --experiment <experiment-id>
```

`toggletruth exposures` shows the same per-variant exposure counts and excluded
identities. Read the credible interval: if it crosses zero, say so in the video.

## Tests without a live instance

```bash
npm test
```

The tests inject a fake Flagsmith client, so they cover variation rendering, stable
identifiers and event tracking without Docker or a server. The SDK wiring in
`server.js` needs a live instance and is **not verified here**.

## Files

- `app.js` — HTTP app; takes `createClient(visitor)` so it is testable.
- `server.js` — real client using `@flagsmith/nodejs`.
- `traffic.js` — seeded simulated traffic. Set `CONTROL_RATE` and `TREATMENT_RATE`
  to simulate a known effect, and `VISITOR_PREFIX` to avoid reusing identities.
- `app.test.js` — three tests covering the experiment loop.
- `traffic.test.js` — runs the traffic script end to end against the fake app.
