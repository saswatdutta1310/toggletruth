---
name: ToggleTruth Console
colors:
  primary: "#62D5B0"
  on-primary: "#07110E"
  background: "#0C1114"
  surface: "#111A1E"
  surface-raised: "#162126"
  on-background: "#E7F0ED"
  on-surface: "#E7F0ED"
  muted: "#8FA6A2"
  border: "#26343A"
  border-strong: "#3C5258"
  ring: "#62D5B0"
  success: "#62D5B0"
  warning: "#E7B45A"
  danger: "#F27C73"
typography:
  display: "'Fira Sans', 'Adwaita Sans', system-ui, sans-serif"
  body: "'Fira Sans', 'Adwaita Sans', system-ui, sans-serif"
  mono: "'FiraCode Nerd Font Mono', 'DejaVu Sans Mono', ui-monospace, monospace"
  step-0: "0.6875rem"
  step-1: "0.875rem"
  step-2: "1.125rem"
  step-3: "1.75rem"
  step-4: "2.75rem"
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
  knob: "0px"
  small: "0px"
  medium: "2px"
  large: "4px"
components:
  button-primary: { background: "{colors.primary}", color: "{colors.on-primary}", radius: "{rounded.small}" }
  button-primary-hover: { background: "#7CE2C1", color: "{colors.on-primary}" }
  button-secondary: { background: "transparent", color: "{colors.on-background}", border: "{colors.border-strong}" }
  input: { background: "{colors.surface-raised}", color: "{colors.on-background}", border: "{colors.border}" }
  input-error: { border: "{colors.danger}" }
  panel: { background: "{colors.surface}", border: "{colors.border}" }
  verdict-good: { color: "{colors.success}" }
  verdict-bad: { color: "{colors.danger}" }
  verdict-warn: { color: "{colors.warning}" }
---

## Overview

Audience: an engineer running self-hosted Flagsmith experiments who needs a fast,
unambiguous answer before shipping. Primary task: enter an environment and
experiment id, run `check`, read the verdict and reasons, inspect exposures, and
estimate traffic.

The surface must read as **instrumental, dense, calm**. Primary direction:
**Operational** — a measurement device, not a portfolio. Hierarchy comes from
surface steps, hairline rules and a single mint signal color, not from oversized
editorial type. The previous reference-driven cream/blue editorial language is
deliberately discarded: no specimen frames, no corner ticks, no numbered index
rows, no dark navy footer, no giant headline.

The model's default editorial prior is explicitly rejected here: cream grounds wash
out status color and serif display faces fight tabular figures. Generic AI tropes —
purple, gradient glow, emoji icons, Inter, three equal cards — are also rejected.

## Signature Element

A **signal trace**: a horizontal rail in the overview and result panel with three
labelled states — INVALID, INCONCLUSIVE, TRUSTWORTHY — and a marker that moves to
the state returned by the CLI. It is the product's decision instrument: one glance
tells you where the result landed. It replaces the vertical spine and the framed
gauge; neither is borrowed from another site.

## Colors

60/30/10 discipline: 60% graphite `#0C1114`, 30% two surface steps `#111A1E` and
`#162126`, 10% mint `#62D5B0` reserved for the active signal, primary action and
focus. Text is `#E7F0ED`; secondary copy `#8FA6A2`. Semantic warning `#E7B45A` and
danger `#F27C73` appear only on ledger rows and verdict text. Focus uses `ring`.
No gradients, glow, glass blur or colored shadows. Body text on canvas ≥ 7:1;
muted copy on surfaces ≥ 4.5:1.

## Typography

Two families. Fira Sans carries headings and body at 600/400 with modest negative
tracking; FiraCode Mono carries every label, identifier, number and CLI line with
`font-variant-numeric: tabular-nums`. Scale: step-0 11px for mono metadata,
step-1 14px body, step-2 18px subhead, step-3 28px section title, step-4 44px page
title. No type above 44px. Body line-height 1.6, display 1.15.

## Layout

The seven axes, each with its reason from the subject:

1. **Skeleton** — left index rail plus a main stage. An operator tool needs a
   permanent orientation rail, not a marketing hero.
2. **First screen** — compact title, one sentence of purpose and a live signal
   readout. The user came to run a command, not to read a story.
3. **Section boundary** — 1px rules and surface-step bands. Each command is a
   distinct control surface.
4. **Image placement** — no photographs; the only graphic is the CSS signal trace
   drawn from real verdict state.
