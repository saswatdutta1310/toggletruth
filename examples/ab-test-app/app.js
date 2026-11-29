import http from "node:http";
import { randomUUID } from "node:crypto";

const escapeHtml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character],
  );

/**
 * Minimal A/B app. `createClient(visitor)` must return an identified Flagsmith
 * client with getExperimentFlag, trackEvent and flushEvents. Injecting it keeps
 * the experiment logic testable without a live Flagsmith instance.
 */
export function createApp({
  createClient,
  flagName = "invite_cta",
  eventName = "invite_link_copied",
}) {
  return http.createServer(async (request, response) => {
    try {
      const url = new URL(request.url ?? "/", "http://localhost");
      const visitor = url.searchParams.get("v") || randomUUID();

      if (url.pathname === "/health") {
        response.writeHead(200, { "content-type": "application/json" });
        response.end(JSON.stringify({ ok: true }));
        return;
      }

      if (request.method === "GET" && url.pathname === "/") {
        const client = await createClient(visitor);
        // Evaluating the experiment flag records the exposure.
        const flag = await client.getExperimentFlag(flagName);
        const variant = String(flag.variant ?? "control");
        const label =
          variant === "outcome_first"
            ? "Get everyone's times"
            : "Copy invite link";

        const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Overlap invite</title></head>
<body>
<h1>Find a time that works</h1>
<p>Plan: three people, three time zones, one link.</p>
<form method="post" action="/invite?v=${encodeURIComponent(visitor)}">
  <button type="submit">${escapeHtml(label)}</button>
</form>
<footer>visitor ${escapeHtml(visitor)} · variation ${escapeHtml(variant)}</footer>
</body></html>`;

        await client.flushEvents?.();
        response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        response.end(html);
        return;
      }

      if (request.method === "POST" && url.pathname === "/invite") {
        const client = await createClient(visitor);
        client.trackEvent(eventName);
        await client.flushEvents?.();
        response.writeHead(200, { "content-type": "text/plain" });
        response.end("Recorded\n");
        return;
      }

      response.writeHead(404);
      response.end("Not found\n");
    } catch (error) {
      response.writeHead(500, { "content-type": "text/plain" });
      response.end(error instanceof Error ? error.message : "Server error");
    }
  });
}
