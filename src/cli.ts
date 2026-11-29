import { FlagsmithClient, adaptPayload, unwrapResults, resultsMetadata, configuredShares, experimentFeatureName, unwrapExposures, adaptExposures } from "./client.js";
import { brokenExperiment, fixedExperiment, exposuresPayload } from "./demo.js";
import { preflight, type PreflightInput } from "./preflight.js";
import { propose } from "./propose.js";
import { renderExposures, renderJson, renderPreflight, renderProposal, renderText } from "./report.js";
import { audit, type AuditInput } from "./verdict.js";

export interface CliResult {
  exitCode: number;
  stdout: string;
}

interface Flags {
  [key: string]: string | boolean;
}

function parseFlags(tokens: string[]): Flags {
  const flags: Flags = {};
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (!token.startsWith("--")) continue;
    const key = token.slice(2);
    if (key.includes("=")) {
      const [name, value] = key.split("=", 2);
      flags[name] = value;
    } else if (
      tokens[index + 1] !== undefined &&
      !tokens[index + 1].startsWith("--")
    ) {
      flags[key] = tokens[index + 1];
      index += 1;
    } else {
      flags[key] = true;
    }
  }
  return flags;
}

function stringValue(flags: Flags, key: string): string {
  const value = flags[key];
  return typeof value === "string" ? value : "";
}

function numberValue(flags: Flags, key: string, fallback: number): number {
  const raw = stringValue(flags, key);
  if (!raw) return fallback;
  const value = Number(raw);
  return Number.isFinite(value) ? value : fallback;
}

const HELP = [
  "toggletruth - experiment integrity for self-hosted Flagsmith",
  "",
  "Commands:",
  "  check     audit an experiment",
  "  exposures report per-variant exposure counts and exclusions",
  "  propose   turn a feature request into a gated experiment proposal",
  "  preflight estimate traffic needed before an experiment",
  "",
  "check options:",
  "  --api-url URL        self-hosted Flagsmith API base URL (or FLAGSMITH_API_URL)",
  "  --token TOKEN        master API token, never logged (or FLAGSMITH_TOKEN)",
  "  --environment KEY    environment API key",
  "  --experiment ID      experiment id",
  "  --expected-shares A,B  optional weights, e.g. 0.5,0.5",
  "  --auto-shares        read weights from Flagsmith (opt-in, confirm order live)",
  "  --max-age-hours N    reject results older than N hours (default 24)",
  "  --min-lift PCT       reject a lift below PCT percent as not worth shipping",
  "  --demo               use deterministic fixtures (no network)",
  "  --scenario broken|fixed  demo scenario, default broken",
  "  --json               machine-readable output",
  "",
  "Exit codes: 0 trustworthy, 1 invalid, 2 inconclusive",
].join("\n");

export interface Connection {
  apiUrl: string;
  token: string;
}

export function resolveConnection(
  flags: Flags,
  env: Record<string, string | undefined>,
): Connection {
  return {
    apiUrl: stringValue(flags, "api-url") || env.FLAGSMITH_API_URL || "",
    token: stringValue(flags, "token") || env.FLAGSMITH_TOKEN || "",
  };
}

