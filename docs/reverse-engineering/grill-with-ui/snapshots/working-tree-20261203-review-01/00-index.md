
# Snapshot index — working-tree-20261203-review-01

## Manifest

| Field | Value |
|---|---|
| Snapshot id | `working-tree-20261203-review-01` |
| Status | Archived replacement snapshot — three-role v21 review complete (2026-12-04); user sign-off pending; archive does not imply acceptance |
| Source repo | `/home/digi4care/projects/reverse-engineering/grill-with-ui` |
| Base revision | `91bf9764bc6f4a3cca203eb4b3b16f02aeafe15b` (branch `main`) |
| Working tree | dirty: `SKILL.md`, `server.mjs`, `test/server.test.mjs` modified; `.beads/` untracked |
| Analysis date | 2026-12-03 |
| Recovery skill | `software-architecture-recovery` (unversioned local skill) |
| Codebase-memory index | 800 nodes / 2627 edges, indexed_at 2026-12-02T16:55:59Z — **stale** relative to the dirty tree; used for orientation only, all load-bearing claims verified against source |
| Floorplan | `floorplan/` present in the source repo (`architecture.json`, `recent-work.json`, `serve.mjs`, `index.html`, …) — **available, not used; overview-only if reused — never behavior evidence** |
| CI | workflow files (`ci.yml`, `e2e.yml`, `static.yml`) read, **not executed** |
| Beads | read-only; no writes |
| Test execution | none — all test references are source reads |

## Artifact map

| File | Content |
|---|---|
| `00-index.md` | this manifest, coverage statement, open gaps |
| `05-project-profile.md` | stack, layout, persistence roots, seed audit |
| `10-system-context.md` | actors, external systems, C4 context, trust boundaries |
| `20-capabilities.md` | CLI surface, session selection, stdout shapes, HTTP API, capabilities, use cases, UI summary |
| `30-architecture-data-contracts.md` | containers, modules, data lifecycle, contracts CT-1..CT-6, listener liveness contract, agent operating contract (SKILL.md summary), drawing rules (visual-brief.md summary) |
| `40-workflows.md` | timing constants, workflows W1–W10, UI flows, state diagrams, failure table |
| `50-evidence-matrix.md` | evidence items E01–E45 with status and linkage |
| `55-coverage-readiness.md` | Report A (bounded inventory coverage) and Report B (rebuild readiness) |
| `60-open-questions.md` | unknowns U1–U9, decision points D1–D5, reserved decisions |
| `70-lens-reviews.md` | lens-pass status (none performed; optional step) |
| `75-independent-reviews.md` | review-cycle record, reconciliation summaries, sign-off state |

## Honest bounded coverage

This is a descriptive as-is map of the working tree at the base revision plus the named dirty files.
Coverage is bounded to: `server.mjs` (810 lines, read in full across targeted ranges), `page.html`
(882 lines, read in full across targeted ranges), `markdown.mjs` (read in full), `SKILL.md` (read in
full), `visual-brief.md` (read in full), `README.md` (read), test files (`server.test.mjs` 1285 lines,
`markdown.test.mjs`, `page-markdown-parity.test.mjs`, and the four standalone e2e scripts
`page.e2e.mjs`, `manual-visual.e2e.mjs`, `subagent-toggle.e2e.mjs`, `listener.e2e.mjs` — read
selectively for claim verification), and `.github/workflows/` (read). Report A in
`55-coverage-readiness.md` defines its inventory explicitly and claims coverage only against that
inventory. Rebuild readiness is **not assessed**; nothing here is implementation-ready (see
`55-coverage-readiness.md` Report B and `60-open-questions.md`).

**Evidence labels and scope.** Source-behavior claims are as-is facts, not implementation
requirements. User-approved constraints and analysis conclusions are identified separately.
Report A maps a bounded inventory against source, test-source, and documentation evidence; Report B
combines approved constraints, reserved decisions, and readiness assessment, not source facts.

## Review outcomes

Independent review cycles are distinguished (full record in `75-independent-reviews.md`):

1. **First independent review cycle (on v1)** — three roles (source review, test-traceability
   review, blind-reader review) — **complete**; findings reconciled into v2.
2. **Second independent review cycle (on v2)** — same three roles — **complete**; findings
   reconciled into v3.
3. **Third independent review cycle (on v3)** — same three roles — **complete**; findings
   reconciled into v4.
4. **Fourth independent review cycle (on v4)** — same three roles — **complete**; findings
   reconciled into v5.
5. **Fifth independent review cycle (on v5)** — same three roles — **complete**; findings
   reconciled into v6. v5 is superseded.
