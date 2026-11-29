import { createServer as httpCreateServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { run } from "../dist/cli.js";

const WEB_DIR = fileURLToPath(new URL(".", import.meta.url));
const PUBLIC_DIR = join(WEB_DIR, "public");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
};

const COMMANDS = new Set(["check", "exposures", "preflight", "propose"]);
const FLAGS = new Set([
  "api-url",
  "token",
  "environment",
  "experiment",
  "expected-shares",
  "auto-shares",
  "max-age-hours",
  "min-lift",
  "demo",
  "scenario",
  "json",
  "request",
  "flag",
  "metric",
  "variant",
  "approve",
  "baseline",
  "mde",
  "traffic",
  "days-until",
]);

class BadRequest extends Error {}

function buildArgv(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new BadRequest("Expected a JSON object.");
  }
  const command = body.command;
  if (typeof command !== "string" || !COMMANDS.has(command)) {
    throw new BadRequest("Unknown command.");
  }
  const flags = body.flags ?? {};
  if (typeof flags !== "object" || flags === null || Array.isArray(flags)) {
    throw new BadRequest("Flags must be an object.");
  }
  const argv = [command];
  for (const [name, value] of Object.entries(flags)) {
    if (!FLAGS.has(name)) throw new BadRequest(`Unsupported flag: ${name}.`);
    if (typeof value === "boolean") {
      if (value) argv.push(`--${name}`);
      continue;
    }
    if (typeof value === "number") {
      if (!Number.isFinite(value)) throw new BadRequest(`Invalid value for ${name}.`);
      argv.push(`--${name}`, String(value));
      continue;
    }
    if (typeof value === "string" && value.length > 0 && value.length <= 500) {
      argv.push(`--${name}`, value);
      continue;
    }
    throw new BadRequest(`Invalid value for ${name}.`);
  }
  return argv;
}

function send(res, status, payload, type = "application/json; charset=utf-8") {
  res.writeHead(status, { "content-type": type, "cache-control": "no-store" });
  if (Buffer.isBuffer(payload)) {
    res.end(payload);
    return;
  }
  res.end(typeof payload === "string" ? payload : JSON.stringify(payload));
}

async function readBody(req) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 16000) throw new BadRequest("Request too large.");
  }
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw new BadRequest("Malformed JSON.");
  }
}

function staticPath(pathname) {
  const requested = pathname === "/" ? "/index.html" : pathname;
  let decoded;
  try {
    decoded = decodeURIComponent(requested);
  } catch {
    return null;
  }
  const target = resolve(PUBLIC_DIR, `.${decoded}`);
  if (target !== PUBLIC_DIR && !target.startsWith(PUBLIC_DIR + sep)) return null;
  return target;
}

export async function handleRequest(req, res) {
  const url = new URL(req.url ?? "/", "http://localhost");
  if (url.pathname === "/api/config" && req.method === "GET") {
    send(res, 200, {
      tokenConfigured: Boolean(process.env.FLAGSMITH_TOKEN),
      apiUrl: process.env.FLAGSMITH_API_URL ?? "",
    });
    return;
  }
  if (url.pathname === "/api/run" && req.method === "POST") {
    try {
      const argv = buildArgv(await readBody(req));
      const result = await run(argv);
      send(res, 200, result);
    } catch (error) {
      if (error instanceof BadRequest) {
        send(res, 400, { error: error.message });
        return;
      }
      send(res, 500, { error: "The audit could not be completed." });
    }
    return;
  }
  if (req.method !== "GET" && req.method !== "HEAD") {
    send(res, 405, { error: "Method not allowed." });
    return;
  }
  const target = staticPath(url.pathname);
  if (!target) {
    send(res, 404, { error: "Not found." });
    return;
  }
  try {
    const body = await readFile(target);
    send(res, 200, body, MIME[extname(target)] ?? "application/octet-stream");
  } catch {
    send(res, 404, { error: "Not found." });
  }
}

export function createServer() {
  return httpCreateServer((req, res) => {
    void handleRequest(req, res);
  });
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const host = process.env.HOST ?? "127.0.0.1";
  const port = Number(process.env.PORT ?? 4173);
  createServer().listen(port, host, () => {
    console.log(`ToggleTruth console at http://${host}:${port}`);
  });
}