async function runCheck(flags: Flags): Promise<CliResult> {
  let input: AuditInput;
  let autoShares: number[] | undefined;

  if (flags.demo) {
    input = {
      ...(flags.scenario === "fixed" ? fixedExperiment : brokenExperiment),
    };
  } else {
    const connection = resolveConnection(flags, process.env);
    const apiUrl = connection.apiUrl;
    const token = connection.token;
    const environment = stringValue(flags, "environment");
    const experiment = stringValue(flags, "experiment");
    if (!apiUrl || !token || !environment || !experiment) {
      return {
        exitCode: 2,
        stdout:
          "check requires --environment and --experiment, plus --api-url/--token or FLAGSMITH_API_URL/FLAGSMITH_TOKEN (or use --demo)",
      };
    }
    const client = new FlagsmithClient(apiUrl, token);
    const response = await client.results(environment, experiment);
    input = adaptPayload(unwrapResults(response));
    const metadata = resultsMetadata(response);
    if (metadata.asOf) input.asOf = metadata.asOf;
    if (metadata.lastErrorAt) input.lastErrorAt = metadata.lastErrorAt;
    const detail = await client.experiment(environment, experiment);
    const flagName = experimentFeatureName(detail);
    if (flagName) input.featureName = flagName;
    if (flags["auto-shares"] && !stringValue(flags, "expected-shares")) {
      autoShares = configuredShares(detail);
    }
  }

  const shares = stringValue(flags, "expected-shares");
  if (shares) {
    input.expectedShares = shares.split(",").map(Number);
  } else if (autoShares) {
    input.expectedShares = autoShares;
  }
  const maxAge = stringValue(flags, "max-age-hours");
  if (maxAge) input.maxAgeHours = Number(maxAge);
  const minLift = stringValue(flags, "min-lift");
  if (minLift) input.minLift = Number(minLift) / 100;

  const result = audit(input);
  return {
    exitCode: result.exitCode,
    stdout: flags.json ? renderJson(result) : renderText(result),
  };
}

function runPropose(flags: Flags): CliResult {
  try {
    const proposal = propose(
      {
        request: stringValue(flags, "request"),
        flag: stringValue(flags, "flag") || undefined,
        metric: stringValue(flags, "metric") || undefined,
        variant: stringValue(flags, "variant") || undefined,
      },
      Boolean(flags.approve),
    );
    return {
      exitCode: 0,
      stdout: flags.json
        ? JSON.stringify(proposal, null, 2)
        : renderProposal(proposal),
    };
  } catch (error) {
    return {
      exitCode: 2,
      stdout: error instanceof Error ? error.message : String(error),
    };
  }
}

async function runExposures(flags: Flags): Promise<CliResult> {
  let payload: unknown;
  if (flags.demo) {
    payload = exposuresPayload;
  } else {
    const connection = resolveConnection(flags, process.env);
    const environment = stringValue(flags, "environment");
    const experiment = stringValue(flags, "experiment");
    if (!connection.apiUrl || !connection.token || !environment || !experiment) {
      return {
        exitCode: 2,
        stdout:
          "exposures requires --environment and --experiment, plus --api-url/--token or FLAGSMITH_API_URL/FLAGSMITH_TOKEN (or use --demo)",
      };
    }
    const client = new FlagsmithClient(connection.apiUrl, connection.token);
    payload = unwrapExposures(
      await client.exposures(environment, experiment),
    );
  }
  const report = adaptExposures(payload);
  return {
    exitCode: 0,
    stdout: flags.json ? JSON.stringify(report, null, 2) : renderExposures(report),
  };
}

function runPreflight(flags: Flags): CliResult {
  const input: PreflightInput = {
    baseline: numberValue(flags, "baseline", 0.05),
    mde: numberValue(flags, "mde", 0.1),
    trafficPerDay: numberValue(flags, "traffic", 400),
    daysUntil: numberValue(flags, "days-until", 2),
  };
  try {
    return {
      exitCode: 0,
      stdout: renderPreflight(input, preflight(input)),
    };
  } catch (error) {
    return {
      exitCode: 2,
      stdout: error instanceof Error ? error.message : String(error),
    };
  }
}

export async function run(argv: string[]): Promise<CliResult> {
  const command = argv[0] ?? "help";
  const flags = parseFlags(argv.slice(1));
  try {
    if (command === "check") return await runCheck(flags);
    if (command === "propose") return runPropose(flags);
    if (command === "exposures") return await runExposures(flags);
    if (command === "preflight") return runPreflight(flags);
    return { exitCode: 0, stdout: HELP };
  } catch (error) {
    return {
      exitCode: 1,
      stdout: error instanceof Error ? error.message : String(error),
    };
  }
}
