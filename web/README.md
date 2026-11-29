# ToggleTruth web console

A zero-dependency browser surface for the CLI. The Node server serves static files
and forwards a whitelist of commands to `run()` from `dist/cli.js`; it never shells
out and never reimplements the statistics.

```bash
npm install
npm run ui
# http://127.0.0.1:4173
```

`npm run ui` builds the TypeScript first, so `dist/cli.js` is always current.

## Using it

1. Fill in the Flagsmith API URL, environment key and experiment id. The URL is
   prefilled from `FLAGSMITH_API_URL` when that variable is set.
2. Enter a master token, or export `FLAGSMITH_TOKEN` before starting the server.
   The token is sent in the POST body for one request. It is not stored in the
   browser, written to disk, logged or echoed back.
3. Choose **Run check** for the verdict, or **View exposures** for per-variant
   counts. The result panel includes the raw CLI output and a copy control.
4. Use the preflight form to estimate traffic before starting an experiment.
5. Without a Flagsmith instance, use the demo buttons at the bottom. They call the
   same CLI with deterministic fixtures.

## API

- `GET /api/config` — `{ tokenConfigured, apiUrl }`. Never returns the token.
- `POST /api/run` — `{ command, flags }`; allowed commands: `check`, `exposures`,
  `preflight`, `propose`. Unsupported commands and flags are rejected with 400.

The server binds to `127.0.0.1:4173` by default. Override with `HOST` and `PORT`.

## Design and tests

Visual tokens, component states and motion rules live in [../DESIGN.md](../DESIGN.md).
`web/server.test.js` covers the shell, path traversal, configuration redaction, a
real deterministic check, a preflight estimate and flag validation. Run all tests
with `npm run check` (currently 53 passing).
