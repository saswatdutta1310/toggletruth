/**
 * A minimal, read-only "agent" step: turn a feature request into a concrete
 * Flagsmith experiment proposal. Nothing is executed and nothing is written.
 * Commands are emitted only after an explicit human `--approve`.
 */

export interface ProposalInput {
  request: string;
  flag?: string;
  metric?: string;
  variant?: string;
}

export interface Proposal {
  flag: string;
  control: string;
  variant: string;
  metric: string;
  hypothesis: string;
  rollout: string;
  commands: string[];
  approved: boolean;
}

const STOP_WORDS = new Set([
  "test",
  "two",
  "with",
  "that",
  "this",
  "from",
  "into",
  "page",
  "whether",
  "compare",
]);

export function propose(input: ProposalInput, approved: boolean): Proposal {
  const request = input.request.trim();
  if (!request) throw new Error("propose requires --request text");

  const words = request
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 3 && !STOP_WORDS.has(word));

  const flag =
    input.flag ?? `${words.slice(0, 2).join("_") || "feature"}_test`;
  const variant = input.variant ?? "variant_a";
  const metric = input.metric ?? "cta_clicked";

  return {
    flag,
    control: "control",
    variant,
    metric,
    hypothesis: `Testing whether "${request}" improves ${metric}.`,
    rollout: "10% of identities, split 50/50 between control and variant",
    commands: [
      "flagsmith flag list",
      `# create multivariate flag "${flag}" with variations control and "${variant}"`,
      `# create metric "${metric}" — occurrence, higher is better`,
      "# create experiment with the rollout above and this metric as primary",
      "flagsmith api /projects/ --json",
    ],
    approved,
  };
}
