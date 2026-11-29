---
name: ToggleTruth Console
colors:
  primary: "#E8A33D"
  on-primary: "#12100E"
  background: "#12100E"
  surface: "#1A1714"
  surface-raised: "#211D19"
  on-background: "#EDE6DA"
  on-surface: "#EDE6DA"
  muted: "#A29684"
  border: "#332E28"
  border-strong: "#4A4238"
  ring: "#E8A33D"
  success: "#8FAF7E"
  warning: "#E8A33D"
  danger: "#E06456"
  chart-1: "#E8A33D"
  chart-2: "#9BB7C4"
typography:
  display: "'Fira Sans', 'Adwaita Sans', system-ui, sans-serif"
  body: "'Fira Sans', 'Adwaita Sans', system-ui, sans-serif"
  mono: "'FiraCode Nerd Font Mono', 'DejaVu Sans Mono', ui-monospace, monospace"
  step-0: "0.8125rem"
  step-1: "0.9375rem"
  step-2: "1.125rem"
  step-3: "1.75rem"
  step-4: "2.375rem"
spacing:
  1: "4px"
  2: "8px"
  3: "12px"
  4: "16px"
  6: "24px"
  8: "32px"
  12: "48px"
  16: "64px"
rounded:
  knob: "4px"
  small: "4px"
  medium: "8px"
  large: "12px"
components:
  button-primary: { background: "{colors.primary}", color: "{colors.on-primary}", radius: "{rounded.small}" }
  button-primary-hover: { background: "#F1B258", color: "{colors.on-primary}" }
  button-secondary: { background: "{colors.surface}", color: "{colors.on-surface}", border: "{colors.border-strong}" }
  input: { background: "{colors.background}", color: "{colors.on-background}", border: "{colors.border}" }
  input-error: { border: "{colors.danger}" }
  panel: { background: "{colors.surface}", border: "{colors.border}" }
  verdict-good: { color: "{colors.success}" }
  verdict-bad: { color: "{colors.danger}" }
  verdict-warn: { color: "{colors.warning}" }
---

## Overview

The audience is an engineer running self-hosted Flagsmith experiments who needs to
know whether a result is safe to act on. The primary task is: enter an environment
and experiment id, run the integrity check, read the verdict and its reasons, then
optionally inspect exposures or run a traffic preflight.

The surface must read as **sober, legible, precise**. Primary taste direction:
**Operational** — density serves the task, native controls, restrained color. One
deliberate borrow: the warm dark shell of the "Terminal Amber" dev-tool reference,
kept because this tool sits next to a terminal and CLI all day. The model's default
editorial prior (cream grounds, serif display, clay accents) is rejected here: it
washes out status color and spends width that tabular data needs.

## Signature Element

A **verdict spine**: a narrow vertical rail beside the result that shows the three
verdict states as ticks, with the active state marked by a short amber rule. Under
it, a four-row integrity ledger — freshness, sample ratio, quarantine, interval —
uses a 2px status stroke instead of badges. This is product-specific: the tool's
job is a pass/fail judgement, so the judgement gets the strongest visual anchor on
the page. No template supplies that element.

## Colors

60/30/10 discipline: 60% warm near-black canvas (`#12100E`), 30% raised surfaces
(`#1A1714`, `#211D19`), 10% amber (`#E8A33D`) reserved for the active control, the
verdict marker and scroll progress. Muted bone `#A29684` carries secondary copy.
Semantic colors are used once per meaning: success `#8FAF7E`, warning `#E8A33D`,
danger `#E06456`. Focus uses its own token (`ring`) so it stays visible on amber
buttons. Body text on canvas is ≥ 7:1; muted text on surfaces ≥ 4.5:1. No gradient,
no glow, no colored shadow.

## Typography

Two families: Fira Sans for display and body, FiraCode Mono for identifiers,
numbers, CLI output and code. No Inter, no serif. Scale: step-0 13px for metadata,
step-1 15px body, step-2 18px subhead, step-3 28px section title, step-4 38px page
title. Headings tracking −0.02em; body line-height 1.6; every numeric cell uses
`font-variant-numeric: tabular-nums` and `font-family: {typography.mono}`.

## Layout

8px spatial rhythm, 4px only for hairline gaps inside controls. Container
`max-width: 1180px`, centered with 24px gutters. The main workspace is an
asymmetric grid: 7fr audit column / 5fr method column at ≥ 1024px; a single column
below 768px. Order on mobile: connection, actions, verdict, method, demo. The
document owns scrolling; no nested page scroll container. Sticky header uses
`scroll-padding-top: 72px` so focus is never hidden under it.

