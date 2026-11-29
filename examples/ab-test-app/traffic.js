const appUrl = process.env.APP_URL ?? "http://localhost:3000";
const visitors = Number(process.env.VISITORS ?? 500);
const conversionRate = Number(process.env.CONVERSION_RATE ?? 0.12);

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
  const visitor = `visitor_${index}`;
  const page = await fetch(`${appUrl}/?v=${visitor}`);
  if (!page.ok) throw new Error(`GET / failed with ${page.status}`);

  if (random() < conversionRate) {
    const conversion = await fetch(`${appUrl}/invite?v=${visitor}`, {
      method: "POST",
    });
    if (!conversion.ok) {
      throw new Error(`POST /invite failed with ${conversion.status}`);
    }
  }
}

console.log(
  `Sent ${visitors} visitors to ${appUrl} at an expected ${(conversionRate * 100).toFixed(0)}% conversion rate.`,
);
