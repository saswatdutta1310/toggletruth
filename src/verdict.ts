import { compareToControl, expectedLoss, srmPValue, type Inference } from "./stats.js";

export interface VariantStat {
  name: string;
  n: number;
  sum: number;
  sumSquares: number;
}

export interface AuditInput {
  featureName: string;
  variants: VariantStat[];
  quarantined: number;
  expectedShares?: number[];
  asOf?: string;
  lastErrorAt?: string;
  maxAgeHours?: number;
  minLift?: number;
  upstreamSrm?: number;
}

export type Verdict = "TRUSTWORTHY" | "INCONCLUSIVE" | "INVALID";

export interface AuditResult {
  verdict: Verdict;
  exitCode: 0 | 1 | 2;
  reasons: string[];
  srm: number | null;
  quarantined: number;
  inference: Inference | null;
  expectedLoss?: number | null;
  upstreamSrm?: number;
  control: string;
  treatment: string;
  featureName: string;
  asOf?: string;
}

const SRM_THRESHOLD = 0.001;

export function formatP(p: number): string {
  return p < 1e-6 ? "<1e-6" : p.toFixed(4);
}

/**
 * Ordered checks: a broken split or contaminated identities make the
 * inference meaningless, so they are evaluated first.
 */
export function audit(input: AuditInput): AuditResult {
  const reasons: string[] = [];
  const variants = input.variants;
  const shares =
    input.expectedShares ?? variants.map(() => 1 / Math.max(variants.length, 1));

  const observed = variants.map((variant) => variant.n);
  const srm = srmPValue(observed, shares);

  const base = {
    srm,
    quarantined: input.quarantined,
    inference: null,
    control: variants[0]?.name ?? "control",
    treatment: "none",
    featureName: input.featureName,
    asOf: input.asOf,
    upstreamSrm: input.upstreamSrm,
  };

  if (variants.length < 2) {
    return {
      ...base,
      verdict: "INCONCLUSIVE",
      exitCode: 2,
      reasons: ["Fewer than two variants were reported."],
    };
  }

  const freshness: string[] = [];
  if (input.lastErrorAt) {
    freshness.push(
      `The last results refresh failed at ${input.lastErrorAt}; this payload is a saved copy, not a current result.`,
    );
  }
  if (input.asOf) {
    const ageMs = Date.now() - Date.parse(input.asOf);
    const limitHours = input.maxAgeHours ?? 24;
    if (Number.isFinite(ageMs) && ageMs > limitHours * 3_600_000) {
      freshness.push(
        `Results are stale: ${(ageMs / 3_600_000).toFixed(1)}h old, limit ${limitHours}h.`,
      );
    }
  }
  if (freshness.length > 0) {
    return { ...base, verdict: "INCONCLUSIVE", exitCode: 2, reasons: freshness };
  }

  // A binary/occurrence metric has sumSquares === sum. Only there does "5
  // conversions" mean anything; a sum metric of 3.5 is not low traffic.
  const collecting = variants.filter(
    (variant) =>
      variant.n < 50 ||
      (Number.isInteger(variant.sum) &&
        variant.sumSquares === variant.sum &&
        variant.sum < 5),
  );
  if (collecting.length > 0) {
    return {
      ...base,
      verdict: "INCONCLUSIVE",
      exitCode: 2,
      reasons: [
        `Collecting data: ${collecting.map((variant) => variant.name).join(", ")} is below 50 identities or 5 conversions, the same threshold Flagsmith uses.`,
      ],
    };
  }

  if (srm !== null && srm < SRM_THRESHOLD) {
    reasons.push(
      `Sample ratio mismatch: p=${formatP(srm)} (threshold ${SRM_THRESHOLD}). The traffic split does not match the configured weights.`,
    );
  }
  // Upstream says a small number of quarantined identities is normal; only a
  // growing share means users are slipping between variations.
  const totalIdentities =
    variants.reduce((sum, variant) => sum + variant.n, 0) + input.quarantined;
  const quarantineRatio =
    totalIdentities > 0 ? input.quarantined / totalIdentities : 0;
  if (
    input.upstreamSrm !== undefined &&
    input.upstreamSrm < SRM_THRESHOLD
  ) {
    reasons.push(
      `Upstream reported SRM p=${formatP(input.upstreamSrm)}. Do not act on the result even though the independent recomputation did not flag it.`,
    );
  }
  if (quarantineRatio > 0.01) {
    reasons.push(
      `${input.quarantined} identities (${(quarantineRatio * 100).toFixed(1)}%) were exposed to more than one variant and were quarantined. A small number is normal; this is not.`,
    );
  }
  if (reasons.length > 0) {
    return { ...base, verdict: "INVALID", exitCode: 1, reasons };
  }

  const control = variants[0];
  const treatment = variants.slice(1).reduce((best, candidate) =>
    candidate.sum / Math.max(candidate.n, 1) > best.sum / Math.max(best.n, 1)
      ? candidate
      : best,
  );
  const inference = compareToControl(control, treatment);

  if (!inference) {
    return {
      ...base,
      verdict: "INCONCLUSIVE",
      exitCode: 2,
      reasons: [
        "Not enough observations to compute a relative lift (need at least two identities per arm and a positive control mean).",
      ],
    };
  }

  const result = {
    ...base,
    inference,
    expectedLoss: expectedLoss(control, treatment),
    treatment: treatment.name,
  };

  if (inference.ciLow <= 0 && inference.ciHigh >= 0) {
    return {
      ...result,
      verdict: "INCONCLUSIVE",
      exitCode: 2,
      reasons: [
        `The 95% interval for lift spans zero (${(inference.ciLow * 100).toFixed(1)}% to ${(inference.ciHigh * 100).toFixed(1)}%). More traffic is needed before calling a winner.`,
      ],
    };
  }

  if (
    input.minLift !== undefined &&
    inference.lift < input.minLift
  ) {
    return {
      ...result,
      verdict: "INCONCLUSIVE",
      exitCode: 2,
      reasons: [
        `Lift ${(inference.lift * 100).toFixed(1)}% is below the ${(input.minLift * 100).toFixed(1)}% shipping threshold. Statistically real is not the same as worth shipping.`,
      ],
    };
  }

  if (inference.chanceToWin >= 0.95) {
    return {
      ...result,
      verdict: "TRUSTWORTHY",
      exitCode: 0,
      reasons: [
        `Split is healthy, no significant quarantine, and the interval clears zero with ${(inference.chanceToWin * 100).toFixed(1)}% chance to win.${quarantineRatio > 0 ? ` ${input.quarantined} quarantined identities (${(quarantineRatio * 100).toFixed(2)}%) is within the normal range.` : ""}`,
      ],
    };
  }

  return {
    ...result,
    verdict: "INCONCLUSIVE",
    exitCode: 2,
    reasons: [
      `Chance to win is ${(inference.chanceToWin * 100).toFixed(1)}%, below the 95% threshold used by this gate.`,
    ],
  };
}
