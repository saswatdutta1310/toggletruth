import test from "node:test";
import assert from "node:assert/strict";
import { audit } from "./verdict.js";
import { brokenExperiment, fixedExperiment } from "./demo.js";
import type { AuditInput } from "./verdict.js";

test("a broken split is INVALID even when win probability looks high", () => {
  const result = audit(brokenExperiment);
  assert.equal(result.verdict, "INVALID");
  assert.equal(result.exitCode, 1);
  assert.ok(result.reasons.some((reason) => reason.includes("Sample ratio mismatch")));
  assert.ok(result.reasons.some((reason) => reason.includes("312 identities")));
});

test("a healthy experiment with a clear interval is TRUSTWORTHY", () => {
  const result = audit(fixedExperiment);
  assert.equal(result.verdict, "TRUSTWORTHY");
  assert.equal(result.exitCode, 0);
  assert.ok(result.inference);
  assert.ok(result.inference.chanceToWin >= 0.95);
});

test("an interval spanning zero is INCONCLUSIVE", () => {
  const input: AuditInput = {
    featureName: "flat",
    quarantined: 0,
    variants: [
      { name: "control", n: 1000, sum: 50, sumSquares: 50 },
      { name: "treatment", n: 1000, sum: 52, sumSquares: 52 },
    ],
  };
  const result = audit(input);
  assert.equal(result.verdict, "INCONCLUSIVE");
  assert.equal(result.exitCode, 2);
  assert.ok(result.reasons.some((reason) => reason.includes("spans zero")));
});

test("stale results are inconclusive even when the statistics look clean", () => {
  const stale = {
    ...fixedExperiment,
    asOf: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
  };
  const result = audit(stale);
  assert.equal(result.verdict, "INCONCLUSIVE");
  assert.ok(result.reasons.some((reason) => reason.includes("stale")));
});

test("a failed refresh does not produce a verdict from the last good payload", () => {
  const result = audit({
    ...fixedExperiment,
    lastErrorAt: new Date().toISOString(),
  });
  assert.equal(result.verdict, "INCONCLUSIVE");
  assert.ok(result.reasons.some((reason) => reason.includes("refresh failed")));
});

test("one quarantined identity is normal and does not invalidate", () => {
  const result = audit({ ...fixedExperiment, quarantined: 1 });
  assert.equal(result.verdict, "TRUSTWORTHY");
});

test("small samples report Collecting data instead of a verdict", () => {
  const result = audit({
    featureName: "tiny",
    quarantined: 0,
    variants: [
      { name: "control", n: 20, sum: 2, sumSquares: 2 },
      { name: "treatment", n: 20, sum: 3, sumSquares: 3 },
    ],
  });
  assert.equal(result.verdict, "INCONCLUSIVE");
  assert.ok(result.reasons.some((reason) => reason.includes("Collecting data")));
});

test("a value metric with a small sum is not mistaken for low conversions", () => {
  const result = audit({
    featureName: "revenue",
    quarantined: 0,
    variants: [
      { name: "control", n: 100, sum: 3, sumSquares: 100 },
      { name: "treatment", n: 100, sum: 4, sumSquares: 100 },
    ],
  });
  assert.ok(!result.reasons.some((reason) => reason.includes("Collecting data")));
});

test("expected loss is reported alongside the verdict", () => {
  const result = audit(fixedExperiment);
  assert.ok(result.inference);
  assert.ok(typeof result.expectedLoss === "number");
  assert.ok(result.expectedLoss >= 0);
});

test("a lift below the shipping threshold is reported as inconclusive", () => {
  const result = audit({ ...fixedExperiment, minLift: 0.5 });
  assert.equal(result.verdict, "INCONCLUSIVE");
  assert.match(result.reasons.join(" "), /shipping threshold/);
});

test("an upstream SRM warning fails closed even if our recomputation is clean", () => {
  const result = audit({ ...fixedExperiment, upstreamSrm: 0.0001 });
  assert.equal(result.verdict, "INVALID");
  assert.match(result.reasons.join(" "), /Upstream reported SRM/);
});

test("a growing quarantined share invalidates an otherwise clean experiment", () => {
  const result = audit({ ...fixedExperiment, quarantined: 500 });
  assert.equal(result.verdict, "INVALID");
  assert.ok(result.reasons.some((reason) => reason.includes("500 identities")));
});
