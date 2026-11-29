import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "./app.js";

function fakeFlagsmith() {
  const state = { identified: [], flags: [], events: [], flushed: 0 };
  const client = {
    async identify(id) {
      state.identified.push(id);
    },
    getExperimentFlag(name) {
      const id = state.identified.at(-1) ?? "";
      state.flags.push(name);
      return { variant: id.endsWith("a") ? "outcome_first" : "control" };
    },
    trackEvent(name) {
      state.events.push(name);
    },
    async flushEvents() {
      state.flushed += 1;
    },
  };
  return {
    state,
    createClient: async (visitor) => {
      await client.identify(visitor);
      return client;
    },
  };
}

async function withServer(createClient, callback) {
  const server = createApp({ createClient }).listen(0);
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await callback(base);
  } finally {
    server.close();
    await once(server, "close");
  }
}

test("GET / renders the variation and identifies the visitor", async () => {
  const fake = fakeFlagsmith();
  await withServer(fake.createClient, async (base) => {
    const response = await fetch(`${base}/?v=visitor_a`);
    const body = await response.text();
    assert.equal(response.status, 200);
    assert.match(body, /Get everyone(?:&#39;|')s times/);
    assert.deepEqual(fake.state.identified, ["visitor_a"]);
    assert.deepEqual(fake.state.flags, ["invite_cta"]);
    assert.ok(fake.state.flushed >= 1);
  });
});

test("GET / awaits an async flag client before rendering", async () => {
  const asyncClient = {
    async getExperimentFlag() {
      await new Promise((resolve) => setTimeout(resolve, 5));
      return { variant: "outcome_first" };
    },
    async flushEvents() {},
  };
  await withServer(async () => asyncClient, async (base) => {
    const body = await (await fetch(`${base}/?v=visitor_a`)).text();
    assert.match(body, /Get everyone(?:&#39;|')s times/);
    assert.doesNotMatch(body, /Copy invite link/);
  });
});

test("the same visitor gets the same variation on repeat visits", async () => {
  const fake = fakeFlagsmith();
  await withServer(fake.createClient, async (base) => {
    const first = await (await fetch(`${base}/?v=visitor_b`)).text();
    const second = await (await fetch(`${base}/?v=visitor_b`)).text();
    assert.equal(first, second);
    assert.match(first, /Copy invite link/);
  });
});

test("POST /invite records the conversion with the same identifier", async () => {
  const fake = fakeFlagsmith();
  await withServer(fake.createClient, async (base) => {
    const response = await fetch(`${base}/invite?v=visitor_a`, {
      method: "POST",
    });
    assert.equal(response.status, 200);
    assert.deepEqual(fake.state.events, ["invite_link_copied"]);
    assert.deepEqual(fake.state.identified, ["visitor_a"]);
  });
});
