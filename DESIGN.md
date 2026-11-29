---
name: ToggleTruth Console
colors:
  primary: "#2548D8"
  on-primary: "#F1EEE6"
  background: "#F1EEE6"
  surface: "#F7F5EF"
  surface-raised: "#FFFFFF"
  on-background: "#101312"
  on-surface: "#101312"
  muted: "#5C5F5B"
  border: "#CFC9BB"
  border-strong: "#9C968A"
  ring: "#2548D8"
  success: "#2E6B4F"
  warning: "#8A5A17"
  danger: "#A3352B"
  night: "#0B1731"
  on-night: "#E7ECF8"
typography:
  display: "'Fira Sans', 'Adwaita Sans', system-ui, sans-serif"
  body: "'Fira Sans', 'Adwaita Sans', system-ui, sans-serif"
  mono: "'FiraCode Nerd Font Mono', 'DejaVu Sans Mono', ui-monospace, monospace"
  step-0: "0.75rem"
  step-1: "0.9375rem"
  step-2: "1.25rem"
  step-3: "2.75rem"
  step-4: "7.5rem"
spacing:
  1: "4px"
  2: "8px"
  3: "12px"
  4: "16px"
  6: "24px"
  8: "32px"
  12: "48px"
  16: "64px"
  24: "96px"
rounded:
  knob: "2px"
  small: "2px"
  medium: "4px"
  large: "6px"
components:
  button-primary: { background: "{colors.primary}", color: "{colors.on-primary}", radius: "{rounded.small}" }
  button-primary-hover: { background: "#1B37A8", color: "{colors.on-primary}" }
  button-secondary: { background: "{colors.surface}", color: "{colors.on-background}", border: "{colors.border-strong}" }
  input: { background: "{colors.surface-raised}", color: "{colors.on-background}", border: "{colors.border}" }
  input-error: { border: "{colors.danger}" }
  specimen: { background: "{colors.surface}", border: "{colors.border-strong}" }
  index-row: { border-bottom: "{colors.border}" }
  verdict-good: { color: "{colors.success}" }
  verdict-bad: { color: "{colors.danger}" }
  verdict-warn: { color: "{colors.warning}" }
---

## Overview

Audience: an engineer who needs to decide whether a self-hosted Flagsmith
experiment is safe to act on. Primary task: run `check`, read the verdict and its
reasons, inspect exposures, and estimate traffic before the next test.

The surface must read as **editorial, exact, unhurried**. Primary direction:
**Minimalist / editorial** — hierarchy comes from type size, thin rules and
whitespace, not from stacked cards. One deliberate borrow from a technical
portfolio reference: framed specimen panels and a numbered index, kept because an
audit tool's output is an artifact worth framing, not a card to decorate.

The model's default prior (cream ground, serif display, terracotta) is partly the
reference's own language here, so it is used with a hard grotesque display face, a
single cobalt accent and no serif. Generic developer-console tropes — dark navy
gradient, glow, emoji, equal three-card rows — stay rejected.

## Signature Element

A **verdict instrument**: a framed specimen panel to the right of the hero, with a
three-state gauge (INVALID / INCONCLUSIVE / TRUSTWORTHY), a tick rule and a live
readout of the last audit. It is the project's own equivalent of a reference
diagram: it shows the tool's judgement as a physical instrument, not a badge.

## Colors

60/30/10 discipline: 60% paper `#F1EEE6`, 30% warm white and pale surfaces
(`#F7F5EF`, `#FFFFFF`), 10% cobalt `#2548D8` on the accent dot, the active index,
the verdict marker and links. Ink is near-black `#101312`; muted copy `#5C5F5B`.
The dark closing band uses `#0B1731` with `#E7ECF8` text and never appears mid-page.
Semantic colors are deep green, ochre and brick red, each used once per meaning.
Body text on paper is ≥ 7:1; muted copy on paper ≥ 4.5:1. Focus uses `ring`.
No gradients, no glow, no colored shadows.

## Typography

Two families. Display and body use Fira Sans at 700 for the oversized headline with
`-0.055em` tracking and 0.95 line-height; the reference's custom display face is
not installed locally, so the closest available grotesque is used rather than a
web font dependency. FiraCode Mono carries labels, metadata, numbers and CLI
output with `font-variant-numeric: tabular-nums`. Scale: step-0 12px caption,
step-1 15px body, step-2 20px subhead, step-3 44px section title, step-4
`clamp(64px, 10.5vw, 120px)` hero. Body line-height 1.6; display 0.95.

## Layout

The seven axes, each with its reason from the subject:

1. **Skeleton** — offset asymmetric split: oversized type left, framed specimen
   right. An audit result is a single object that deserves a frame.
2. **First screen** — oversized type with an accent dot and a mono status line;
   no stock image. The product is a judgement, not a scene.
3. **Section boundary** — thin rule, then a change of ground and large vertical
   space. Distinct commands should read as distinct chapters.
