# 60 — Open questions, discrepancies, and reserved decisions

Everything this snapshot deliberately does **not** settle. Nothing here is
resolved by the archive; each item names who owns the decision. Claim IDs
refer to [50-evidence-matrix.md](50-evidence-matrix.md).

## Open unknowns (evidence gaps)

| # | Unknown | Why it matters | Status |
|---|---|---|---|
| U1 | GitHub CI outcome for the current tree (C23) | Local matrices inspected; no run observed; dirty worktree has no CI record | Unknown — not checked, not run |
| U2 | Uncommitted `--monitor` tests in `test/server.test.mjs` (C3) | They assert new, uncommitted behavior; never executed in this mapping | Unverified — **no tests were run** |
| U3 | Portability/correctness of the implicit `stdoutIsRead()` pipe heuristic (C18) | Wrong listener detection changes agent-visible behavior across runtimes/OSes | Unknown — heuristic observed, contract unproven |
| U4 | Renderer parity beyond the 24 pinned inputs (C21) | SPA and `markdown.mjs` differ textually; untested inputs could drift | Unknown |
| U5 | Whether `finished` is set by the CLI or by external convention (C30) | Affects session lifecycle modeling for a rebuild | Unknown — setter not traced |
| U6 | Consequences of shallow action validation (C10) | Malformed actions may pass `validateState`; failure surface unexercised | Unknown |

## Recorded discrepancies (not fixed; source docs left untouched)

| # | Discrepancy | Evidence | Disposition |
|---|---|---|---|
| D1 | `../grill-with-ui/README.md` command synopsis omits `--intent` and `--monitor`, both present in source | C26 | Recorded; README unchanged (out of scope to edit source repo) |
| D2 | Planorama `README.md`, `docs/handoff.md`, `docs/product-roadmap.md` still describe a Deno behavior-preserving port as the chosen direction, while current user intent is a conceptual, target-neutral rebuild after mapping | C27 | Recorded; docs unchanged (archive never rewrites existing docs) |
| D3 | Beads read-only history conflicts: P2 `planorama-71w` current text says Go, older summaries/docs say Deno; P3 has Go/Deno revisions; P5 remains open | C28 | Recorded; Beads not modified; resolution is a user decision |
| D4 | CBM index predates the current dirty worktree (`indexed_at=2026-12-02T16:55:59Z`) | C25 | Reported as stale navigation only; no reindex performed |

## Reserved user decisions (User decision — none made here)

1. **Runtime / framework / paradigm / packaging** for the rebuild. Existing
   records conflict (D2, D3: Deno vs Go); current user intent is target-neutral
   until mapping is signed off. No runtime is selected by this snapshot.
2. **Per-feature disposition** (keep / change / replace / drop) for every
   capability in [20-capabilities-use-cases.md](20-capabilities-use-cases.md).
3. **Net-new features.** Initial rebuild scope is the current capability set
   with no additions; any addition is a new user decision, not implied by the
   map.
4. **Session storage location** in any rebuild (e.g., `GRILL_HOME` vs
   project-local) — raised in `docs/handoff.md:26` (seed), still open.
5. **Snapshot acceptance.** This archive's user sign-off is **pending**;
   archiving was authorized, acceptance of the map as rebuild baseline was not.

## Explicitly not done in this run

- No tests, builds, or CI runs executed.
- No source code, existing docs, Beads data, CI files, Floorplan output, or
  skill files modified.
- No optional review lenses applied (see
  [70-lens-reviews.md](70-lens-reviews.md)).
- No diffs or secrets from the dirty worktree copied; dirty *status* only is
  recorded in [00-index.md](00-index.md).
