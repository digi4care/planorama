# Planorama documentation

Planorama is a skill for coding agents that moves a "grilling" design interview onto a
local browser page. The current monorepo layout, installation, usage, and server commands
are in the [root README](../README.md).

## Current

- [harness-event-stream.md](harness-event-stream.md) — Harness Event Stream (HES), the
  language-neutral stdout protocol between the page server and the agent harness;
  citations verified against the current `skill/server.mjs` and `website/src/routes/`.
- [design.md](design.md), [visualize-design.md](visualize-design.md), and
  [importance-and-ratings-design.md](importance-and-ratings-design.md) (with
  `importance-and-ratings-visual.html`) — product design documents for the shipped page.
- [github-actions-rebuild-design.md](github-actions-rebuild-design.md) (with
  `github-actions-rebuild-visual.html`) — CI design notes.
- [demo.gif](demo.gif) — recorded demo used by the root README.

## Historical / exploratory

Preserved unchanged as evidence and decision history from the pre-monorepo workspace and
the Deno-port exploration. These are **not** current contracts: the shipped implementation
is Node/SvelteKit/adapter-node, and the long-term framework/runtime choice remains open
(Deno remains a candidate). Each document carries a status banner saying so.

- [handoff.md](handoff.md) — fresh-session handoff from the Deno-port workspace.
- [product-roadmap.md](product-roadmap.md) — confirmed product direction (Brainstorm,
  Planning, Guided Questions); its "port to Deno first" sequencing is superseded by events.
- [architecture-and-migration.md](architecture-and-migration.md) — Deno port analysis and
  proposed module map.
- [current-behavior.md](current-behavior.md) — behavior baseline of the pre-SvelteKit,
  dependency-free Node app; conceptually still descriptive, but its file/line citations
  target the old source.
- [software-archaeology-and-porting-method.md](software-archaeology-and-porting-method.md) —
  the evidence-guided RUP+V-model rebuild method; the project's reference method for future
  port/rebuild work.
- [reverse-engineering/grill-with-ui/](reverse-engineering/grill-with-ui/) — as-is source
  snapshots (`snapshots/`), the superseded no-framework rebuild specification
  (`rebuild-specification.md`), and the dogfood rebuild decision record
  (`work-in-progress/grill-with-ui-dogfood-01/`).
