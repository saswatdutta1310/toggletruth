import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { createApp } from "./app.js";

function fakeFlagsmith() {
  const state = { identified: [], events: [] };
  const client = {
    async identify(id) {
      state.identified.push(id);
    },
    getExperimentFlag() {
      return { variant: "control" };
    },
    trackEvent(name) {
      state.events.push(name);
    },
    async flushEvents() {},
  };
  return {
    state,
    createClient: async (visitor) => {
      await client.identify(visitor);
      return client;
    },
  };
}

test("traffic.js sends stable visitors and records conversions", async () => {
  const fake = fakeFlagsmith();
  const server = createApp({ createClient: fake.createClient }).listen(0);
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}`;

  try {
    const result = await new Promise((resolve) => {
      const child = spawn(process.execPath, ["traffic.js"], {
        env: {
          ...process.env,
          APP_URL: base,
          VISITORS: "6",
          CONVERSION_RATE: "0.5",
        },
      });
      let stdout = "";
      let stderr = "";
      child.stdout.on("data", (chunk) => (stdout += chunk));
      child.stderr.on("data", (chunk) => (stderr += chunk));
      child.on("close", (code) => resolve({ code, stdout, stderr }));
    });

    assert.equal(result.code, 0, result.stderr);
    assert.match(result.stdout, /Sent 6 visitors/);
    const visitors = new Set(fake.state.identified);
    for (let index = 0; index < 6; index += 1) {
      assert.ok(visitors.has(`visitor_${index}`));
    }
    assert.ok(fake.state.events.length > 0);
  } finally {
    server.close();
    await once(server, "close");
  }
});
