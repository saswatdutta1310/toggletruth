import type { AuditInput, VariantStat } from "./verdict.js";

export type FetchLike = (
  url: string,
  init?: { headers?: Record<string, string> },
) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>;

/**
 * Thin read-only client for the Flagsmith management API.
 * The token is only ever placed in an outbound header; it is never logged.
 */
export class FlagsmithClient {
  constructor(
    private readonly baseUrl: string,
    private readonly token: string,
    private readonly fetchFn: FetchLike = fetch as unknown as FetchLike,
  ) {
    if (!token) throw new Error("A Flagsmith master API token is required.");
  }

  private async get(path: string): Promise<unknown> {
    const url = `${this.baseUrl.replace(/\/$/, "")}${path}`;
    const response = await this.fetchFn(url, {
      headers: { Authorization: `Token ${this.token}` },
    });
    if (!response.ok) {
      throw new Error(`Flagsmith API ${response.status} for ${path}`);
    }
    return JSON.parse(await response.text()) as unknown;
  }

  results(environmentKey: string, experimentId: string | number) {
    return this.get(
      `/api/v1/environments/${encodeURIComponent(environmentKey)}/experiments/${experimentId}/results/`,
    );
  }

  exposures(environmentKey: string, experimentId: string | number) {
    return this.get(
      `/api/v1/environments/${encodeURIComponent(environmentKey)}/experiments/${experimentId}/exposures/`,
    );
  }

  experiment(environmentKey: string, experimentId: string | number) {
    return this.get(
      `/api/v1/environments/${encodeURIComponent(environmentKey)}/experiments/${experimentId}/`,
    );
  }
}

/**
 * Upstream `views.py` wraps results as `{"results": {..., "payload": ...}}`.
 * Accept that shape, the older `{payload: ...}` shape, and an already-unwrapped
 * payload, so the demo fixture and a live instance follow the same path.
 */
export function unwrapResults(response: unknown): unknown {
  const root = asRecord(response);
  if (!root) return response;
  const wrapper = asRecord(root.results);
  if (wrapper && "payload" in wrapper) return wrapper.payload;
  if ("payload" in root) return root.payload;
  if (root.results !== undefined) return root.results;
  return response;
}

export function experimentFeatureName(response: unknown): string | undefined {
  const root = asRecord(response);
  const feature = root ? asRecord(root.feature) : null;
  return typeof feature?.name === "string" ? feature.name : undefined;
}

export interface ResultsMetadata {
  asOf?: string;
  lastErrorAt?: string;
  isFinal?: boolean;
}

export function resultsMetadata(response: unknown): ResultsMetadata {
  const root = asRecord(response);
  if (!root) return {};
  const wrapper = asRecord(root.results) ?? root;
  const text = (key: string): string | undefined => {
    const value = wrapper[key];
    return typeof value === "string" && value ? value : undefined;
  };
  return {
    asOf: text("as_of"),
    lastErrorAt: text("last_error_at"),
    isFinal: typeof wrapper.is_final === "boolean" ? wrapper.is_final : undefined,
  };
}

/**
 * Reads `feature.multivariate_options[].default_percentage_allocation`, added by
 * upstream's ExperimentFeatureSerializer. Opt-in because option order must be
 * confirmed against a live results payload before it can drive a verdict.
 */
export function configuredShares(response: unknown): number[] | undefined {
  const root = asRecord(response);
  if (!root) return undefined;
  const feature = asRecord(root.feature ?? root);
  const options = feature?.multivariate_options;
  if (!Array.isArray(options) || options.length < 2) return undefined;

  const allocations = options.map((option) => {
    const record = asRecord(option);
    const value = record ? Number(record.default_percentage_allocation) : NaN;
    return Number.isFinite(value) && value >= 0 ? value : NaN;
  });
  if (allocations.some((value) => !Number.isFinite(value))) return undefined;

  const total = allocations.reduce((sum, value) => sum + value, 0);
  if (total <= 0) return undefined;
  return allocations.map((value) => value / total);
}

export interface ExposureReport {
  perVariant: Record<string, number>;
  excluded: number;
  buckets: number;
  asOf?: string;
}

