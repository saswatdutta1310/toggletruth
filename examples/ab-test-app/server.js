import { Flagsmith } from "@flagsmith/nodejs";
import { createApp } from "./app.js";

const apiUrl = process.env.FLAGSMITH_API_URL ?? "http://localhost:8000";
const environmentKey = process.env.FLAGSMITH_ENVIRONMENT_KEY;
const flagName = process.env.FLAGSMITH_FLAG ?? "invite_cta";
const eventName = process.env.FLAGSMITH_METRIC ?? "invite_link_copied";
const port = Number(process.env.PORT ?? 3000);

if (!environmentKey) {
  console.error("FLAGSMITH_ENVIRONMENT_KEY is required");
  process.exit(1);
}

/** One identified client per visitor; the Node SDK avoids browser-only APIs. */
async function createClient(visitor) {
  const client = new Flagsmith({
    environmentKey,
    apiUrl: `${apiUrl}/api/v1/`,
    enableEvents: true,
    eventProcessorConfig: { eventsApiUrl: `${apiUrl}/api/` },
  });
  return {
    getExperimentFlag: async (name) => {
      const flag = await client.getExperimentFlag(name, visitor);
      // The SDK records the exposure asynchronously after the flag fetch;
      // give it time to be buffered before the response returns.
      await new Promise((resolve) => setTimeout(resolve, 300));
      return flag;
    },
    trackEvent: (event) => client.trackEvent(event, { identifier: visitor }),
    flushEvents: () => client.flushEvents(),
  };
}

createApp({ createClient, flagName, eventName }).listen(port, () => {
  console.log(`A/B example listening on http://localhost:${port}`);
});