5. **Signature moment** — the signal trace marker landing on a verdict.
6. **Density** — dense and tabular throughout, with one larger result line.
7. **Screen corners** — wordmark in the rail, connection state top-right, transport
   anchors in the top bar; footer is one thin status strip, not a link directory.

Base unit 8px, container `max-width: 1320px`, gutters 24px (16px on phone). The
document owns scrolling; sticky header uses `scroll-padding-top: 64px`.

## Elevation & Depth

No shadows. Depth comes from three flat surface steps and 1px hairlines. The result
panel is raised one step because it is the current object of attention. No corner
ticks, decorative frames or double borders.

## Shapes

One radius knob: 0px. Controls are square; only the outer status pill may use 4px
where a browser-styled element needs it. Sharp corners are part of the instrument
language, not an omission.

## Components

Every interactive primitive has default, hover, focus-visible, active, disabled,
loading, error and empty states; state changes go through tokens above.

- **Button primary** — Run check; mint fill, dark label, :active translate 1px.
  Pending label stays focusable with `aria-disabled`.
- **Button secondary** — transparent with border-strong, mint on hover.
- **Input** — visible label above, help below, `aria-describedby`; error state uses
  danger border plus text, never color alone.
- **Rail link** — mono label, left accent bar only on the active section.
- **Signal trace** — three state segments and a 2px marker; idle, pass, warn and
  fail are all real states.
- **Ledger row** — label, 3px status stroke, tabular value; separated by a rule.
- **Code block** — raw CLI output with language label and copy control.
- **Empty / loading / error** — empty state includes a demo action; loading uses
  ruled skeleton lines; errors name the cause and the next step.

## Motion & Interaction

Durations: 100ms hover, 160ms disclosure, 200ms reveal. Easing
`cubic-bezier(0.2, 0.8, 0.2, 1)`. Only `transform` and `opacity` animate. One-off
reveals use `IntersectionObserver`; scroll progress uses CSS
`animation-timeline: scroll(root)` with a static rule fallback. The signal marker
slides once when a verdict arrives — one interaction, one reason. No bounce,
marquee, parallax, blur, shimmer or infinite loops. `prefers-reduced-motion:
reduce` removes all of it.

## Do's and Don'ts

- Keep one accent at ~10%; do not flood surfaces with mint.
- Show only numbers returned by the CLI; no invented statistics or vanity metrics.
- Do not reuse the earlier reference's paper ground, cobalt, framed figures,
  corner ticks, numbered index rows or oversized headline.
- No gradients, glow, glass, emoji, Inter, serif headings, equal three-card rows
  or filler words such as "seamless", "elevate", "next-gen".
- One primary action per view; label code output and keep copy available.

## Accessibility Constraints & Accepted Debt

Keyboard path covers every control in DOM order; focus ring is 2px `ring` with 2px
offset; targets ≥ 24×24 CSS px and primary buttons ≥ 44px high. Results are
announced through a polite live region; errors focus the first invalid field. The
sticky header never covers focus thanks to `scroll-padding-top`. Reduced motion is
honored. Accepted debt: Fira Sans is not bundled, so machines without it fall back
to system-ui; this keeps the project dependency-free. No screen-reader pass was
recorded in the contract; that remains observed QA, not a claim.

## Research Log

- `cli-web-consoles` — CLI adapter boundary, form guard, security rules and the
  1440/768/375 browser-pass requirement.
- `omh-frontend/references/taste-foundations.md` — operational direction named;
  the model's cream/serif/terracotta prior explicitly rejected after the user said
  the previous result resembled an external site too closely.
- `omh-frontend/references/editorial-layout.md` — seven axes chosen above, all
  changed from the previous editorial build; no image slots because the product is
  a read-only measurement tool.
- `omh-frontend/references/design-system-contract.md` — front matter and section
  order used for this contract; no component code was written before it.
- `omh-frontend/references/scroll-motion-libraries.md` — native path, no scroll
  library for one progress rule and one-off reveals.
- `omh-frontend/references/forms-and-input.md` — labels, timing and error mapping.
- `anti-slop-design` and `design-taste-frontend` (earlier lanes) — banned matrix,
  interaction states and tabular numerals retained.
- `omh design data --kind palette/font/ux --context dev-tool` — dark dev-tool rows
  informed the two surface steps; the palette itself is project-specific mint on
  graphite, not a framework default.
- Skipped: Figma extraction, external visual references (user asked for none),
  image assets, chart styling (no chart in this release).
