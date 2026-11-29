import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "./server.js";
import configHandler from "../api/config.js";
import runHandler from "../api/run.js";

async function invokeHandler(handler, req) {
  let status = 0;
  let body = "";
  await new Promise((resolve, reject) => {
    const res = {
      writeHead(code) {
        status = code;
      },
      end(chunk = "") {
        body += Buffer.isBuffer(chunk) ? chunk.toString("utf8") : String(chunk);
        resolve();
      },
    };
    Promise.resolve(handler(req, res)).catch(reject);
  });
  return { status, json: () => JSON.parse(body) };
}

let server;
let base;

before(async () => {
  server = createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test("serves the console shell", async () => {
  const response = await fetch(base + "/");
  assert.equal(response.status, 200);
  const body = await response.text();
  assert.match(body, /ToggleTruth/);
  assert.match(body, /styles\.css/);
});

test("blocks paths outside the public directory", async () => {
  const response = await fetch(base + "/%2e%2e/DESIGN.md");
  assert.equal(response.status, 404);
});

test("reports configuration without exposing a token", async () => {
  const response = await fetch(base + "/api/config");
  assert.equal(response.status, 200);
  const config = await response.json();
  assert.equal(typeof config.tokenConfigured, "boolean");
  assert.equal(config.token, undefined);
});

test("runs the deterministic check through the real CLI", async () => {
  const response = await fetch(base + "/api/run", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ command: "check", flags: { demo: true, scenario: "fixed", json: true } }),
  });
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.exitCode, 0);
  assert.equal(JSON.parse(result.stdout).verdict, "TRUSTWORTHY");
});

test("runs a preflight estimate", async () => {
  const response = await fetch(base + "/api/run", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      command: "preflight",
      flags: { baseline: 0.05, mde: 0.1, traffic: 400, "days-until": 2 },
    }),
  });
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.match(result.stdout, /PREFLIGHT:/);
});

test("rejects unsupported commands and flags", async () => {
  const unknownCommand = await fetch(base + "/api/run", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ command: "delete-everything", flags: {} }),
  });
  assert.equal(unknownCommand.status, 400);

  const unknownFlag = await fetch(base + "/api/run", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ command: "check", flags: { "shell-command": "id" } }),
  });
  assert.equal(unknownFlag.status, 400);
});

test("serverless handlers support pre-parsed bodies and enforce methods", async () => {
  const cfg = await invokeHandler(configHandler, { method: "GET" });
  assert.equal(cfg.status, 200);
  assert.equal(typeof cfg.json().tokenConfigured, "boolean");

  const badMethod = await invokeHandler(configHandler, { method: "POST" });
  assert.equal(badMethod.status, 405);

  const runOk = await invokeHandler(runHandler, {
    method: "POST",
    body: { command: "check", flags: { demo: true, scenario: "fixed", json: true } },
  });
  assert.equal(runOk.status, 200);
  assert.equal(JSON.parse(runOk.json().stdout).verdict, "TRUSTWORTHY");

  const runTooBig = await invokeHandler(runHandler, {
    method: "POST",
    body: { command: "check", flags: { scenario: "x".repeat(16001) } },
  });
  assert.equal(runTooBig.status, 400);
});
