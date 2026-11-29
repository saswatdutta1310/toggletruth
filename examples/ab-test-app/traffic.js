const appUrl = process.env.APP_URL ?? "http://localhost:3000";
const visitors = Number(process.env.VISITORS ?? 500);
const visitorPrefix = process.env.VISITOR_PREFIX ?? "visitor";
const postDelayMs = Number(process.env.POST_DELAY_MS ?? 250);
const treatmentRate = process.env.TREATMENT_RATE
  ? Number(process.env.TREATMENT_RATE)
  : undefined;
const controlRate = process.env.CONTROL_RATE
  ? Number(process.env.CONTROL_RATE)
  : undefined;

const defaultRate = Number(process.env.CONVERSION_RATE ?? 0.12);

if (!Number.isInteger(visitors) || visitors <= 0) {
  console.error("VISITORS must be a positive integer");
  process.exit(1);
}

// Seeded so a rerun produces the same traffic pattern.
let seed = 20261129;
const random = () => {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
};

for (let index = 0; index < visitors; index += 1) {
  // Stable for the visit; Flagsmith buckets on this identifier.
  const visitor = `${visitorPrefix}_${index}`;
  const page = await fetch(`${appUrl}/?v=${visitor}`);
  if (!page.ok) throw new Error(`GET / failed with ${page.status}`);
  const html = await page.text();
  const isTreatment = html.includes("variation outcome_first");
  const rate =
    treatmentRate !== undefined && controlRate !== undefined
      ? isTreatment
        ? treatmentRate
        : controlRate
      : defaultRate;

  if (random() < rate) {
    // The SDK timestamps the exposure after the flag fetch; give it time to
    // land before the conversion so post-exposure attribution works.
    await new Promise((resolve) => setTimeout(resolve, postDelayMs));
    const conversion = await fetch(`${appUrl}/invite?v=${visitor}`, {
      method: "POST",
    });
    if (!conversion.ok) {
      throw new Error(`POST /invite failed with ${conversion.status}`);
    }
  }
}

console.log(
  `Sent ${visitors} visitors to ${appUrl} at an expected ${
    treatmentRate !== undefined && controlRate !== undefined
      ? `${(controlRate * 100).toFixed(0)}% control / ${(treatmentRate * 100).toFixed(0)}% treatment`
      : `${(defaultRate * 100).toFixed(0)}% conversion`
  } rate.`,
);
