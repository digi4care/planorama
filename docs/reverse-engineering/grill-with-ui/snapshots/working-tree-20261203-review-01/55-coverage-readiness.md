
# Coverage & readiness reports

Report A is an evidence-bounded as-is coverage report: its counts describe the explicit inventory,
using current source, test-source reads, and documentation as evidence (no tests were executed).
Report B is a separate readiness assessment combining approved user constraints, reserved decisions,
and analysis conclusions; it is not a set of source facts or implementation requirements. Neither
report claims implementation readiness from as-is coverage alone.

## Report A — bounded inventory coverage

Coverage is claimed only against this explicit inventory (the areas this snapshot set out to map),
not against the repository at large. "Unresolved" names the unknowns in 60 that live in that area.

| Inventory area | Scope | Rows | Unresolved |
|---|---|---|---|
| CLI & startup | 7 subcommands, flags, session selection | 20 CLI table; E01–E07, E43; test pins :506-533 (sessions), :554-569 (pending), :535-552 (`new --intent`) | 0 |
| HTTP routes & security | **8 route entries** (7 named routes + 1 catch-all 404), guards | 20 route table (CT-4 points here); E08–E16, E45 | 1 (U9) |
| Patch & merge | mergeOne/applyPatch/clean/validators | 30 CT-1/CT-2; E17–E25; test pins :617-670, :672-687, :689-716, :717-783, :784-800 (null-delete), :802-811, stdin/`--file` pins :1008-1046 | 1 (U8) |
| Events & listening | event contract, wait/pending, listener | 30 CT-3; E26–E28 | 3 (U1, U2, U6) |
| Page/UI | 8 enumerated UI flows (40) — **selected top-level groupings**; page.e2e sub-scenarios are subrows of them, and the enumeration is **not** proof that every DOM action is a separate flow | 40 flows; E29–E36, E44 | 0 |
| Markdown | esc/formatInline/md/isSafeUrl | 30 CT-5; E32 | 1 (U7) |
| Drawing rules | visual-brief authoring rules | 30; E38 | 1 (U5) |
| Docs & CI | README/SKILL.md/workflows | 20, 30, 50 F | 2 (U3, U4 — evidence rows E41, E42) |
| Repo hygiene | LICENSE, workflows, floorplan (unused) | 00 manifest, 05 | 0 |
| **Total** | 9 areas | — | **9 unknowns (U1–U9)** |

**U-ID → area crosswalk.** The "unresolved" counts above count distinct bounded inventory items
(U-IDs) — one per unknown, each counted in exactly one area (its primary home in 60). They are
**not** a row count of this table, and no equivalence with any other count (area rows, E-rows,
test pins) is implied — the column sums to exactly 9 (U1–U9) by construction, with no double
counting. Absolute completeness is not claimed; coverage is bounded to this inventory:

| U-ID | Primary area | Also touches |
|---|---|---|
| U1 | Events & listening | Agent operating contract |
| U2 | Events & listening | Agent operating contract |
| U3 | Docs & CI | — |
| U4 | Docs & CI | — |
| U5 | Drawing rules | — |
| U6 | Events & listening | Agent operating contract (Wait-mode turn/polling only) |
| U7 | Markdown | — |
| U8 | Patch & merge | CLI & startup |
| U9 | HTTP routes & security | — |

Review-correction history is maintained in 75: cycles 1–7 reconciled through v8, cycle 8 into
v9, cycle 9 into v10, cycle 10 into v11, cycle 11 into v12, cycle 12 into v13, cycle 13 into
v14, cycle 14 into v15, cycle 15 into v16, cycle 16 into v17, cycle 17 into v18, and cycle 18 into
v19; cycle 19 on v19 was partial (blind-reader and test-source only); cycle 20 on v20 reconciled
into v21. This is draft history, not a source or completeness claim. Current test-source gaps are flagged inline in 50
(E02, E04, E05, E06, E07, E08, E09, E12, E14, E16, E17, E18, E19, E20, E21, E22, E24, E25, E26,
E27, E28, E31, E32, E33, E35, E36, E43, E44, E45); E45's 413 tests apply only to requests that
pass earlier Host/LAN-token/Origin guards; no test checks persisted theme after an oversized
`/theme` 413 (`server.test.mjs:281-284`). `server.test.mjs:121-138` separately covers unchanged theme
after invalid-theme 400 and foreign-Origin 403, not after 413. The 2 s socket-close sub-detail is
source-only. Every Report A category count reconciles exactly with the named inventory above (per
crosswalk); coverage is bounded to that inventory, no completeness percentage is claimed, and no
test execution is implied. V21's three-role review completed on 2026-12-04; user sign-off remains pending.


## Report B — rebuild readiness

**Not assessed / blocked.** User direction fixes two things for the initial rebuild: the feature
cap at the **current grill-with-ui capability set — no net-new features for the initial rebuild** —
and the **runtime: the current Node.js (≥ 20) runtime is fixed, and no runtime port is in scope
absent separate user authorization**. Architecture and UI may change. Framework/packaging choices
and per-feature keep/change/replace/drop dispositions are **unapproved** (reserved decisions, 60).
**Test-source evidence in 50 does not mean a test passed** — no test was executed; CI configs are
present, not run results.

**Status rule (applied uniformly to every row):**

- **not assessed** — no approved target acceptance criteria exist for the area. This holds for
  **all nine** areas, because no target-specific acceptance criteria or per-feature dispositions
  are approved.
- **blocked** — the area is not assessed **and** at least one named reserved decision (RD-1
  target/platform/framework/packaging, RD-2 per-feature dispositions, RD-4 storage location) gates
  it. "not assessed" without a gating reserved decision is not used below: every area is in fact
  gated, so every row reads "not assessed / blocked" with its gating decision named. There is no
  separate weaker "not assessed" state in this table — that distinction is exactly what the rule
  above defines.

| Scope area | Readiness | Gating reserved decision |
|---|---|---|
| CLI parity | not assessed / blocked | packaging unapproved (RD-1) |
| HTTP API parity | not assessed / blocked | per-feature dispositions unapproved (RD-2) |
| State schema & validation | not assessed / blocked | per-feature dispositions unapproved (RD-2) |
| Event vocabulary | not assessed / blocked | per-feature dispositions unapproved (RD-2) |
| Page/UI | not assessed / blocked | per-feature dispositions unapproved (RD-2) — UI may change; no target design approved |
| Visual lifecycle | not assessed / blocked | per-feature dispositions unapproved (RD-2) |
| Listening modes | not assessed / blocked | target/platform/framework/packaging decision unapproved (RD-1); U1/U6 remain separate harness-behavior evidence unknowns |
| LAN/token security | not assessed / blocked | per-feature dispositions unapproved (RD-2) |
| Persistence layout | not assessed / blocked | storage location reserved (RD-4) |

**Overall rebuild readiness: not assessed / blocked.** It stays that way until the user approves
target-specific acceptance criteria, the RD-1 target/platform/framework/packaging decisions, the
RD-4 storage location, and the per-feature keep/change/replace/drop dispositions — those decisions
are user-owned (60), and no as-is coverage in Report A substitutes for them. The runtime is **not**
among the open decisions: it is fixed at the current Node.js (≥ 20) runtime by user direction.

