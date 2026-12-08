---
name: grill-with-ui
description: Warm, restrained, editorial design system for the grill-with-ui browser app ("The Warm Decision Desk").
colors:
  paper: "light-dark(#f7f4ee, #16130f)"
  panel: "light-dark(#ffffff, #1e1a15)"
  ink: "light-dark(#1f1c18, #ece7dd)"
  ink-muted: "light-dark(#625b51, #b3aa9c)"
  ink-faint: "light-dark(#9a9285, #7d7568)"
  rule: "light-dark(#e6e0d4, #322c24)"
  hover: "light-dark(#efebe3, #2a241d)"
  accent: "light-dark(#9a3a26, #d9d1c3)"
  accent-soft: "light-dark(#fbefeb, #2c2720)"
  accent-line: "light-dark(#e7c9c0, #4a4238)"
  ok: "light-dark(#3d6b4a, #7fb08d)"
  ok-soft: "light-dark(#e3eee5, #1f2b22)"
  ok-deep: "light-dark(#2f5a3b, #6ea07c)"
  ok-pulse: "light-dark(#7fb08d, #a9d6b6)"
  stage: "light-dark(#b8791f, #d9a441)"
  stage-soft: "light-dark(#f8ecd2, #2e2616)"
  stage-line: "light-dark(#ecd6ae, #4a3a1c)"
  warn-soft: "light-dark(#fbe9e4, #38211b)"
  on-fill: "light-dark(#ffffff, #16130f)"
  careful: "light-dark(#9a3a26, #e0785c)"
  careful-soft: "light-dark(#fbefeb, #38211b)"
  careful-line: "light-dark(#e7c9c0, #5a2e24)"
  taste: "light-dark(#5d4a86, #b4a2e0)"
  taste-soft: "light-dark(#f1edf7, #251f33)"
  taste-line: "light-dark(#d6cde6, #3d3352)"
  check-ink: "light-dark(#7f5413, #e0b45a)"
  skim-ink: "light-dark(#625b51, #b3aa9c)"
  chip-green-bg: "light-dark(#e3eee5, #1f2b22)"
  chip-green-ink: "light-dark(#2f5a3b, #8fc29d)"
  chip-green-line: "light-dark(#c7dccb, #2f4a36)"
  chip-amber-bg: "light-dark(#f8ecd2, #2e2616)"
  chip-amber-ink: "light-dark(#7f5413, #e0b45a)"
  chip-amber-line: "light-dark(#ead3a2, #4a3a1c)"
  chip-red-bg: "light-dark(#fbe4dd, #38211b)"
  chip-red-ink: "light-dark(#9a3a26, #ec8b72)"
  chip-red-line: "light-dark(#f0c7bb, #5a2e24)"
typography:
  display:
    fontFamily: "\"Iowan Old Style\", Charter, Georgia, serif"
    fontSize: "30px"
    fontWeight: 500
    lineHeight: 1.15
  title:
    fontFamily: "\"Iowan Old Style\", Charter, Georgia, serif"
    fontSize: "20px"
    fontWeight: 500
  body:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Helvetica, Arial, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Helvetica, Arial, sans-serif"
    fontSize: "13px"
    fontWeight: 500
rounded:
  sm: "6px"
  md: "8px"
components:
  button:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "9px 14px"
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-fill}"
    rounded: "{rounded.md}"
    padding: "9px 14px"
  textarea:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "10px 12px"
---

# Design System: grill-with-ui

<!-- impeccable:design-map -->
Full archive: `.impeccable/design-full.md` (read a section when you need its detail)

## Overview

**Creative North Star: "The Warm Decision Desk"**

A grilling interview whose questions live on a local browser page instead of the terminal: every question visible, each with its recommendation, answerable individually, with a per-question discussion thread that keeps the whole session's context. The visual system is warm, restrained, and editorial — warm paper and ink surfaces, serif headings over a system sans body, and a single terracotta accent used sparingly. Light and dark themes share the same structure; dark mode moves to charcoal/brown surfaces with a quieter neutral accent. Status is carried by green (answered/ok), amber (staged/waiting), and red (decide carefully / poor rating) in addition to text, never by color alone.

**Key Characteristics:**

- Warm paper/ink palette with restrained terracotta, sage, and amber accents.
- Serif headings (`Iowan Old Style`/`Charter`/`Georgia`) over a platform sans body.
- Flat, tonal depth: no decorative shadows; surfaces separate by tone and 1px rules.
- Restrained, familiar, native-feeling controls (8px radius, 1px borders).
- System/Light/Dark theme control with persisted preference.
- Reduced-motion safe: progress indicators fade rather than freeze.

## Colors