export function unwrapExposures(response: unknown): unknown {
  const root = asRecord(response);
  if (!root) return response;
  const wrapper = asRecord(root.exposures);
  if (wrapper && "payload" in wrapper) return wrapper.payload;
  if ("payload" in root) return root.payload;
  if (root.exposures !== undefined) return root.exposures;
  return response;
}

export function adaptExposures(payload: unknown): ExposureReport {
  const root = asRecord(payload);
  const timeseries = root ? asRecord(root.timeseries) : null;
  const points = timeseries?.points;
  if (!root || !Array.isArray(points)) {
    const keys = root ? Object.keys(root).join(", ") : "none";
    throw new Error(
      `Unsupported exposures payload. Top-level keys: ${keys}. Please open an issue with these keys.`,
    );
  }

  const perVariant: Record<string, number> = {};
  for (const point of points) {
    const pointRecord = asRecord(point);
    const identities = pointRecord ? asRecord(pointRecord.new_identities) : null;
    if (!identities) continue;
    for (const [variant, count] of Object.entries(identities)) {
      const value = Number(count);
      if (Number.isFinite(value)) {
        perVariant[variant] = (perVariant[variant] ?? 0) + value;
      }
    }
  }
  if (Object.keys(perVariant).length === 0) {
    throw new Error("Unsupported exposures payload: no variant counts found.");
  }

  const excluded = Number(root.excluded_identities ?? 0);
  return {
    perVariant,
    excluded: Number.isFinite(excluded) ? excluded : 0,
    buckets: points.length,
    asOf: typeof root.as_of === "string" ? root.as_of : undefined,
  };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : null;
}

function toVariant(value: unknown): VariantStat | null {
  const record = asRecord(value);
  if (!record) return null;
  const n = Number(record.n ?? record.count ?? record.exposures);
  const conversions = Number(
    record.conversions ?? record.successes ?? record.sum ?? 0,
  );
  const sum = Number(record.sum ?? conversions);
  const sumSquares = Number(record.sumSquares ?? record.sum_squares ?? sum);
  const name = String(record.name ?? record.variant ?? "unknown");
  if (!Number.isFinite(n) || n <= 0) return null;
  return { name, n, sum, sumSquares };
}

/**
 * Adapt an opaque Flagsmith results payload into the audit shape.
 * Unknown shapes fail loudly with their keys rather than guessing numbers.
 */
export function adaptPayload(
  payload: unknown,
  featureName = "experiment",
): AuditInput {
  const root = asRecord(payload);
  if (!root) throw new Error("Flagsmith results payload is not an object.");

  const rawVariants =
    root.variants ?? root.results ?? root.data ?? root.experiments;
  // Upstream ResultsSummary stores variants as a name-keyed map inside metrics[0].
  let candidates: unknown = rawVariants;
  if (!Array.isArray(candidates) && Array.isArray(root.metrics)) {
    const firstMetric = asRecord(root.metrics[0]);
    const named = firstMetric ? asRecord(firstMetric.variants) : null;
    if (named) {
      candidates = Object.entries(named).map(([name, stats]) => ({
        name,
        ...(asRecord(stats) ?? {}),
      }));
    }
  }
  if (!Array.isArray(candidates)) {
    throw new Error(
      `Unsupported Flagsmith results payload. Top-level keys: ${Object.keys(root).join(", ")}. Please open an issue with these keys.`,
    );
  }

  const variants = candidates
    .map(toVariant)
    .filter((variant): variant is VariantStat => variant !== null);
  if (variants.length < 2) {
    throw new Error(
      "Unsupported Flagsmith results payload: fewer than two readable variants.",
    );
  }

  const expectedShares = Array.isArray(root.expectedShares)
    ? (root.expectedShares as unknown[]).map(Number)
    : undefined;

  return {
    featureName: String(root.featureName ?? featureName),
    variants,
    quarantined: Number(root.quarantined ?? root.quarantined_count ?? 0),
    expectedShares,
    upstreamSrm:
      typeof root.srm_p_value === "number" && Number.isFinite(root.srm_p_value)
        ? root.srm_p_value
        : undefined,
    asOf: root.as_of ? String(root.as_of) : undefined,
  };
}