6. **Sixth independent review cycle (on v6)** — same three roles — **complete**; findings
   reconciled into v7. v6 is superseded.
7. **Seventh independent review cycle (on v7)** — source review (SourceV7Review), test-source
   review (TestSourceV7Review), blind-reader review (BlindV7Review) — **complete**; findings
   reconciled into v8. v7 is superseded.
8. **Eighth independent review cycle (on v8)** — source review (SourceV8Review), test-source
   review (TestSourceV8Review), blind-reader review (BlindV8Review) — **complete**; findings
   reconciled into v9. v8 is superseded.
9. **Ninth cycle (on v9)** — blind-reader review (BlindV9Review), source-inventory review
   (SourceV9ReviewFallback; QA substitution after original reviewer quota failure), and test-source
   review (TestSourceV9Review) — **complete**; reconciled into v10. v9 superseded.
10. **Tenth cycle (on v10)** — blind-reader, source-inventory, and test-source reviews (QA) —
    **complete**; reconciled into v11. v10 superseded.
11. **Eleventh cycle (on v11)** — blind-reader, source-inventory, and test-source reviews (QA) —
    **complete**; reconciled into v12. v11 superseded.
12. **Twelfth cycle (on v12)** — blind-reader, source-inventory, and test-source reviews (QA) —
    **complete**; reconciled into v13. v12 superseded.
13. **Thirteenth cycle (on v13)** — blind-reader, source-inventory, and test-source reviews (QA) —
    **complete**; reconciled into v14. v13 superseded.
14. **Fourteenth cycle (on v14)** — blind-reader, source-inventory, and test-source reviews (QA) —
    **complete**; reconciled into v15. v14 superseded.
15. **Fifteenth cycle (on v15)** — blind-reader (BlindV15Review), source-inventory
    (SourceV15Review), and test-source (TestSourceV15Review) reviews — **complete**; findings
    reconciled into v16. v15 superseded.
16. **Sixteenth cycle (on v16)** — blind-reader (BlindV16QAReview; QA quota fallback),
    source-inventory (SourceV16Review; QA), and test-source (TestSourceV16Review; QA) reviews —
    **complete**; the E45 test-source gap is reconciled into v17. v16 superseded.
17. **Seventeenth cycle (on v17)** — blind-reader (BlindV17Review; QA), source-inventory
    (SourceV17Review; QA), and test-source (TestSourceV17Review; QA) reviews — **complete**;
    E45 guard qualification, E35 test references, and the static.yml dependency guard are
    reconciled into v18. v17 superseded.
18. **Eighteenth cycle (on v18)** — blind-reader (BlindV18QA; QA fallback after reviewer quota failure),
    source-inventory (SourceV18; QA), and test-source (TestSourceV18; QA) reviews — **complete**;
    findings reconciled into v19. v18 superseded.
19. **Nineteenth cycle (on v19)** — blind-reader (BlindV19; QA) and test-source (TestSourceV19; QA)
    reviews completed; source-inventory review was not completed. No full cycle or reconciliation is
    claimed. v20 was drafted from v19.
20. **Twentieth cycle (on v20)** — blind-reader, source-inventory, and test-source reviews completed
    on 2026-12-04 (QA fallbacks after Content/Engineering/Scout quota failures); findings reconciled
    into v21. v20 superseded.
21. **Twenty-first cycle (on v21)** — blind-reader (BlindV21; QA), source-inventory (SourceV21; QA),
    and test-source (TestSourceV21; QA) reviews — **complete** (2026-12-04); two minor citation
    refinements applied; no material issues found. User sign-off remains pending.


Remaining unknowns are recorded in `60-open-questions.md` (U1–U9) rather than silently filled in.

## Open gaps (carried, not blockers for sign-off review)

1. User sign-off remains pending and distinct from archive authorization.
   The authorized replacement archive was materialized on 2026-12-04 after the v21 three-role
   review at `docs/reverse-engineering/grill-with-ui/snapshots/working-tree-20261203-review-01/`.
   Archiving does not imply acceptance or sign-off; v1–v21 local drafts and the old archived
   snapshot stay preserved unchanged.
2. The codebase-memory index is stale relative to the dirty tree (reindex is out of scope here).
3. Harness-side listening behavior — Monitor subscription/line delivery (U1) and Wait-mode
   turn/polling (U6) — is external to the repo and documented only from `SKILL.md`; it is not
   observable from source.
4. Concurrency behavior of concurrent CLI/serve processes against one session is unexamined (U8).
5. `GET /events` has no observed consumer; external caller unknown (U9).