## Elevation & Depth

No box shadows. Depth comes from two surface steps and 1px hairline borders. The
only raised element is the result panel (`surface-raised`), because it is the
current object of attention.

## Shapes

One radius knob: 4px. Small = 4px (inputs, buttons), medium = 8px (panels), large
= 12px (outer shell only). Inner radius never exceeds outer radius minus padding.
Corners stay square on the integrity ledger rows because they are separated by
rules, not boxes.

## Components

Every interactive primitive has default, hover, focus-visible, active, disabled,
loading, error and empty treatments; state changes happen through tokens above.

- **Button primary** — Run check; amber fill, near-black label; :active translates
  down 1px, pending label reads "Checking…" and stays focusable via `aria-disabled`.
- **Button secondary** — Exposures, preflight, demo; transparent with border-strong.
- **Input / select** — visible label above, help text below, `aria-describedby`,
  `:user-invalid` and JS error state use `border-danger` plus text, never color alone.
- **Panel** — bordered surface with a small caption row; no icon grid filler.
- **Verdict** — large mono word in good/warn/bad token; reasons as a plain list.
- **Integrity ledger** — four rows, each with label, status stroke and value.
- **Code block** — raw CLI output in mono with a language label and a copy control.
- **Empty / loading / error states** — the workspace starts with a real empty
  state containing a "Run the demo" action; loading shows a skeleton matching the
  result layout; errors name the failure and the next step in the result panel.

## Motion & Interaction

Durations: 120ms for hover/focus, 180ms for disclosure, 240ms for panel entry.
Easing: `cubic-bezier(0.23, 1, 0.32, 1)`. Only `transform` and `opacity` animate.
One-off section reveals use `IntersectionObserver` (no scroll listener). Scroll
progress uses CSS `animation-timeline: scroll(root)` where supported, with a static
1px rule as fallback. No bounce, marquee, parallax, blur or infinite loops — motion
reports state and causality only. `prefers-reduced-motion: reduce` removes all
transitions, reveals and the progress animation.

## Do's and Don'ts

- Use one accent at 10% budget; do not flood surfaces with amber.
- Show real numbers from the CLI only; no invented demo statistics on the shell.
- Keep the verdict spine and ledger visible; they carry the product's decision.
- Do not add purple/blue gradients, glow, glass blur, emoji icons, Inter, serif
  headings, equal three-card rows, decorative blobs or startup copy ("seamless",
  "elevate", "next-gen").
- Do not duplicate the same control in two places; one Run check per view.
- Label code output; keep copy available.

## Accessibility Constraints & Accepted Debt

Keyboard path covers every control in DOM order; focus ring is 2px `ring` with 2px
offset; pointer targets are at least 24×24 CSS px and the primary button at least
44px high. Results are announced through a polite live region; errors focus the
first invalid field. Sticky header never covers a focused element thanks to
`scroll-padding-top`. Reduced motion is honored. Accepted debt: Fira Sans is not
bundled, so machines without it fall back to system-ui; this keeps the project at
zero runtime and font dependencies. No screen-reader pass was recorded in the
contract; that stays an observed QA item, not a claim.

## Research Log

- `omh design data --kind palette --context dev-tool` — two dark dev-tool rows;
  took the warm "Terminal Amber" surface logic, rejected its violet secondary.
- `omh design data --kind font --context dev-tool` — took the mono-for-data idea,
  rejected the Inter Duo row because Inter is a model default and this project has
  Fira Sans available locally.
- `omh design data --kind ux --context dev-tool` — took "confirm only irreversible
  actions", "error names action then next step" and "progress past one second".
- `anti-slop-design` — took the banned matrix and the single-source-of-metric rule.
- `design-taste-frontend` — took the anti-center, no-glow, no-emoji and state-cycle
  rules; skipped its React/Tailwind/Framer stack because this repo is dependency-free.
- `omh-frontend/references/taste-foundations.md` — named the operational direction
  and rejected the default editorial prior.
- `omh-frontend/references/screenshot-loop.md` — set the 1440/768/375 capture loop.
- `omh-frontend/references/scroll-motion-libraries.md` — native path chosen; no
  scroll library needed for one progress bar and one-off reveals.
- Skipped: Figma/Stitch token extraction (no supplied visual reference), chart
  styling (no chart in the first release).