The palette is warm paper and ink, with terracotta as the primary accent, sage green for success/answered, and amber for staged/waiting. In dark mode the accent becomes a quiet neutral off-white and red is reserved for "decide carefully" or poor ratings.

### Primary

- **Terracotta Accent** (light-dark(#9a3a26, #d9d1c3)): Primary accent for links, selected question nav, recommendation borders, and primary actions. Used sparingly; its rarity is the point.

### Secondary

- **Sage Green** (light-dark(#3d6b4a, #7fb08d)): Answered/success state, chosen options, pro-list markers.

### Tertiary

- **Amber Stage** (light-dark(#b8791f, #d9a441)): Staged answers, pending sends, updated recommendations, and waiting status.

### Neutral

- **Warm Paper** (light-dark(#f7f4ee, #16130f)): Page background.
- **Panel White** (light-dark(#ffffff, #1e1a15)): Cards, inputs, panels.
- **Ink** (light-dark(#1f1c18, #ece7dd)): Primary text.
- **Ink Muted** (light-dark(#625b51, #b3aa9c)): Secondary text.
- **Ink Faint** (light-dark(#9a9285, #7d7568)): Tertiary text, disabled.
- **Rule** (light-dark(#e6e0d4, #322c24)): 1px borders and dividers.
- **Hover** (light-dark(#efebe3, #2a241d)): Hover surface.

### Status and importance

- **Careful Red** (light-dark(#9a3a26, #e0785c)): "Decide carefully" importance and poor ratings; never moves with the accent.
- **Taste Purple** (light-dark(#5d4a86, #b4a2e0)): "Your call" importance.
- **Check Amber** (light-dark(#7f5413, #e0b45a)): "Check" importance chip.
- **Skim Neutral** (light-dark(#625b51, #b3aa9c)): "Skim" importance.

### Named Rules

**The One Voice Rule.** The primary accent is used on ≤10% of any given screen. Its rarity is the point.

**The Dark-Accent Rule.** In dark mode the accent becomes a neutral off-white, so red means only "decide carefully" or a poor rating.

### Semantic state color roles (AA repair, app.css)

New/changed tokens preserve the warm palette; roles split so decorative fills and readable text no longer share a token:

- `--ink-3` darkened/lightened to `light-dark(#6b6359, #948c81)` for small text (metadata, disabled reason text).
- `--disabled-fill` `light-dark(#7a7268, #7d7568)` for disabled control fills only (split from `--ink-3`).
- `--stage-text` `light-dark(#7f5413, #d9a441)` readable amber text role; `--stage` stays bright for fills/dots/borders/progress.
- `--ok-pulse` darkened light mapping `light-dark(#4f7f5f, #a9d6b6)` for animated fills.
- `--control-border` `light-dark(#8a8375, #7a7369)` for actionable control boundaries; `--rule` stays decorative divider.

**AA audit boundary:** only Planorama-owned rendered adjacent token pairs in light/dark (system resolves to these) are in scope. Generated content in `#visual-frame` is external/unverified and excluded. Decorative dividers/chip/importance outline lines excluded where not a control/state boundary. Final scoped QA (delta verification, not a wholesale rerun): `pnpm -C website check` passed (exit 0, 1.319s; 23 formatted, 51 linted, no warnings/errors); 162/162 scoped CSS token comparisons pass (102 text + 60 indicators), combining the prior 161 passing pairs with a fresh calculation of the corrected `.crumb .upd` pair (light 6.60:1, dark 7.69:1). Evidence is stylesheet-token calculation in explicit light/dark only; no browser/runtime, system-theme rendering, rendered-pixel, or generated `#visual-frame` contrast was checked. This is not a claim of complete WCAG conformance or of broader responsive/interaction criteria.

## Typography

**Display Font:** "Iowan Old Style", Charter, Georgia, serif
**Body Font:** -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif

**Character:** Serif headings feel editorial and considered; the platform sans body keeps controls familiar and native-feeling. No web fonts are shipped; the stack is system-only.

### Hierarchy

- **Display** (500, 30px, 1.15): Question titles (`.card h2`).
- **Title** (500, 20px): Page/header title (`header h1`).
- **Body** (400, 15px, 1.5): Default body text and prose.
- **Label** (500, 13px): Buttons, nav labels, chips, metadata.

### Named Rules

**The System-Stack Rule.** Fonts are system-only; no network requests and no binary font files.

## Accessibility

**Contrast target (WCAG 2.2 AA):** normal text 4.5:1; large text 3:1 (SC 1.4.3). Meaningful UI components and state indicators 3:1 against adjacent colors (SC 1.4.11). Focus appearance must remain clearly visible (SC 2.4.11/2.4.13 intent). System/Light/Dark checked independently; system resolves to light or dark mappings.

**Audit scope:** Planorama-owned rendered adjacent token pairs only (light/dark). Generated content in `#visual-frame` is outside the token audit and remains unverified. Decorative dividers/chip/importance outline lines excluded where not a control/state boundary. Final scoped QA (delta verification, not a wholesale rerun): `pnpm -C website check` passed (exit 0, 1.319s; 23 formatted, 51 linted, no warnings/errors); 162/162 scoped CSS token comparisons pass (102 text + 60 indicators), combining the prior 161 passing pairs with a fresh calculation of the corrected `.crumb .upd` pair (light 6.60:1, dark 7.69:1). Evidence is stylesheet-token calculation in explicit light/dark only; no browser/runtime, system-theme rendering, rendered-pixel, or generated `#visual-frame` contrast was checked. Not a claim of complete WCAG conformance or of broader responsive/interaction criteria.

**System-font-only constraint preserved** (see Typography).

## Layout

Three-column desktop grid (260px navigation / flexible question / 33vw discussion) in a 100vh layout, with a shared header and a sticky action footer. Below 760px the three panes stack into a single scrolling page and the action bar sticks to the bottom. Tablets (768px+) keep three columns. Container max width for question cards is 680px. Breakpoint evidence: 760px (mobile stack), 768px (tablet keeps columns).

## Elevation & Depth

Flat by default. No decorative shadows anywhere. Depth is conveyed by tonal layering (paper vs. panel surfaces) and 1px rules (`--rule`). The only motion is functional: a progress bar and status spinners, which fade rather than freeze under `prefers-reduced-motion`.

### Named Rules

**The Flat-By-Default Rule.** Surfaces are flat at rest. No box-shadows are used for decoration or elevation.

## Shapes

Restrained, familiar form language: 8px radius on buttons, inputs, and cards; 6px on smaller chips and popovers; circular (50%) dots and marks. 1px solid borders in `--rule`. No clipping or unusual silhouettes.

## Components

### Buttons

- **Shape:** 8px radius, 1px border.
- **Primary:** accent background, on-fill text, 9px 14px padding.
- **Secondary/Ghost:** panel background, ink text, rule border; hover darkens border to ink-faint.
- **Disabled:** ink-faint fill, white text, default cursor.

### Textarea / Inputs

- **Style:** panel background, rule border, 8px radius, 10px 12px padding, 14px text.
- **Focus:** border shifts to ink-faint; no glow or shadow.

### Cards / Containers

- **Corner Style:** 8px radius.
- **Background:** panel.
- **Shadow Strategy:** none (see Elevation & Depth).
- **Border:** 1px rule where needed.
- **Internal Padding:** 20px 22px for panels.

### Chips

- **Style:** 6px radius, tinted background + matching ink + line border (green/amber/red variants).
- **State:** color-coded by status; always accompanied by text.

### Navigation

- **Style:** 13px labels, round markers, selected item tinted with accent; hover uses hover surface.

### Question Option

- **Shape:** 8px radius card with 1px rule border; recommended option gets accent border; chosen gets ok (sage) treatment.

### State cues (non-color is primary; color secondary)

| State | Required non-color cue | Color/token (secondary) |
|---|---|---|
| Focus | Visible ring/outline + shape; persists until blur | `--accent` (light) / neutral accent (dark) or `--ink` |
| Disabled | Native disabled + muted styling + reason text (`#send-why`/title) | `--disabled-fill`, `--ink-3` |
| Selected/current | Container tint + text/state label + glyph | `--accent-soft` + accent text; chosen `--ok-soft`/`--ok` + check |
| Staged | Explicit "staged" text mark/line + footer summary | amber `--stage`/`--stage-soft`/`--stage-line` |
| Pending/sent | Explicit "Sent"/"waiting"/"sending" text + spinner glyph | amber `--stage`/`--stage-text` |
| Error/blocked | Explicit reason text (banner/`#send-why`); disabled where gated | `--warn-soft`, `--careful`/ink |

Color is never the sole cue: every meaning carried by green/amber/red/accent tint must also be conveyed by text label, icon/glyph, border/shape, position, or explicit status sentence.

## Do's and Don'ts

### Do:

- **Do** use warm paper/ink surfaces and the terracotta accent sparingly.
- **Do** keep controls at 8px radius with 1px rule borders.
- **Do** carry status in text plus color (green/amber/red).
- **Do** honor `prefers-reduced-motion` by fading progress indicators.
- **Do** keep fonts to the system stack only.

### Don't:

- **Don't** add decorative shadows or elevation.
- **Don't** introduce a new accent color or a cool/neutral palette.
- **Don't** rely on color alone for status.
- **Don't** ship web fonts or binary font files.
- **Don't** invent components that don't exist in the codebase.