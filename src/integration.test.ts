import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { once } from "node:events";
import { run } from "./cli.js";

const asOf = new Date(Date.now() - 60_000).toISOString();

const resultsBody = {
  results: {
    as_of: asOf,
    last_error_at: null,
    is_final: false,
    payload: {
      variants: [
        { name: "control", n: 2000, sum: 100, sumSquares: 100 },
        { name: "outcome_first", n: 2000, sum: 140, sumSquares: 140 },
      ],
    },
  },
};

function portOf(server: http.Server): number {
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("no TCP port");
  return address.port;
}

function startServer(handler: (request: http.IncomingMessage, response: http.ServerResponse) => void) {
  const server = http.createServer(handler);
  return server;
}

test("live check unwraps the real response envelope and reads configured weights", async () => {
  const seen: string[] = [];
  const auth: string[] = [];
  const server = startServer((request, response) => {
    seen.push(request.url ?? "");
    auth.push(String(request.headers.authorization));
    response.setHeader("content-type", "application/json");
    if (request.url?.endsWith("/results/")) {
      response.end(JSON.stringify(resultsBody));
    } else if (request.url?.endsWith("/experiments/7/")) {
      response.end(
        JSON.stringify({
          feature: {
            name: "invite_cta",
            multivariate_options: [
              { default_percentage_allocation: 50 },
              { default_percentage_allocation: 50 },
            ],
          },
        }),
      );
    } else {
      response.statusCode = 404;
      response.end("{}");
    }
  });
  server.listen(0);
  await once(server, "listening");
  const base = `http://127.0.0.1:${portOf(server)}`;

  try {
    const result = await run([
      "check",
      "--api-url",
      base,
      "--token",
      "test-token",
      "--environment",
      "env-key",
      "--experiment",
      "7",
      "--json",
      "--auto-shares",
    ]);
    const parsed = JSON.parse(result.stdout) as {
      verdict: string;
      featureName: string;
    };
    assert.equal(result.exitCode, 0);
    assert.equal(parsed.verdict, "TRUSTWORTHY");
    assert.equal(parsed.featureName, "invite_cta");
    assert.ok(seen.some((url) => url.endsWith("/results/")));
    assert.ok(seen.some((url) => url.endsWith("/experiments/7/")));
    assert.ok(auth.every((value) => value === "Token test-token"));
    assert.ok(!result.stdout.includes("test-token"));
  } finally {
    server.close();
    await once(server, "close");
  }
});

test("an API error fails closed without echoing the token", async () => {
  const server = startServer((_request, response) => {
    response.statusCode = 500;
    response.end("{}");
  });
  server.listen(0);
  await once(server, "listening");
  const base = `http://127.0.0.1:${portOf(server)}`;

  try {
    const result = await run([
      "check",
      "--api-url",
      base,
      "--token",
      "test-token",
      "--environment",
      "env-key",
      "--experiment",
      "7",
    ]);
    assert.equal(result.exitCode, 1);
    assert.match(result.stdout, /Flagsmith API 500/);
    assert.ok(!result.stdout.includes("test-token"));
  } finally {
    server.close();
    await once(server, "close");
  }
});
