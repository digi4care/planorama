# Evidence-Guided Software Archaeology and Rebuild Method

> **Status: reference method, point-in-time context.** The method below remains the
> project's reference for reverse-engineering and rebuild work. Statements written when "no
> runtime, framework, or packaging was selected yet" describe that moment; since then the
> app has been rebuilt on Node/SvelteKit/adapter-node. The long-term framework/runtime
> choice remains open and Deno remains a candidate.

A tailored working method for reverse-engineering the entire current
application to understand its workflows, data, integration boundaries, and
behavior; deciding — with the user — what the rebuilt product should keep,
change, replace, or drop; and then rebuilding the desired product in a
suitable framework, using that framework's idioms. It combines a RUP-style
iterative lifecycle with V-model verification traceability.

**"Port" does not mean 1:1.** In this method, porting is *not* copying the
existing implementation, reproducing its incidental behavior, or assuming
automatic behavioral parity. The current Node application is reverse
engineered to produce an **evidence baseline** — a factual record of what
exists and how it behaves — not a blanket acceptance oracle. What the new
product must do is decided by the user through explicit gates; only
behavior and contracts the user explicitly accepts as required survive as
binding requirements.

**What this is and is not.** This is a *tailored* method assembled for this
project. It borrows the four-phase iterative lifecycle shape from the
Rational Unified Process (Inception, Elaboration, Construction, Transition)
and the left/right traceability pairing from the V-model, but it claims **no
formal RUP compliance and no compliance with any standard** (ISO/IEC/IEEE or
otherwise). Where a practice is omitted, simplified, or renamed, that is a
deliberate tailoring decision, not an oversight. This document is the
corrected **process**; it is not an approved product specification, and it
selects no framework, runtime, or packaging.

## 1. Repositories and source of truth

- **Handoff repository (this repo):** `planorama/` — documentation, planning
  records, and the Beads tracker. It contains no implementation.
- **Source repository:** the sibling checkout `../grill-with-ui/` (cited
  from inside `docs/` as `../../grill-with-ui/`). All implementation facts
  come from there.
- The name `grill-with-ui` is a historical folder name retained only for
  source traceability; the product name is **Planorama**.

**Re-verify before relying.** Existing documents and tracker records in this
repository may be stale or mutually conflicting. The current implementation
is a **dependency-free Node ESM application** (`.mjs` files, no
`package.json`, Node builtins only) — Node is the current runtime of the old
app, not a selected target. Before any future implementation work:

1. Record the source repository's current revision (`git -C ../grill-with-ui rev-parse HEAD`)
   and worktree state (`git -C ../grill-with-ui status`).
2. Confirm cited files still exist and contracts still hold in the source —
   never assume a doc snapshot remains accurate.
3. Treat line numbers in older docs as hints, not stable identifiers; cite
   paths and symbol names instead.

## 2. Target is not selected: runtime, framework, and packaging are separate decisions

No target runtime, framework, or packaging/bundling approach has been
selected. These are **separate decisions**, made independently, and none is
implied by the others:

- **Runtime.** Node is the runtime of the current implementation. Deno
  remains an eligible candidate; it is **not ruled out** and **not
  selected**.
