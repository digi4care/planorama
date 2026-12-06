# grill-with-ui as-is map — working-tree-20261203

Immutable snapshot of the current (as-is) capability and behavior map of the
`grill-with-ui` application. Produced per the `application-archaeology` skill
archive rules. This snapshot archives the map only; it authorizes no
implementation, no 1:1 port, and no rebuild decisions.

- Source repository: `/home/digi4care/projects/reverse-engineering/grill-with-ui`
  (sibling `../grill-with-ui/` of this repository)
- Source revision: `working-tree-20261203` (base commit
  `91bf9764bc6f4a3cca203eb4b3b16f02aeafe15b`, branch `main`)
- Worktree status: **dirty** — `SKILL.md`, `server.mjs`, `test/server.test.mjs`
  modified; `.beads/` untracked. This snapshot is explicitly
  non-reproducible against a fixed commit; dirty file *status* is recorded
  here, no diffs are copied.
- Analysis date: 2026-12-03
- Skill source revision: `/home/digi4care/.agents/skills/application-archaeology`
  — **unversioned** (no VCS, no semantic version number). Archive is
  non-reproducible against a fixed skill revision; analysis date above stands
  in.
- Scope / non-goals: archive the approved as-is map of the full current app
  (CLI, HTTP server, event stream, UI, renderer parity, lifecycle). Non-goals:
  no implementation, no framework/runtime/packaging selection, no per-feature
  keep/change/replace/drop decisions, no changes to existing docs or source,
  no test execution, no optional review lenses.
- Evidence conventions: every material claim carries a label —
  **Observed** (directly read in current source/tests during this mapping),
  **Inferred** (derived from observed facts, reasoning shown),
  **Unknown** (not established), **Recommendation** (advisory only, not a
  decision), **User decision** (reserved for the user). Claim IDs and full
  sourcing in [50-evidence-matrix.md](50-evidence-matrix.md).
  Source paths below are relative to the source repository root
  (`../grill-with-ui/`); Planorama doc paths are relative to this repository.
- Verification posture: **no tests were run in this mapping.** Historical P3
  results (62/62 unit tests, 4 E2E scripts) are historical only; the current
  uncommitted `--monitor` tests in `test/server.test.mjs` remain unverified.

## Tooling discovery record

| Tool | Role in this run | Readiness / coverage | Gaps |
|---|---|---|---|
| Direct source reading (grep/read) | Primary behavioral evidence | Full read of `server.mjs`, `page.html`, `markdown.mjs`, test files | None for cited claims |
| codebase-memory-mcp (CBM) index | Navigation aid only | 800 nodes / 2627 edges, status ready | `indexed_at=2026-12-02T16:55:59Z`, older than the current dirty tree — **stale**, not used as evidence, no reindex performed |
| Floorplan | — | Not used in this run | — |
| CI matrices (`.github/workflows/`) | Inspected for intended test surface | Matrix files read | Actual GitHub run outcome **unknown**; local run not performed |
| Beads (`.beads/`) | Read-only history | Read | Contents conflict with docs (see 60); not resolved, not modified |

## Artifacts

| File | Purpose |
|---|---|
| [10-system-context.md](10-system-context.md) | Actors, external systems, C4 level 1 |
| [20-capabilities-use-cases.md](20-capabilities-use-cases.md) | CLI entry-point and HTTP route inventory, use cases |
| [30-architecture-data-contracts.md](30-architecture-data-contracts.md) | C4 levels 2–3, modules, state/event/patch contracts, data lifecycle |
| [40-workflows-state-failures.md](40-workflows-state-failures.md) | Sequence/state models, timings, error paths |
| [50-evidence-matrix.md](50-evidence-matrix.md) | Every material claim, label, source, and test citation |
| [60-open-questions-decisions.md](60-open-questions-decisions.md) | Unknowns, discrepancies, reserved user decisions, sign-off |
| [70-lens-reviews.md](70-lens-reviews.md) | Lens review status (none performed) |

## Open gaps / unknowns (summary)

Details in [60-open-questions-decisions.md](60-open-questions-decisions.md):
GitHub CI outcome unknown; uncommitted `--monitor` tests unverified; the
implicit `stdoutIsRead()` pipe heuristic is unproven and runtime-specific;
CBM index is stale; Beads history conflicts with docs on target runtime
(Go vs Deno) and is unresolved by design.

## Lens reviews applied

None. No lens pass was requested or performed for this snapshot; see
[70-lens-reviews.md](70-lens-reviews.md).

## User sign-off

**Pending.** The user authorized archiving this map (2026-12-03); that
authorization is not acceptance of the map's contents as the rebuild baseline.