4. **Image placement** — no photographs; inline CSS/SVG instrument panels only.
   Invented imagery would misrepresent a read-only tool.
5. **Signature moment** — the live verdict instrument, with a number and a
   three-state gauge drawn from real CLI output.
6. **Density** — sparse hero and method prose; dense numbered index and ledger.
7. **Screen corners** — wordmark left, mono nav right, bordered version tag;
   dark navy closing band with a two-column index.

Base unit 8px, container `max-width: 1240px`, gutters 32px (16px on phone).
The document owns scrolling; sticky header uses `scroll-padding-top: 76px`.

## Elevation & Depth

No shadows. Depth comes from paper → warm white → white steps and 1px hairlines.
The specimen panel is the only double-ruled surface. Corner ticks on specimen
panels are drawn with border segments, not decorative images.

## Shapes

One radius knob: 2px. Small = 2px (inputs, buttons), medium = 4px (panels), large
= 6px (outer shell). Most elements are square; corners are not a styling system
here.

## Components

Every interactive primitive has default, hover, focus-visible, active, disabled,
loading, error and empty states; state changes go through tokens above.

- **Button primary** — Run check; cobalt fill, paper label, :active translate 1px.
  Pending label stays focusable with `aria-disabled`.
- **Button secondary** — bordered paper button with mono hover underline.
- **Input / select** — visible label above, help below, `aria-describedby`.
- **Index row** — numbered mono index, project-style title, one-line description,
  trailing arrow; separated by a hairline, never boxed.
- **Specimen panel** — framed figure with caption row and corner ticks; holds
  the verdict instrument or exposure figure.
- **Verdict** — oversized mono word in good/warn/bad token, with ledger rows.
- **Code block** — raw CLI output in mono with language label and copy control.
- **Empty / loading / error** — empty state includes a demo action; loading uses
  ruled skeleton lines; error names the cause and the next step.

## Motion & Interaction

Durations: 120ms hover, 180ms disclosure, 240ms reveal/easing
`cubic-bezier(0.23, 1, 0.32, 1)`. Only `transform` and `opacity` animate.
One-off section reveals use `IntersectionObserver`; scroll progress uses CSS
`animation-timeline: scroll(root)` with a static rule fallback. Index rows move
2px on hover, buttons press 1px on active. No bounce, marquee, parallax, blur or
infinite loops. `prefers-reduced-motion: reduce` removes all of it.

## Do's and Don'ts

- Keep the type hierarchy doing the work; do not box every group.
- Keep one accent at ~10%; do not flood the page with cobalt.
- Show only real CLI numbers; no invented statistics or vanity metrics.
- Do not reuse the reference's name, portrait, illustrations, pin art, diagrams,
  section names or copy. The reference is a calibration, not a source to trace.
- No gradients, glow, glass blur, emoji icons, serif headings, Inter, or filler
  words such as "seamless", "elevate", "next-gen".
- One primary action per view; label code output and keep copy available.

## Accessibility Constraints & Accepted Debt

Keyboard path covers every control in DOM order; focus ring is 2px `ring` with
2px offset; targets ≥ 24×24 CSS px and primary buttons ≥ 44px high. Results are
announced through a polite live region; errors focus the first invalid field.
Sticky header never covers focus thanks to `scroll-padding-top`. Reduced motion
is honored. Accepted debt: Fira Sans is not bundled, so machines without it fall
back to system-ui; this keeps the project dependency-free. No screen-reader pass
was recorded in the contract; that remains observed QA, not a claim.

## Research Log

- Live reference `https://langersword.in/` was opened in a browser at 1440x900 and
  scanned at five scroll positions. Extracted: body `#F1EEE6`, ink `#101312`,
  dominant accent `#2548D8`, a heavy grotesque display at 700 with tight negative
  tracking, mono micro-labels, hairline rules, numbered index rows, framed figure
  panels with corner ticks, and a dark navy closing band. Its names, artwork,
  portrait and copy were deliberately discarded.
- `omh-frontend/references/reference-token-extraction.md` — skeleton and motion
  borrowed; colour and type borrowed too because the user asked to match the
  reference; brand content was not.
- `omh-frontend/references/editorial-layout.md` — seven axes named above; at
  least three differ from the previous dark, panel-based console.
- `omh-frontend/references/taste-foundations.md` — editorial direction named and
  the no-serif-on-dashboard rule overridden by the user's explicit reference.
- `omh-frontend/references/screenshot-loop.md` — 1440/768/375 capture loop.
- `cli-web-consoles` — CLI adapter boundary, form guard and browser-pass rules.
- `omh design data --kind palette/font/ux --context dev-tool` (earlier lane) —
  kept the "error names action and next step" and progress-past-one-second rules.
- Skipped: Figma extraction (not a Figma link), image assets (no existing project
  imagery and none needed), chart styling (no chart in this release).