- **Framework.** The rebuild will use a suitable framework and its native
  idioms; which framework (if any beyond the runtime's own facilities) is
  an open decision. The target architecture is designed **framework-natively
  for the chosen stack** — it is not a transliteration of the current
  Node module layout.
- **Packaging/bundling.** How the rebuilt product is bundled, distributed,
  and run is its own decision, independent of runtime and framework.

The project's existing records conflict on these axes and predate this
corrected scope:

- The handoff docs (`README.md`, `docs/handoff.md`,
  `docs/architecture-and-migration.md`, `docs/product-roadmap.md`) record
  **Deno** as the chosen runtime for a behavior-preserving first port.
- Beads records `planorama-4v4` ("Define migration sequence, risks, and
  rollback"), `planorama-71w` ("Design behavior-preserving Go rewrite"), and
  `planorama-326` ("Create V-model traceability and verification plan")
  describe a user-selected **Go standard-library rewrite** that superseded
  the Deno target.

These conflicts are recorded here deliberately and are **not resolved by
this document**. Rules:

- **Current-state (as-is) reconstruction is target-neutral** and may proceed
  regardless of these conflicts.
- **Target-dependent work stops.** No architecture, migration plan, or
  implementation slice that depends on runtime, framework, or packaging may
  proceed until the user decides. An agent must never silently harmonize,
  pick, or "update" the conflicting records, and must not reconcile Beads
  as a side effect of reconstruction work.

## 3. Method overview

Three stages, in order. Stages are separated by human gates; an agent never
passes a gate.

| Stage | RUP phase(s) | Goal | Exit gate (human decision) |
|---|---|---|---|
| 1. As-is reconstruction | Inception + Elaboration | Evidence-backed, target-neutral baseline of the whole current app: workflows, data, integration boundaries, behavior | `BASELINE` |
| 2. Scope classification and target decision | Elaboration (continued) | User classifies discovered behavior/contracts (keep / change / replace / drop); user decides runtime, framework, packaging; target architecture and verification plan designed framework-natively | `SCOPE-CLASSIFIED`; then `ARCHITECTURE-BASELINE` (when triggered) |
| 3. Rebuild and verification | Construction + Transition | Iterative rebuild of the approved product in the chosen framework; release when in scope | `ITERATION-VERIFIED` per iteration; `RELEASE-ACCEPTED` when release is in scope; `ASSURANCE-REVIEW` conditionally |

**Gates are human decisions.** The agent prepares the evidence package for a
gate and presents it; only the user passes or rejects the gate. A gate never
passed by the agent is never assumed to be passed.

## 4. Stage 1 — As-is reconstruction (target-neutral)

The whole current application is reconstructed: every workflow, data store,
integration boundary, and externally observable behavior. The purpose is
**understanding**, producing an evidence baseline the user can make scope
decisions from.

### 4.1 Evidence classes — discovered fact vs desired requirement

Every claim in the baseline is labeled with exactly one class:

- **Source fact** — read directly from source at a recorded revision.
- **Tested behavior** — demonstrated by an existing, executed test; cite the
  test file and command.
- **Runtime observation** — observed by running the system; record the
  command and environment.
- **Inference** — derived from evidence but not directly demonstrated;
  state the derivation.
- **Recommendation** — proposed direction; not a fact about the system.
- **Open question** — unresolved; names what is missing and who decides.

Discovered facts, inferences, and recommendations describe the **old**
system. They are never silently promoted to requirements for the new
product. Desired requirements enter only through the Stage 2 classification
gate (§5.1) or a later explicit user decision, and are recorded as decisions,
distinct from the discovered facts they derive from.

### 4.2 Discovery workflow (tools in order of trust)

1. **Codebase MCP (structural discovery).** Confirm index freshness and
   coverage first (`index_status`, `check_index_coverage` — re-index the
   source repo if stale). Then use `search_graph` for symbols,
   `trace_path` / `query_graph` for relationships and multi-hop questions,
   and file outlines / `get_code_snippet` for source. The graph is a
   *map*: it locates and relates code, it does not prove behavior.
2. **Direct source and tests (verification).** Every graph-derived claim
   that enters the baseline must be verified against the actual source
   file and, where applicable, the existing tests. Source beats index.
3. **Floorplan (overview only).** Acceptable for a high-level architecture
   sketch (modules, connections). Never cite Floorplan output as evidence
   for a specific behavior or contract.

### 4.3 Scope inventory

Classify every file in the source repository as production, test,
documentation, or configuration, and confirm none is unexplained. The
reconstruction must cover, for the whole application:

- **CLI commands** — full command surface, arguments, exit codes, stderr
  diagnostics vs stdout protocol output.
- **HTTP routes** — every route, method, auth/security posture, error
  responses.
- **UI flows** — user-visible flows in `page.html` (staging, rendering,
  polling).
- **Persistence and data schemas** — session files, `state.json`,
  `events.jsonl`, atomic-write behavior, `GRILL_HOME` layout.
- **Event and harness protocols** — the JSON/JSONL event contract and the
  Harness Event Stream (see `docs/harness-event-stream.md`). These are
  inventoried as *candidate external integration contracts*; whether any of
  them is a required compatibility surface of the rebuilt product is a user
  decision at the Stage 2 gate, not an automatic consequence of its
  existence today.
- **Process lifecycle** — foreground/detach/monitor modes, signal handling,
  `wait`/`pending` semantics.
- **Security** — route protections, file ownership/permissions, input
  validation, anything environment- or trust-boundary-dependent.
- **Errors** — error paths, diagnostics, exit codes, malformed-input
  behavior.
- **Environment/platform-dependent behavior** — OS assumptions, TTY
  detection, environment variables, runtime-version requirements.

### 4.4 Views and contracts

Use C4-style **context**, **component**, and **data-flow** views as the
standard backbone. Add targeted **sequence**, **state**, or **data-schema**
diagrams only where a specific behavior is otherwise hard to state
precisely — diagrams are evidence presentation, not decoration.

Express behavior as **observable contract tables**: one row per contract
with columns for ID, observable statement, evidence class, source citation
(path + symbol), verifying test or explicit alternate verification/gap,
provenance note (user/product outcome or explicit external contract vs
current implementation detail vs incidental behavior, where distinguishable
from evidence), and status. The provenance note supports — but does not
pre-empt — the user's keep/change/replace/drop classification.

### 4.5 Existing inputs

- `docs/current-behavior.md` — verified behavior baseline of the Node app.
- `docs/harness-event-stream.md` — the HES stdout notification protocol.

These are **inputs and starting evidence, not replacements** for the full
specification this method produces. Re-verify their claims against the
current source revision before importing them into the baseline.

### 4.6 Honest completeness criteria

The `BASELINE` gate may be presented when **all** of the following hold:

- Every in-scope external interface (CLI, HTTP, UI, file formats, event
  stream, process modes) is mapped.
- Every state/data store and every process/environment boundary is mapped.
- Relevant error paths are mapped.
- Every contract has source evidence **plus** either an existing test or an
  explicitly recorded alternate verification or gap.
- Tests are mapped **bidirectionally**: every contract names its verifying
  test(s), and every in-scope test maps to at least one contract.
- No unexplained in-scope file or entrypoint remains.

The baseline must **not** claim that every possible execution path or every
line of code is understood. Unexplored corners are recorded as open
questions or gaps, not silently omitted.

## 5. Stage 2 — Scope classification and target decision

Entered only after `BASELINE`. Nothing in this stage is decided by the
agent; the agent prepares evidence and records user decisions.

### 5.1 Gate `SCOPE-CLASSIFIED` — the user classifies discovered behavior

The baseline describes what the old app *does*. The user then classifies
each discovered behavior and contract as:

- **Keep** — required in the rebuilt product as-is (a compatibility
  requirement).
- **Change** — required, but with modified behavior; the approved change is
  recorded as a requirement.
- **Replace** — the underlying need stands, but the rebuilt product meets it
  differently (typically the framework-native idiom instead of the old
  mechanism).
- **Drop** — not carried into the rebuilt product.

Rules:

- **No agent may classify on the user's behalf.** Classification is a human
  gate decision, presented contract-by-contract (or in user-approved
  groups), and recorded.
- **External contracts are candidates, not obligations.** HES and the other
  CLI/file-format/HTTP/UI behaviors are preserved only where the user
  explicitly accepts them as required compatibility. In particular, HES
  remains a *candidate external integration contract to decide*, not an
  automatic port requirement.
- Until classified, a baseline entry is evidence about the old system and
  carries no obligation for the new one.

### 5.2 Target decisions

After (or alongside) classification, the user decides, as separate
decisions:

- **Runtime** — Node, Deno, or another option; resolves the conflict in §2.
- **Framework** — the suitable framework whose idioms the rebuild will use.
- **Packaging/bundling** — distribution and execution form.

The target architecture and design are then developed **framework-natively**
for the chosen stack: module map, data flow, and boundaries designed in the
idioms of the chosen framework, clearly labeled as **recommendation** until
gated — never a 1:1 mapping of the old implementation.

### 5.3 Verification plan and gate

- V-model traceability and verification plan (see §6), mapping **approved
  requirements and accepted compatibility contracts** to verification.
- Migration sequence, risks, rollback approach.

**Gate `ARCHITECTURE-BASELINE` (when triggered):** required before any
implementation when the target architecture, runtime, framework, or
verification model is being established or changed. The existing review
bead `planorama-eie` (P5) is the current instance of this gate.

## 6. V-model verification links

Verification traces **approved requirements and outcomes** — not raw
baseline entries:

| Left side (specification) | Right side (verification) |
|---|---|
| Approved user/product outcomes and requirements (from `SCOPE-CLASSIFIED` and later decisions) | Acceptance checks against the approved requirement, in the rebuilt product |
| Explicit compatibility contracts the user accepted as "keep" | Contract/regression checks for exactly those contracts — including the existing Node tests where they still express an accepted contract, run against the rebuild |
| Architecture and dataflow design (framework-native) | Integration checks and inspection of source/dependency evidence |
| Module contracts | Unit checks at module boundaries |

Rules:

- **The old app is evidence, not the oracle.** The existing Node
  implementation and its tests are evidence about how the old system
  behaves. They may inform regression checks, but they do **not**
  automatically require the rebuilt product to reproduce all old behavior
  1:1. A Node test binds the rebuild only when the contract it expresses
  was explicitly accepted as compatibility at the classification gate; for
  accepted contracts, keep explicit tests.
- **Tests are not the only evidence.** Inspection, source comparison,
  runtime observation, and review all count, and each requirement names
  which it uses.
- **No new tests are implicitly authorized.** Where new behavior coverage
  is needed, it is proposed explicitly (in the traceability plan or an
  implementation bead) and approved through the normal gate; it is never
  assumed as a side effect of this method.

## 7. Stage 3 — Rebuild and verification (Construction and Transition)

- Work proceeds in **iterations**, each delivering an independently
  verifiable slice of the approved product, built in the idioms of the
  chosen framework.
- Each iteration ends at gate **`ITERATION-VERIFIED`**: the slice's
  approved requirements and accepted compatibility contracts are re-checked
  and the evidence is presented to the user.
- Gate **`RELEASE-ACCEPTED`** applies when a release is in scope; it is a
  user decision on the whole packaged result.
- Gate **`ASSURANCE-REVIEW`** (conditional): triggered when risk, security,
  or external-facing impact warrants an independent review pass beyond the
  iteration checks. Whether it triggers is itself a recorded decision, not
  an agent judgment call made silently.
- The older guardrails in `docs/handoff.md` (preserve CLI, session files,
  event contract, HTTP routes/security, UI staging, both agent wake-up
  paths unless the user approves a change; keep the first slice
  behavior-preserving) encode the **earlier behavior-preserving-port
  framing**. They remain in force only to the extent the user re-confirms
  them through the `SCOPE-CLASSIFIED` gate; they are not blanket
  requirements for the rebuild. Until that gate, treat them as the standing
  default for any work touching the old app, and as open classification
  items for the new one.

## 8. Existing tracker integration — do not duplicate

This method **reuses** the existing Beads records and their
traceability/approval model. Never create a second requirements or evidence
registry.

- **P1 `planorama-hus`** — "Baseline current architecture and behavior
  contracts": the Stage 1 `BASELINE` work item (CBM + Floorplan mapping,
  source verification, discrepancy recording).
- **P3 `planorama-326`** — "Create V-model traceability and verification
  plan": the §6 verification-plan work item.
- **P5 `planorama-eie`** — "Review and baseline the port design": the
  `ARCHITECTURE-BASELINE` gate. A go authorizes decomposition into
  implementation beads (`planorama-zxn`); no code before approval.

**These records predate the corrected scope.** The existing tracker records
(including the P0, P2, and P5 records) and the older handoff docs may encode
older or conflicting choices — a pre-selected Deno or Go target, or a
blanket behavior-preservation goal. This document does **not** reconcile
them, and no agent should reconcile Beads, retitle beads, or select the
target as a side effect of documentation or reconstruction work. All
target-dependent work waits for the user's explicit decision; conflicts are
surfaced to the user, not silently harmonized.

New work items, when approved, are added to this same tracker following its
existing conventions; gate outcomes are recorded there by the user/main
session, not by the executing agent.

## 9. Quick-start checklist for a later session

1. Read `README.md`, `docs/handoff.md`, this document.
2. Check the open target decisions (§2). If your task depends on runtime,
   framework, packaging, or on unclassified behavior and the user has not
   decided: **stop and ask**.
3. Record source revision and worktree state (§1); re-verify any doc claim
   you will rely on.
4. Refresh the Codebase MCP index for `../grill-with-ui/`; check coverage
   before trusting graph results.
5. Work the relevant stage; label every claim with its evidence class
   (§4.1); keep discovered facts, inferences, and decisions distinct;
   prepare the gate package; **the user passes the gate**.
