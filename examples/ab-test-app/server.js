import { createFlagsmithInstance } from "@flagsmith/flagsmith";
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

/** One identified client per visitor; a fresh instance avoids shared state. */
async function createClient(visitor) {
  const flagsmith = createFlagsmithInstance();
  await flagsmith.init({
    environmentID: environmentKey,
    enableEvents: true,
    // Self-hosted only: point the SDK at your own API and event ingestion.
    api: `${apiUrl}/api/v1/`,
    eventProcessorConfig: { eventsApiUrl: `${apiUrl}/api/` },
  });
  await flagsmith.identify(visitor);
  return flagsmith;
}

createApp({ createClient, flagName, eventName }).listen(port, () => {
  console.log(`A/B example listening on http://localhost:${port}`);
});
