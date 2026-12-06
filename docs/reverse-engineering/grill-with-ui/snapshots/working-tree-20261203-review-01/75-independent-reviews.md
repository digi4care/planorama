
# Independent reviews

## Review workflow record — three roles per cycle

| Cycle | Candidate reviewed | Review roles | Status | Reconciliation |
|---|---|---|---|---|
| 1 | v1 | source review (CandidateSourceReview), test traceability (CandidateTestTraceabilityReview), blind-reader review (CandidateBlindReview) | **complete** (2026-12-03) | all findings applied → v2 |
| 2 | v2 | source review, test traceability, blind-reader review (second cycle) | **complete** (2026-12-03) | all findings applied → v3 |
| 3 | v3 | source review (SourceV3Review), test traceability (TestV3Review), blind-reader review (BlindV3Review) | **complete** (2026-12-03) | all findings applied → v4 |
| 4 | v4 | source review, test traceability, blind-reader review (fourth cycle) | **complete** (2026-12-03) | all findings applied → v5 |
| 5 | v5 | source review, test traceability, blind-reader review (fifth cycle) | **complete** (2026-12-03) | all findings applied → v6 |
| 6 | v6 | source review (SourceV6Review), test traceability (TestV6Review), blind-reader review (BlindV6Review) | **complete** (2026-12-03) | all findings applied → v7 |
| 7 | v7 | source review (SourceV7Review), test-source review (TestSourceV7Review), blind-reader review (BlindV7Review) | **complete** (2026-12-03) | all findings applied → v8 |
| 8 | v8 | source review (SourceV8Review), test-source review (TestSourceV8Review), blind-reader review (BlindV8Review) | **complete** (2026-12-03) | findings reconciled in Cycle 8 summary → v9 |
| 9 | v9 | blind-reader review (BlindV9Review), source-inventory review (SourceV9ReviewFallback; QA role substitution), test-source review (TestSourceV9Review) | **complete** (2026-12-03) | findings reconciled in Cycle 9 summary → v10 |
| 10 | v10 | blind-reader review (BlindV10Review; QA), source-inventory review (SourceV10Review; QA), test-source review (TestSourceV10Review; QA) | **complete** (2026-12-03) | findings reconciled in Cycle 10 summary → v11 |
| 11 | v11 | blind-reader review (BlindV11Review; QA), source-inventory review (SourceV11Review; QA), test-source review (TestSourceV11Review; QA) | **complete** (2026-12-03) | findings reconciled in Cycle 11 summary → v12 |
| 12 | v12 | blind-reader review (BlindV12Review; QA), source-inventory review (SourceV12Review; QA), test-source review (TestSourceV12Review; QA) | **complete** (2026-12-03) | findings reconciled in Cycle 12 summary → v13 |
| 13 | v13 | blind-reader review (BlindV13Review; QA), source-inventory review (SourceV13Review; QA), test-source review (TestSourceV13Review; QA) | **complete** (2026-12-03) | findings reconciled in Cycle 13 summary → v14 |
| 14 | v14 | blind-reader review (BlindV14Review; QA), source-inventory review (SourceV14Review; QA), test-source review (TestSourceV14Review; QA) | **complete** (2026-12-03) | findings reconciled in Cycle 14 summary → v15 |
| 15 | v15 | blind-reader review (BlindV15Review; QA), source-inventory review (SourceV15Review; QA), test-source review (TestSourceV15Review; QA) | **complete** (2026-12-03) | findings reconciled in Cycle 15 summary → v16 |
| 16 | v16 | blind-reader review (BlindV16QAReview; QA quota fallback), source-inventory review (SourceV16Review; QA), test-source review (TestSourceV16Review; QA) | **complete** (2026-12-03) | E45 oversized-`/theme` 413 state gap recorded in Cycle 16 summary → v17; later test-source review narrows the gap |
| 17 | v17 | blind-reader review (BlindV17Review; QA), source-inventory review (SourceV17Review; QA), test-source review (TestSourceV17Review; QA) | **complete** (2026-12-03) | E45 guard precedence, E35 test references, and static.yml guard reconciled in Cycle 17 summary → v18 |
| 18 | v18 | blind-reader review (BlindV18QA; QA fallback after reviewer quota failure), source-inventory review (SourceV18; QA), test-source review (TestSourceV18; QA) | **complete** (2026-12-03) | findings reconciled in Cycle 18 summary → v19 |
| 19 | v19 | blind-reader (BlindV19; QA), test-source (TestSourceV19; QA); source-inventory not completed | **partial** | no complete cycle or reconciliation claimed |
| 20 | v20 | blind-reader (BlindV20Fallback; QA), source-inventory (SourceV20QAFallback; QA), test-source (TestSourceV20; QA) | **complete** (2026-12-04; QA fallbacks after lead/scout quota failures) | findings reconciled in Cycle 20 summary → v21 |
| 21 | v21 | blind-reader (BlindV21; QA), source-inventory (SourceV21; QA), test-source (TestSourceV21; QA) | **complete** (2026-12-04) | no material issues; two citation refinements reconciled in v21 |

## Cycle 21 findings reconciled into v21 (summary)

Blind-reader review found no material contradiction in the cycle history or archive/sign-off gate.
Source review found no material mismatch; it recommended citing `SKILL.md:412` for the
project-relative doc path, now included. Test-source review found no material misstatement in E34;
it recommended extending the serving citation through `server.test.mjs:191`, now included.
No tests, builds, runtime, browser, CI, or reindexing were run; test citations remain source evidence.

## Cycle 20 findings reconciled into v21 (summary)

Blind-reader review found the v19 review status was overstated: only blind-reader and test-source
reviews completed; source-inventory did not. The cycle history now records v19 as partial and v21
as awaiting its own review. Archive authorization remains separate from user sign-off.

Source-inventory review corrected four source claims: GRILL_HOME contains global theme/session data,
not project outputs; stdout reader status is an fd-type heuristic, not live-reader detection;
`readEvents` does not validate parsed JSON shape; and visual staleness is an agent-set state flag
rendered by the page, not inferred from changed answers. The system-context boundary, CT-3, and E34
now distinguish source behavior from SKILL.md obligations and inference.

Test-source review found no material misstatement in E04, E05, E34, E45, or the test-count/report
claims. Its stated assertion gaps remain. No tests, builds, runtime, browser, CI, or reindexing
were run; test citations are source evidence only. At that point v21 still required its own three-role
review and no archive had been materialized.

## Cycle 18 findings reconciled into v19 (summary)

The blind QA review found a stale archive-gate sentence in the v4→v5 history that named the v17
review. V19 clarifies that materialization waits for a fresh three-role review of the current
candidate; authorization to archive remains separate from user sign-off.

Source-inventory review found three source precision issues: W3 omitted `firstOpen()`'s last-question
fallback when no question is open; the Finish action carries `subagent` only when a visual exists;
and the 05 Stack citation omitted the static workflow's syntax-check step. V19 corrects the fallback
rule, qualifies Finish, and cites `.github/workflows/static.yml:19-29` with the checked script paths.

Test-source review found E04 lacked its conflict-test citation and overstated the generic stderr
assertion, E05 omitted the separate detached-port collision test while leaving the foreground
collision untested, and E45 overstated the absence of all rejected-theme state assertions. V19 cites
the generic E04 test, distinguishes detached from foreground collision coverage, and narrows the E45
gap to persisted theme state after an oversized-413 `/theme` request. Existing invalid-theme and
foreign-Origin rejection assertions are separately cited. No tests, builds, runtime, browser, CI, or
reindexing were run; test citations are source evidence only. V19 requires its own three-role review;
no archive exists.

## Cycle 17 findings reconciled into v18 (summary)

The v17 blind review found no material issue. Source review found that 413 responses for oversized
`/send` and `/theme` requests are conditional on passing earlier Host/LAN-token and route-specific
Origin guards; a failed guard may return 403 before body reading. V18 qualifies the Trust boundaries
row, workflow failure row, and E45, and adds the guard-order citations.

Test-source review found two omissions: E35 did not cite the existing open-question defer staging
and send assertions (`page.e2e.mjs:30,211-216,286-296`), and the 05 Stack summary omitted the
`static.yml` page-resource grep (`.github/workflows/static.yml:24-29`). V18 added that grep citation
while retaining the caveat that E35 does not prove the full defer/reopen availability rule. No tests,
builds, runtime, browser, CI, or reindexing were run; test citations are source evidence only. At that
point v18 still required its own three-role review; no archive existed.

## Cycle 16 findings reconciled into v17 (summary)

The v16 test-source review identified a persisted-theme assertion gap for oversized requests, which
v17 recorded broadly. Cycle 18 review found `server.test.mjs:121-138` separately verifies unchanged
theme after an invalid-theme 400 and foreign-Origin 403. V19 therefore narrows the remaining gap to
the oversized `/theme` 413 case (`server.test.mjs:281-284`); the 2 s socket-close behavior remains
source-only. V17 separates the source-observed lack of route action/theme write from test evidence.

The Visualize kind-switch inference now cites both `mergeOne` and its `applyPatch` call site
(`server.mjs:590-598,631-642`; `SKILL.md:336-337`). Two blind-review attempts failed due to weekly
Kimi quota; the blind review completed in a separate QA context. No tests, builds, runtime, browser,
CI, or reindexing were run; test citations are source evidence only. V17 still requires its own
three-role review; no archive exists.

## Cycle 15 findings reconciled into v16 (summary)

The v15 blind-reader, source-inventory, and test-source reviews found structural, source-scope,
and evidence-traceability defects. V16 repairs the duplicate/missing matrix IDs and review history;
limits the 1 MB body cap to `POST /send` and `POST /theme`; distinguishes the page's staged and
immediate paths for all eight action types; states the Visualize kind rule and marks the kind-switch
patch requirement as an inference; and repairs the Host table.

Test-source corrections include the conditional LAN skips (`server.test.mjs:388-390,1119,1171,1200`),
Markdown assertions in `page.e2e.mjs:144-149`, the E45 distinction between the declared-length exact
body assertion and chunked status-only assertion, and the partial reopen coverage in E35. The false
63-count match is `server.test.mjs:1278` (`.test()`), not a test declaration.

No tests, builds, runtime, browser, CI, or reindexing were run; test citations are source evidence
only. The Content route was unavailable due to quota, so the main session made bounded local-draft
edits as a disclosed deviation. V16 still requires its own independent review; no archive exists.

## Cycle 14 findings reconciled into v15 (summary)

The v14 blind review found no material issue. Source-inventory and test-source reviews found the
corrections below. No tests, builds, runtime, browser, CI, or reindexing were run; the Content route
was unavailable due to quota, so the main session made these bounded edits as a disclosed deviation.

1. **Host allowlist and test conditions**: source adds any configured non-any-interface display host
   other than the literal default spellings, including loopback aliases; E10 describes that rule.
   E10–E13 mark LAN-dependent tests as conditional on a non-internal IPv4; no execution is inferred.
2. **Token**: E12 says a fresh 16-byte random token is generated for exposed serves; no uniqueness
   guarantee across serves is claimed.
3. **Visual guidance**: choose prototype/diagram from topic and current questions; user feedback may
   switch the kind (SKILL.md:286-290).
4. **Markdown evidence**: E32 marks block-level Markdown as source-observed with no located test
   assertion and is included in the coverage gap list. `05` uses “node:test files.”


## Cycle 13 findings reconciled into v14 (summary)

The v13 blind and test-source reviews found no material issue. The source-inventory review found one
material wording issue: the server's `--monitor` flag sets `selfListening` but does not create a
harness subscription. This was corrected in the CLI semantics and W4; the harness delivery
condition remains U1. No tests, builds, runtime, browser, CI, or reindexing were run. The Content
route was unavailable due to quota, so the main session made this bounded edit as a disclosed
routing deviation.

## Cycle 12 findings reconciled into v13 (summary)

The v12 source review found no material discrepancy. The blind and test-source reviews found the
items below. No tests, builds, runtime, browser, CI, or reindexing were run; the Content route was
unavailable due to quota, so the main session made these bounded edits as a disclosed deviation.

1. **Evidence and readiness classification**: Report A is bounded source/test-source/doc evidence;
   Report B combines user-approved constraints, reserved decisions, and readiness analysis.
   Listening readiness gates on RD-1; U1/U6 remain separate external behavior unknowns.
2. **Review and archive status**: review cycles are recorded in 75, not as user-owned RD-6.
   The older Cycle 4 sign-off-before-archive policy is marked superseded; current archive
   authorization and pending sign-off are distinct.
3. **Mode and authoring summaries**: Monitor turn-boundary wording now requires harness delivery;
   Wait keeps the turn active. Interview guidance includes `options: []` plus `rec.text` when no
   sensible options exist. `cmdUrl` wording now allows an absent PID.
4. **Evidence corrections**: E37–E39 are labeled documentation evidence. E02, E26, E27, and E28
   narrow their test claims to the exact assertions; E28 states that raw-line equality is not tested.

## Cycle 11 findings reconciled into v12 (summary)

The v11 source review found no material discrepancy. The blind and test-source reviews found the
items below. No tests, builds, runtime, browser, CI, or reindexing were run; the Content route was
unavailable due to quota, so the main session made these bounded edits as a disclosed deviation.

1. **Evidence types separated**: the as-is/source claim now applies to source-behavior and Report A;
   Report B explicitly combines approved constraints, reserved decisions, and readiness analysis.
2. **Readiness decision scope**: Listening modes now gate on RD-1's target/platform/framework/
   packaging decision; harness uncertainties remain U1/U6, not an unapproved RD-1 decision.
3. **Review status ownership**: RD-6 was removed from user-reserved decisions; review-cycle state
   remains in the 75 review workflow record, while RD-5 remains user sign-off.
4. **Test-source precision**: E02 maps only the initial-state assertions actually present; E26 adds
   the restart-sequence assertion; E27 narrows the reopen payload assertions; E28 cites assertion
   ranges and states that byte-for-byte raw-line forwarding is not tested.

## Cycle 10 findings reconciled into v11 (summary)

The v10 blind review found no material defect. Its source-inventory and test-source reviews found
the corrections below; no tests, builds, runtime, browser, CI, or reindexing were run. The Content
route was attempted but unavailable due to quota; the main session made these bounded edits as a
disclosed routing deviation.

1. **Listener and event ownership**: `state.json` mtime is a heuristic, not proof of an active
   agent; `new` creates the file, and local `patch` has no caller-identity check. `events.jsonl` is
   normally populated through page `/send`, but the server does not enforce page-only ownership.
2. **SKILL wording retained**: Start requires `--intent` in the user's words when a goal is present;
   Finish **Why** records the problem in the user's words (`SKILL.md:109-112,415`).
3. **Page interactions**: the flow now distinguishes initial document `GET /`, page script GETs,
   iframe GET `/visual`, and POST `/send`/`/theme`; `/events` remains uncalled by the page.
4. **Test-source precision**: E10 cites the valid-token `my-mac.local` Host test but does not
   generalize it to every Host value. E31 includes heartbeat-renewal, working-agent, and
   unavailable/finished-session assertions while keeping exact polling intervals source-only.

## Cycle 9 findings reconciled into v10 (summary)

The v9 blind review found no material defect; its test-source review found no material discrepancy.
The source-inventory review was completed by a QA fallback after the original source-review agent hit
a quota limit. The current source was independently checked with direct shell excerpts; no tests,
builds, runtime, browser, CI, or reindexing were run.

1. **Wildcard host**: `--host 0.0.0.0`/`::` prints a separate tokenized `lanUrl` only when
   `lanIPv4()` returns an address; unlike `--lan`, the wildcard `--host` path does not fail if none
   is available (`server.mjs:253-270,395-401`).
2. **Page endpoints and liveness**: `/events` documentation now distinguishes GET/read paths from
   POST `/send` and `/theme` (`page.html:412,418,531,858`). The `cmdUrl` statement is scoped to
   `cmdUrl` itself; the server detach-reuse check and page polling are separate (`server.mjs:430-438`;
   `page.html:410-423`).
3. **`finished` ownership**: “agent-written” is now labeled as the SKILL operating contract, not
   caller-identity enforcement. `cmdPatch` has no caller-identity check (`server.mjs:771-802`).

## Cycle 8 findings reconciled into v9 (summary)

The three independent v8 reviews returned findings across scope/readiness, source mapping, and
test-source traceability. The corrections below were checked against direct shell `sed`/`grep`
evidence from the current working tree; no tests, builds, runtime, browser, CI, or reindexing were
run. The Content route was attempted, but both the Content worker and a generic fallback failed
before producing output due to a weekly model quota; the main session made these bounded edits as
an explicitly disclosed routing deviation.

1. **Unknowns and readiness**: U1 owns Monitor subscription/delivery; U6 owns Wait-mode turn and
   polling only. The inventory still has nine distinct U-IDs. Overall readiness clearance now
   includes RD-4 storage location.
2. **Markdown inventory and test evidence**: `formatInline` is mapped in CT-5/E32 to the inline
   helper in `markdown.mjs` and `page.html`. E32 distinguishes 24 parity cases from literal
   page-renderer assertions; `esc` remains parity-only. E10, E45, and E35 distinguish the exact
   cases asserted by test source from source-only or partial coverage.
3. **Source contracts**: CT-1 and the Agent summary state the SKILL explore cardinality precisely.
   CT-3 qualifies `seq` as process-local absent concurrent writers and records the U8 risk. Event
   reads skip blank/unparseable lines; `lastSeq` is the maximum numeric sequence among parsed
   events; `pending`/`wait` emit the original valid event line. `isOpen` citations use line 120.
4. **Two v8 source-review claims were not applied**: direct source shows `clean` uses
   `Object.fromEntries` (`server.mjs:542-543`), contradicting the review's ordinary-object
   assignment premise. The event readers write the retained `line` value plus a newline
   (`server.mjs:148,491`), contradicting the claim that they reserialize parsed events. Both
   discrepancies were reported; the candidate's existing own-key and raw-line claims were
   retained where consistent with source.

## Cycle 7 findings reconciled into v8 (summary)

Every corrected claim below was re-verified against the working tree by the drafter using
independent grep/sed-style reads of the actual source and test files (the earlier `read`-tool
anomaly was reported; no tests, builds, or runtime were executed). The cycle-7 reviews found v7
substantially accurate, with the following findings reconciled here.

1. **Runtime is a fixed constraint, not a reserved decision** (BlindV7Review): user direction
   fixes the current Node.js (≥ 20) runtime; no runtime port absent separate authorization.
   Removed "runtime unapproved" from Report B's preamble, status rule, and readiness rows (HTTP
   API parity re-gated to RD-2; CLI parity now gates on packaging only; listening modes on
   target/harness integration), and rewrote RD-1 to cover only the genuinely open
   target/platform/framework/packaging decisions. Fixed in 55, 60.
2. **stdout/JSONL distinction sharpened** (BlindV7Review): the foreground `serve` is the only
   **long-running JSONL stream** (one `ready` line, then zero-or-more `send` lines), not the only
   JSONL emitter — `new`/`patch` print one-shot JSON lines, the detached parent one `ready` line,
   `sessions` zero-or-more JSON lines, `pending`/`wait` raw event-line pass-through, and `url`
   plain text. Fixed in 20 (stdout shapes preamble), 40 (failure-table preamble), and the cycle-5
   record item 1.
3. **U6 now owns both harness-side listening modes** (BlindV7Review): U6 expanded to name Monitor
   subscription/line delivery **and** Wait-mode turn/polling (≤60 s steps) explicitly, stating
   exactly what remains unknown (the harness-side behavior only; the server-side halves are
   source-observed). The unknown count stays 9 — no crosswalk or Report A count changed. Fixed in
   00 (open gap 3), 55 (crosswalk note), 60 (U6).
4. **Test-source "proves" eliminated** (BlindV7Review): E31 and the cycle-6 record now say the
   listener E2E **asserts / covers in test source** the state transitions; nothing was executed.
   Fixed in 50 (E31), 75 (cycle-6 item 11).
5. **E45 body-cap precision** (TestSourceV7Review): the declared-length (:262-264) and streamed
   chunked (:266-279) 413 refusals, the `/theme` cap (:281-282), the `events.jsonl`-empty assertion
   and the large-real-send check (:285-289) are test-linked (test server.test.mjs:257-290); the 2 s
   stalled-request socket destruction (:308-312) is **source-only — no located behavioral test**
   (the test's own 2 s timer at :273 is a test-side watchdog, not an assertion of the server's
   close). Fixed in 50 (E45); noted in 10 and 40.
6. **E19 visual-validation pins** (TestSourceV7Review): now cites server.test.mjs:827-828 — an
   invalid `kind` and kind+version both absent are the tested inputs; missing-`kind`-with-version
   and missing-`version`-with-valid-kind are source-observed requirements with no individual test.
   Fixed in 50 (E19).
7. **E07 timeout phrasing** (TestSourceV7Review): server.test.mjs:292-297 asserts the command
   **throws** with `--timeout 0.3` when no server runs — not the elapsed speed, the die message,
   or the exit code. Fixed in 50 (E07).
8. **E03 citations added** (TestSourceV7Review): server.test.mjs:36-48 (cwd-derived key + state
   skeleton) and :50-62 (a git repo and one of its worktrees share one key). Fixed in 50 (E03).
9. **E25 representative pins** (TestSourceV7Review): :1098-1104 (unknown subcommand: exit 2, empty
   stdout, one usage line), :813-840 (rejection contract), :842-849 (unexpected merge error,
   exit 2), :1209-1217 (flag conflicts) — with the retained caveat that these examples do not pin
   every error-table message/code. Fixed in 50 (E25).
10. **Monitor-test classification** (TestSourceV7Review): three `--monitor`-related tests, only
    two of them listener behavior — :454-461 (piped reader) and :462-479 (explicit `--monitor`)
    are listener tests; :481-486 is the `--monitor`⊕`--detach` flag-conflict test. Fixed in 05,
    50 (global notes, E08).
11. **`__proto__` rejection narrowed** (SourceV7Review): `fieldsOf` (:537-540) checks the patch
    root (:634) and each object passed through `mergeOne` (:593) — `agent` (:636), `visual`
    (:637), and each question entry (:607,:614); nested objects copied whole by `clean` (:542-543),
    such as `questions[].rec`, retain an own `__proto__` key. v7's "rejected wherever it appears in
    a patched object" was wrong. Fixed in 30 (CT-1), 40 (failure table); the cycle-3 record item 4
    wording is superseded by this item.
12. **View activation requires an existing visual** (SourceV7Review): `activeView` =
    `local.view === "visualize" && hasVisual()` with `hasVisual()` requiring version ≥ 1
    (page.html:395,398) — `"visualize"` alone does not activate the visual view. Fixed in 20 (UI
    summary), 40 (UI flow 1).
13. **Drafts & `carryTyped()` documented** (SourceV7Review): drafts include question-thread,
    free-text answer, and `__visual.thread` entries; `send()` runs `carryTyped()` first
    (page.html:535-537), auto-staging non-empty typed thread notes (question threads and
    `__visual.thread` → `vfeedback`) and deleting those drafts (:491-497), while free-text answer
    drafts are never auto-carried (footer warning :817-819). Fixed in 40 (UI flow 8).
14. **Selection fallback conditions** (SourceV7Review): the first-open fallback fires only when
    the selected id is unset/invalid (:434) or right after pending drains to empty with the
    selection not open/reopened (:432) — not on every state change (page.html:425-434). Fixed in
    40 (W3).
15. **Axes validation includes names** (SourceV7Review): non-blank axis **names** are required in
    addition to unique non-blank keys (server.mjs:690-698; SKILL.md:488-493). Fixed in 30 (CT-1
    axes row).
16. **Queued-draw mode semantics** (SourceV7Review): the newest queued request determines
    subagent vs inline mode; the queue stores text only, so the `subagent` flag is recovered from
    `events.jsonl`; a queued inline draw sets status working, clears `queued` when marking
    `drawing`, and leaves `handled` unchanged (SKILL.md:387-393). Fixed in 30 (Visualize summary),
    40 (W7).
17. **Export follows the current doc** (SourceV7Review): the visual export stays beside the
    current `doc` — same folder, same slug, `-visual.html`; terminal input can change `doc`
    (SKILL.md:401-406), so the export is `docs/<slug>-visual.html` only under the default doc
    path (SKILL.md:429-438). Fixed in 30 (Finish summary), 40 (W9).
18. **Append/stdout/response order re-pinned** (SourceV7Review): append `server.mjs:372`, stdout
    write `:373`, HTTP response `:374` (v7's ":373 before :374" was off by one). Fixed in 30 (CT-3
    write path), 50 (E26 caveat).

**Residuals:** none of the 18 findings remains open. The standing unknowns U1–U9 (U6 expanded)
and the test gaps flagged inline in 50 are unchanged in kind; no test was executed, no runtime was
run, and no completeness claim is made.

## Cycle 6 findings reconciled into v7 (summary)

Every corrected claim below was re-verified against the working-tree source as cited (the
drafter's own re-verification — see "Independence & sign-off"). The cycle-6 reviews found v6
substantially accurate, with the following contradictions, holes, and drifts fixed here.

1. **Route count corrected**: v6's Report A said "9 routes (7 named + static pair + 404)" — the
   actual route block (server.mjs:335-385) has **seven named routes plus one catch-all 404 =
   eight entries**; there is no "static pair". Fixed in the 20 route-table preamble and the 55
   Report A row (now "8 route entries (7 named routes + 1 catch-all 404)", pointing at the 20
   route table, which is where the table lives — CT-4 only points to it).
2. **Report B status rule applied consistently**: v6 stated "any area depending on a reserved
   decision is additionally blocked" but left several such rows at bare "not assessed". v7 defines
   the rule precisely — **not assessed** = no approved target acceptance criteria exist (true for
   all nine areas); **blocked** = not assessed **and** at least one named reserved decision
   (RD-1/RD-2/RD-4) gates the area — and applies it to every row (all nine read
   "not assessed / blocked" with the gating decision named). Overall rebuild readiness stays
   **not assessed / blocked** because per-feature dispositions and acceptance criteria are
   unapproved. Fixed in 55.
3. **`GET /state` wording made explicit**: each GET rereads `state.json`, updates `lastGoodState`
   after a successful parse, and returns the last-good state or 404 **only if no prior good state
   exists** (server.mjs:349-355); there is **no cache-invalidation mechanism** — none is needed
   because every request rereads the file. Fixed in 20 (route table), 40 (W3), and 50 (E16).
4. **Reopen contradiction resolved (four layers, consistently)**: `page.html:500-509`
   (`buildActions`) serializes a staged reopen as `{q,type:"reopen"}` — the page **can** send it;
   the E2E case page.e2e.mjs:206-209 stages/clears a reopen **without sending**; the server test
   server.test.mjs:165-171 only verifies that `wait` passes through an arbitrary stored reopen
   payload. v7 describes source capability vs test gap separately and claims neither "the page
   never sends reopen" nor "the server handles semantic reopen" (the server has no vocabulary
   check, :370). Kept consistent in 30 (CT-3), 50 (E27, E29).
5. **Pending/finish boundaries stated**: `pending` with nothing past `agent.handled` prints **no
   event**; no drain patch is specified in that case (an empty patch body is rejected, :784; any
   other no-op patch is unspecified). A pending `finish` follows SKILL.md Finish and Wait/Resume
   procedures (doc → export → stop); after a Finish completion the workflow **stops** — no later
   `serve` is started. Fixed in 20 (use case 4), 30 (CT-3 read path, Resume summary), 40 (W10).
6. **Finish workflow, not enforced identity**: the SKILL instructs the agent to patch `finished`;
   the page does not write `state.json` and the server does not set it automatically. The v9 source
   review found that `cmdPatch` has no caller-identity check (`server.mjs:771-802`), so this v10
   describes “agent-written” as a workflow contract rather than a technical authorization guarantee.
   The exact Finish order remains pinned to SKILL.md:408-441.
7. **Session count fields defined**: `sessions` returns `finished` as the state's `finished`
   object or `null`; `open` counts `open`+`reopened` (`isOpen` :120); `answered` counts status
   `answered`; `handled` defaults to 0 (`Number(agent.handled)||0`) — server.mjs:120-140; the
   `patch` stdout summary uses the same counters (:797-801). Fixed in 20 (CLI table, stdout
   shapes).
8. **As-is coverage vs implementation readiness**: Report A coverage is never labeled
   implementation-ready; Report B's per-area and overall statuses stay not assessed / blocked
   until the user approves target criteria and keep/change/replace/drop dispositions. Stated
   explicitly at the top of 55.
9. **Lens catalog kept exact**: 70 lists only the skill's configured lenses — Architecture,
   Product/UX, Reliability/QA, Security, plus user-defined team lenses (review-lenses.md:13-25,
   :27-39); no performance/operability/testability/maintainability lenses are invented, and no
   lens pass was performed.
10. **Test count reaffirmed 62**: `server.test.mjs` 50 + `markdown.test.mjs` 8 +
    `page-markdown-parity.test.mjs` 4 = **62 `node:test` cases**; the four standalone e2e scripts
    are separate; the earlier 63 was a `.test()` method-call regex false match; the historical P3
    "62/62" predates the dirty tree and is not current evidence. No tests were run for this
    snapshot.
11. **Citation corrections**: E06 asserts non-zero exit (not exact 1), and "leaves nothing
    running" is the test's **title** only — the `t.after(killSessionServer(session))` hook
    (:357) is cleanup, not proof no child remains; E07 `--all` at :1165-1166 with no probe-duration
    test; E14 signal exit source-only (no signal test exists); E22 atomic rename source-only
    (:1008-1019 is the stdin-EISDIR failure, not atomic-write coverage); E05 explicit-port
    collision not tested; E16 now cites the successful-refresh round trip
    **server.test.mjs:1048-1097** and records that the `/events` LAN tests assert status codes
    only (403 without token, 200 with token, **:1159-1160** — body not asserted); E20 gains the
    merge pins **:617-670** (agent/visual one-level merge, other keys replaced whole, finished
    replaced whole) and **:802-811** (terms keyed by term) and records that the
    unknown-id-without-title rejection is exercised only in a combined case — the missing-title
    condition is not isolated by any test; E31's listener E2E (listener.e2e.mjs:41-100) **asserts
    in test source** the **state transitions**, not the exact 1 s/3 s timing constants (those stay
    source-observed; wording sharpened in cycle 7 — nothing was executed);
    E32's direct expected-output tests are for **`md` only** (markdown.test.mjs imports only `md`,
    :5) — `esc` is exercised only by the parity comparison (:76-80); E35's defer/reopen
    availability stays source-only (no located test); E30 keeps the staged-visual-feedback vs
    immediate visualize/explore distinction. Refreshed line refs: markdown `md` :21-48,
    `isSafeUrl` :53-55, Node ≥20 README :36, `byLevel` page.html:379-380 (numeric tiebreak :380),
    page selection fallback page.e2e.mjs:763-770. Any citation that could not be independently
    confirmed is marked source-only/unknown rather than assumed.
12. **Test-traceability rows completed honestly**: the body-cap test (server.test.mjs:257-290,
    E45), patch-merge tests (:617-670, :672-687, :802-811), and the `pending` (:554-569),
    `sessions` (:506-533), `new --intent` (:535-552), null-delete (:784-800), and stdin/`--file`
    (:1008-1046) scenarios are all linked in 50 and 55; untested operations (E04 needs-path die,
    E05 explicit collision, E09 404 fallthrough, E14 signal exit, E18 levelReason rejection path,
    E24 TTY stdin, E27 staged-reopen send, E44 keyboard variants) remain recorded as gaps — no
    untested operation is claimed as tested.

## Cycle 5 findings reconciled into v6 (summary)

Every corrected claim below was re-verified against the working-tree source as cited (the
drafter's own re-verification — see "Independence & sign-off"). The cycle-5 reviews found v5
substantially accurate, with the following contradictions, holes, and drifts fixed here.

1. **stdout scope corrected**: v5's failure-table preamble (and CT-3) claimed "stdout carries JSON
   lines only". In fact the foreground `serve` is the only **long-running JSONL stream** on stdout —
   `ready` (:415) and one `send` line per accepted send (:373) via `print` (:55); the detached
   parent prints one one-shot `ready` JSON line (:444/:464), `new`/`patch` print one JSON line
   each (:103,:801), `sessions` prints zero-or-more JSON lines (:139), `pending`/`wait` pass
   through raw event lines (:148, :491), and `url` prints **plain URL lines** (:513-514).
   Diagnostics (`die`) stay on stderr (:57). Fixed in 10
   (C4), 20 (new "stdout shapes" subsection), 40 (failure-table preamble); the
   long-running-stream vs one-shot distinction was sharpened again in cycle 7.
2. **Reopen semantics stated in four layers**: (1) the page **can** send a reopen —
   `buildActions()` serializes a staged reopen as `{q,type:"reopen"}` (page.html:503); (2) the page
   tests only stage and clear it (page.e2e.mjs:206-209) — **no located test sends a staged
   reopen**; (3) server.test.mjs:165-171 verifies only that `wait` prints a stored event with an
   arbitrary reopen payload — payload pass-through, not reopen semantics; (4) agent-side semantic
   handling is SKILL.md contract, untested. v6 claims neither "the page never sends reopen" nor
   "the server handles reopen". Fixed in 30 (CT-3), 50 (E27, E29).
3. **`/state` publication documented**: the server rereads `state.json` on **every** `GET /state`
   (:349-355); a successful read+parse replaces the in-memory `lastGoodState` and is served; a
   failed read/parse serves the last good state or 404 `{error:"no state"}` if none — so no
   cache-invalidation gap is asserted. Fixed in 20 (route table) and 50 (E16, with the missing
   behavioral assertion for the last-good fallback and the `/events` body recorded).
4. **Report A counts made reconcilable**: unresolved counts are defined as distinct bounded
   inventory items (U-IDs); a U-ID→area crosswalk was added (each U-ID counted exactly once; the
   column sums to 9 by construction; the 7 unresolved-area rows and 9 U-IDs are not two
   independent reconciled totals). Agent-contract unresolved 2 → 3 (U1, U2, U6); drawing 0 → 1
   (U5); docs & CI rows relabeled (U3, U4 — evidence rows E41, E42). The 8 UI flows are described
   as selected top-level groupings, not proof every DOM action is a separate flow. Fixed in 55.
5. **Session/CLI blind gaps closed**: a per-command **stdout shapes** subsection added (20);
   `new` has no `--session` (`o.session` is never read) and optional topic/intent/doc default to
   `""`; every session-bound command uses explicit `--session DIR` via `mustSession`; `sessions`
   derives its project from cwd; `pending` returns raw event lines past `agent.handled`; `wait`
   without `--after` latches the current last seq at process start while the agent workflow passes
   `--after <handled>` and applies each event in order before the single ack patch; output shapes
   and the error/exit distinctions (exit 2 validation, exit 1 runtime) are stated where source
   establishes them. Fixed in 20, 40, 50 (E02, E28, E43).
6. **Patch/schema blind gaps confirmed present** (cycle-5 blind review re-checked CT-1/CT-2):
   exact initial state skeleton; no-deep-merge root dispatch; optional/required nested rules;
   `questions` array required; `rec` required object; unknown properties survive `clean` except
   `__proto__` keys (rejected); `questions[].options[].ratings` location; answer `kind` enum +
   optional fields with no kind-field consistency rule; `explore` row validation without a 2–4
   cardinality (SKILL.md authoring guidance only); axes freeze only when non-empty ratings exist in
   both previous and next state; merged-state `visual` kind+version requirement; null semantics;
   missing-state-file patch error. SKILL authoring rules vs server validator behavior stay
   distinguished. No change needed beyond citation checks.
7. **Finish sequence pinned to SKILL.md:408-441** (write doc → patch `finished.doc` + waiting →
   reconcile/export visual → patch `finished.visual` if needed → stop Monitor/server → one line) in
   30 and 40; the `/listener` schema, the `listener.json`/state-mtime/selfListening sources, the
   wait heartbeat cadence (2 s), and the fd heuristic's limits are stated in 30 without implying
   any external harness behavior is observed.
8. **Operational behaviors clarified**: URL liveness = server.json pid check + 100 ms polling with
   a 5 s default timeout (no HTTP probe of the URL); the 2 s `/listener` fetch is only the
   detached-reuse check; explicit `--port` collision fails while a remembered-port conflict falls
   back to ephemeral; `--host` vs `--lan` token/URL behavior and command-specific errors remain as
   tabulated. Fixed in 20, 40 (W8, timing constants), 50 (E05, E07).
9. **External/code-file inventory corrected**: `floorplan/` is "available, not used; overview-only
   if reused" (not absent); the existing SKILL.md and visual-brief.md are treated as source docs
   with their contracts summarized in 30, not copied. Fixed in 00, 05.
10. **Lens catalog corrected**: v5's 70-lens-reviews listed invented lenses (performance,
    operability, testability, maintainability) and omitted the configured ones. The actual skill
    catalog is Architecture, Product/UX, Reliability/QA, Security plus user-defined team lenses
    (review-lenses.md:13-25,:27-39); color labels require a project charter or user definition. No
    lens pass was requested. 70 rewritten.
11. **Test count reaffirmed 62**: 62 `node:test` definitions (`server.test.mjs` 50 +
    `markdown.test.mjs` 8 + `page-markdown-parity.test.mjs` 4); the four standalone e2e scripts are
    not `node:test`. The earlier 63 was a regex false match on a `.test()` method call. The
    historical P3 "62/62 passing" predates the dirty tree and is not evidence for it. **No tests
    were run for this snapshot**; test-source evidence never means a test passed, and CI configs
    are present, not run results. Fixed in 05, 50, 55, and this record.
12. **Citation drifts fixed**: `markdown.mjs` `md` :21-48 and `isSafeUrl` :53-55 (v5 had :24-48,
    :52-55); README Node ≥20 at :36 (also :61); page `byLevel` :379-380 with the numeric tiebreak
    on :380; E14 cites the immediate `process.exit(0)` handlers :421-422 (comment :419-420) — no
    signal-drain test exists; the Finish citations use SKILL.md:408-441. One reviewer citation was
    itself adjusted against source: the selection-fallback cases are page.e2e.mjs:763-770 (with
    helper :756-761), not :765-772; the E33 tiebreak is exercised only indirectly through rendered
    order — no test isolates the comparator.
13. **Report A / test crosswalk connected**: the body cap is linked to server.test.mjs:257-290
    (E45); patch rules to :617-670, :672-687, :802-811; `pending` to :554-569; sessions to
    :506-533; `new --intent` to :535-552; null-delete to :784-800; stdin/`--file` to :1008-1046.
    Remaining gaps recorded inline in 50: no behavioral assertion for `/events` body or `/state`
    last-good fallback (E16); source-only or test-gap sub-details for E02, E04, E05, E06, E07, E08,
    E09, E12, E14, E17, E18, E21, E22, E24, E25, E28, E33, E36 (see the per-row notes). Also
    confirmed against the cycle-5 test review: E07's `--all` test is :1165-1166 with no 2 s probe
    test; E10 Host tests :207-244,:1169-1195,:1198-1207; E13 token tests :1147-1156; E22's :1008
    is the stdin-EISDIR failure, not atomic-write coverage; E24's :1008-1019 is stdin-EISDIR, not
    TTY; E29 uses page.e2e :286-300,:313-325,:185-196; E30 cites explore :175-180, visualize
    :334-347, feedback staged :378-380, subagent payload subagent-toggle.e2e.mjs:80-89; E32 cites
    the direct expected-output tests markdown.test.mjs:7-94; E33 cites page.e2e.mjs:610-616 and
    :763-770; E34 cites server.test.mjs:179-190,:246-255 and page.e2e.mjs:367-377; E36 cites
    subagent-toggle.e2e.mjs:47-52/page.e2e.mjs:218-220 (default checked) and
    subagent-toggle.e2e.mjs:95/page.e2e.mjs:454 (hidden after finish), with the 1 s polling
    source-only; E20's default/no-level tests stay :672-687,:912-920; E21's timestamp-exact
    propagation remains unasserted.
14. **Status language kept honest**: Report B stays **not assessed / blocked** because per-feature
    dispositions, target decisions, and sign-off remain open (60); the current feature cap (no
    net-new features in the initial rebuild) is user-approved and is **not** stated as open;
    as-is source facts are distinguished from implementation requirements (00, 55); external
    Monitor/harness behavior stays unknown (U1, U6 as currently assigned) — no target or HES
    requirement is silently resolved.

## Cycle 1 findings reconciled into v2 (summary)

1. **Semantics fixes**: `questions` required unconditionally; `rec` required object; level/
   levelReason enforced on the merged question; visual kind+version required on the merged state;
   `finished` citation corrected; thread messages helper citations.
2. **Port selection**: explicit `--port` used directly; `EADDRINUSE` fallback only for non-explicit
   (remembered) ports; explicit-collision failure separated.
3. **`--host` vs `--lan`**: token minting rule, primary-URL token for non-loopback `--host`,
   separate `lanUrl`, loopback detection.
4. **Detach stdout**: ready-line shapes incl. `already:true`.
5. **Path resolution**: page resolved relative to the script; `markdown.mjs` never imported by
   `server.mjs`.
6. **Default theme** `readTheme()` → `"system"`; **view domain** default `"questions"`.
7. **Defer on answered**: UI gate only (D3); **origin matching rule** spelled out.
8. **`/events`**: no page caller; consumer unknown → U9.
9. **Exact CLI error strings** added to the 40 failure table; **concurrency** recorded as U8.
10. **Test crosswalk** pins; **line-reference drift** corrected; **counts made consistent**;
    **lens citation** corrected to step 8; **stand-alone summaries** of SKILL.md and
    visual-brief.md added; **Report B / reserved decisions** recorded (feature cap = current
    capability set; runtime/dispositions unapproved).

## Cycle 2 findings reconciled into v3 (summary)

1. **`url` probe fabrication removed**: `cmdUrl` (:505-521) reads server.json, checks the pid,
   retries every 100 ms up to `--timeout` (default 5 s), dies `no running server for <session>`;
   the 2 s `/listener` fetch in `runningServer` (:430-438) is only detached-server reuse. Fixed in
   20 (CLI table), 40 (timing constants, W8), 50 (E07).
2. **Signal shutdown corrected**: SIGINT/SIGTERM/SIGHUP are immediate `process.exit(0)`
   (:419-422) — no graceful drain; the 2 s timer is the oversized-request socket close (:308-312).
   Fixed in 10, 40 (W1, timing constants), 50 (E14, now source-only/test-gap).
3. **CT-1 schema corrected**: `terms` is an array (not a map); ratings live at
   `questions[].options[].ratings` (not question-level); `answer.at?` removed (not validated);
   answer kind enum + optional fields with no field-kind consistency check; `rec` required object
   with optional fields and no one-of rule; `explore` has no validated 2–4 cardinality (SKILL.md
   authoring guidance only); message shape `{who,text,at?}`; `finished` all-optional fields;
   visual shape incl. unchecked `drawing.seq`; level enum; explicit validator-vs-guidance note.
4. **CT-2 merge corrected**: "deep-merge" deleted; exact `applyPatch` root dispatch documented
   (null deletes; one-level `agent`/`visual` merges with nested null deletes and thread/queued
   appends; `questions` keyed by id with one-level merge; `terms` keyed by `term`, replaced whole;
   all other root keys replace their entire value); null examples (axes → defaults, questions →
   rejected, visual → removed); validation of the merged state; atomic tmp+rename only on success.
5. **Initial `cmdNew` state** documented exactly (:86-103) and distinguished from the agent's
   Start procedure.
6. **CLI session selection** added: `mustSession` semantics (:65-69), no implicit current session,
   `sessions` cwd-derived newest-first unfinished listing; Resume/W10 explain explicit selection.
7. **Event end-to-end contract** added (30 CT-3): `/send` response `{ok:true,seq}`, JSONL line
   `{type:"send",seq,at,session,actions}` persisted before stdout; page action shapes;
   visual-feedback staged-then-batched (v2 wrongly listed it as immediate); finish confirmed send;
   server validates only a non-empty actions array; `wait`/`pending` raw-line semantics;
   apply-each-action-in-order before the single ack patch.
8. **Finish sequence** aligned to SKILL.md:408-442 in both 30 (stand-alone summary) and 40 (W9):
   doc → `finished.doc` + waiting/handled patch → reconcile-before-export (current → copy +
   `finished.visual`, foldable into the initial patch; else draw/await, then copy + patch) → stop
   Monitor/server after export → one line.
9. **Listener contract** added (30): `{listening,via,at,session}`; self → `via:"serve"`; newest of
   wait heartbeat (`listener.json`, 2 s) or state mtime (`via:"patch"`); fresh ≤ 30 s; false-shape
   `{listening:false,via:null,at:null,session}`; fd heuristic does not prove a live reader.
10. **UI flows corrected**: keyboard is a single explicit Ctrl/Meta+Enter handler (:865-878) —
    v2's "shortcuts for options/send" placeholder removed; no option shortcut exists; localStorage
    `fresh()` schema, `grill:<project>:<created>` key, load/save, pending trim after handled seq
    documented without overstating draft clearing.
11. **Markdown rules documented exactly** (markdown.mjs:4-55): esc stringifies/null-coalesces +
    escapes `&<>"'`; md protects single-line backtick code, bold/italic, absolute-http(s)-only
    links (`target="_blank" rel="noopener noreferrer"`), unsafe/relative stay escaped plain text,
    no block markdown; 24-case parity test cited as test-source evidence only.
12. **Host allowlist made exact** (10, 50 E10): base hosts `127.0.0.1`/`localhost`/`[::1]` with
    port, lowercased exact match, plus LAN/configured host; valid token on a non-loopback socket
    admits any Host; loopback never gets the exception; Origin matching kept separate.
13. **Floorplan corrected**: `floorplan/` exists (architecture.json, recent-work.json, serve.mjs,
    …) — recorded as available but **not used** in this snapshot; overview-only, not behavior
    evidence (00 manifest, 05 layout).
14. **Test-matrix corrections** (50): E02 doc-field assertion gap; E05 re-pinned to :488-504 with
    explicit-collision source-only; E06 :356-366 asserts non-zero (not exact code 1); E07 re-pinned
    :292-297,:1114,:1165-1166 with no duration test; E14 no signal test; E17 :822 covers null only;
    E18 rejection path untested; E20 pinned :672-687,:912-920; E21 event-`at` propagation
    unasserted; E22 source-only (:1008-1019 is stdin-EISDIR, not atomic-write coverage); E24
    source-only (:1008-1019 is not --file/TTY); E26 pinned :64-87,:103-118; E27 :165-171 verifies
    only wait-returns-stored-event, page reopen staged-then-cleared (:206-209); E28 480 s default
    source-only; E29 pinned :286-300,:313-325; E30 split (explore :175-180, visualize :334-347,
    visual-feedback staged :378-380 + sent subagent-toggle:82-89, subagent payload :80-89); E33
    pinned :610-616,:763-770; E34 pinned :179-190,:246-255 + page :367-377; E36 pinned
    subagent-toggle:47-52,:95 + page :218-220,:454, 1 s polling source-only. Global test-count
    note added; CI read, not run.
15. **Report A bounded**: explicit inventory table replaces unqualified "full" claims; coverage is
    claimed only against the defined inventory; unknowns stay external (U1–U9); no completeness
    percentage.

## Cycle 3 findings reconciled into v4 (summary)

Every corrected claim below was re-verified against the working-tree source as cited (the
drafter's own re-verification — see "Independence & sign-off").

1. **Line-reference sweep** (source review): `clean` :542-543; `newQuestionDefaults` :544;
   `VISUAL_APPENDS` :546; `mergeOne` :590-598; `cmdPatch` error refs :776-798 (tty :781, empty
   :784, invalid JSON :786, missing state :787, invalid state :789, rejected :794-795, write
   failure :798); dispatch catch-all through :810; `THEMES` :39; page asset join :282; `--lan`
   IPv4 die :254 (binds 0.0.0.0 :255); empty `--host` die :258; `/send` checks :369-370; 404
   fallthrough :384; `selfHosts`/`selfOrigins` :407-413; server.json-stays comment :419-420;
   detach failure helper :457; page localStorage key :426; `buildActions` :500-509; visualize
   handler :551-556; selection reconciliation :425-434; `listenerOf` function :167-175; SKILL.md
   section ranges (Start :104-138, Resume :139-153, Terminal input :399-407, Finish :408-442,
   state.json :484-527).
2. **Test-count correction**: 63 source-defined `node:test` cases (`server.test.mjs` **51** — v3
   said 50 — including three `--monitor`-related tests :454-461,:462-476,:481-486;
   `markdown.test.mjs` 8; `page-markdown-parity.test.mjs` 4) plus the four standalone e2e scripts,
   now all named (`page.e2e.mjs`, `manual-visual.e2e.mjs`, `subagent-toggle.e2e.mjs`,
   `listener.e2e.mjs`). None executed; the historical "62/62" record predates the dirty tree and
   is not evidence for it. CI: `e2e.yml` (3-OS matrix invoking all four scripts) now named
   alongside `ci.yml` and `static.yml`; `LICENSE` added to the source inventory.
3. **Evidence-matrix corrections**: E08 gains the listener-state tests :425-486 (thresholds stay
   source-only); E10 re-pinned to the actual Host tests :207-244,:1169-1195,:1198-1207 (v3's
   :1141-1156 was the Origin/token region); E12 gains :1125 (32 lowercase hex) with bit-width/
   uniqueness/timing-safety source-only; E13 gains the token-Origin exceptions :1147-1156; E15
   gains :121-138 with the ui.json path source-only; E23 re-pinned :962-1005 and reworded to the
   actual guard (ratings must exist in **both** previous and next state); E29 gains reload
   persistence :185-196; E32 gains the direct expected-output tests markdown.test.mjs:7-94
   (parity compares implementations, not expected output); E44 records that a keyboard test
   **exists** (:162-174, Meta+Enter staging) and narrows the residual gaps (Ctrl+Enter variant,
   fallback press-sends, option-shortcut-absence); E26 notes that line equality does not prove
   append-before-stdout ordering; E25/E19 note fragment-level assertions.
4. **Validator precision** (CT-1/CT-2): unknown patch keys survive merge and validation at any
   level (validator checks known fields only) except a literal `__proto__` key, rejected anywhere
   (:537-539); `questions` is the only unconditionally required top-level field — `agent` and
   `terms` are optional and null-deletable; `visual:null` removes the visual but a thread/queued-
   only `visual` without existing kind/version fails merged validation (:754); new-question flag
   arity (`--topic`/`--intent`/`--doc` optional, value-less ⇒ `""`).
5. **Event contract additions** (CT-3, 40): per-kind answer payloads (single-select accept-vs-
   option :751; multi sort-by-option-definition-order + accept-iff-rec-set :445-456; free text
   :754,:873); pending baseline `Number(agent.handled)||0` (absent handled ⇒ all events pending;
   server.mjs:146, page.html:427); `/send` 400 bodies (:369,:370) and `/theme` 400 (rejected, not
   persisted; success `200 {ok:true}`) added to the route table and failure table; stdout/stderr
   protocol stated (stdout JSON lines only via `print` :55; errors `grill: <msg>` on stderr via
   `die` :57, no JSON error envelope); `visual.queued` = one-line text bullets, dequeued with
   `"queued":null` when the next draw starts, first-draw failure note is the **top-level** state
   `note` (SKILL.md Visualize steps 4-5).
6. **Report A wording**: inventory now says "7 named routes + catch-all 404" and "6 per-session
   files + global ui.json"; the caveat list adds E26. Review-cycle table extended with cycle 3
   (complete) and cycle 4 (v4, not yet run).

## Cycle 4 findings reconciled into v5 (summary)

Every corrected claim below was re-verified against the working-tree source as cited (the
drafter's own re-verification — see "Independence & sign-off"). The cycle-4 reviews found v4
substantially accurate, with the residual citation/count/test-claim errors fixed here.

1. **Test count corrected 63 → 62**: `server.test.mjs` has **50** `test(` declarations (not 51 —
   v4's cycle-3 count matched a `.test()` method call, not a `test(` declaration), plus
   `markdown.test.mjs` 8 and `page-markdown-parity.test.mjs` 4 = **62 `node:test` cases**; the
   four standalone e2e scripts stay separate. Fixed in 05, 50 global notes, 55 caveats, and this
   record. Every execution result remains "none run"; the historical P3 "62/62" is not evidence
   for the current dirty tree.
2. **`new --session` removed**: `cmdNew` (:86-103) never reads `--session` — a supplied value is
   silently ignored and the directory name always derives from the timestamp. v4's "new accepts
   `--session DIR` to override the created directory name" was wrong; fixed in the 20 CLI table
   and the session-selection paragraph, with exact required/optional flags and missing-value
   behavior stated (`--topic`/`--intent`/`--doc` optional, value-less ⇒ `""`).
3. **`wait` startup latch documented**: without `--after`, `wait` latches `after` to the
   `lastSeq(events)` snapshot at process start (:478-481); the agent workflow passes
   `--after <agent.handled>` explicitly. Added to 20 (CLI table) and 30 CT-3 (read path);
   `pending`'s `Number(agent.handled)||0` baseline stated in 20.
4. **E22 rewritten**: atomic tmp+rename is **source-observed only**; the rejection-side-effect
   tests (state untouched on rejected patches server.test.mjs:813-850; no temp file after the
   stdin-EISDIR read failure :1008-1019) are distinguished from atomic-visibility coverage, which
   no test provides. E24 gained the related stdin/file pins (:1022-1037 late stdin, :1038-1046
   `--file`) and states explicitly that no TTY-stdin test exists.
5. **E27 rewritten**: reopen is three distinct layers — page staging/clearing
   (page.e2e.mjs:206-209), server serialization of an arbitrary reopen payload
   (server.test.mjs:165-171), and external agent processing (SKILL.md contract, untested).
6. **Evidence pins added**: E02 re-pinned (:506-533 sessions listing, :535-552 `new --intent`);
   E43 gained :506-533 and :554-569 (`pending`); E28 gained :140 (`wait` default = current last
   seq); E15 gained page.e2e.mjs:122-139 (theme cycling + reload persistence); E30 gained finish
   ordering page.e2e.mjs:418-433; E34 gained manual-visual.e2e.mjs:45-133 (stale-without-redraw,
   retained iframe); E31 gained listener.e2e.mjs:41-100 (page listener indicator).
7. **New E45 (body cap for `POST /send` and `POST /theme`)**: the 1 MB cap and conditional 413 behavior (after applicable Host/LAN-token and route Origin guards pass) are now in the matrix.
   The 2 s socket-close behavior remains source-only; E45 links the request-body tests. Earlier
   versions listed the cap in 10/40 without a dedicated matrix row.
8. **Report A reconciled**: a dedicated body-cap inventory row (E45) added; the patch-merge row
   now names its test pins (:617-670, :672-687, :689-716, :717-783, :784-800, :802-811); the CLI
   row names the sessions/pending/`new --intent` pins; every category count reconciles with the
   named inventory; scope stays bounded with no completeness percentage.
9. **UI-flow count made authoritative**: exactly 8 UI flows are enumerated in 40, with page.e2e
   sub-scenarios recorded as subrows; assertion-source counts (50) stay separate from test
   execution (none).
10. **Carried-forward confirmations** (already correct in v4, re-verified this cycle): E14
    immediate `process.exit(0)` with no graceful drain; CT-1 explore validation with no 2–4
    row-count rule (SKILL.md authoring guidance only); E05/E06/E07/E10/E11/E13 citations;
    floorplan present-but-unused; `static.yml` and `LICENSE` in the source inventory; view domain
    `questions|visualize` default `questions`; default theme `system`; `HERE`-relative page
    resolution; host allowlist exact-match rules; stdout/stderr protocol; `GET /events` external
    consumer unknown (U9).
11. **Review and archive note (superseded historical policy from v4→v5)**: At v5, a fresh review and
    user sign-off were required before archiving. The user later authorized the replacement archive;
    authorization does not imply acceptance. The v21 three-role review completed before archive
    materialization on 2026-12-04; user sign-off remains separate. The v1–v4 local
    drafts and old archived snapshot were preserved at that historical point.

## Prior-review record (historical, from the old snapshot cycle)

The previous snapshot's review recorded 12 test-backed behavior categories; those categories are now
mapped in 50 section E and the 8 UI flows in 40. That record referred to the old cycle's test review,
not to the UI-flow enumeration, and is retained here only as history.

## Independence & sign-off

V19 received blind-reader and test-source reviews; its source-inventory review did not complete, so
it was not a full three-role cycle. V20 received blind-reader, source-inventory, and test-source
reviews in separate QA contexts after Content, Engineering, and Scout requests were quota-blocked.
V21 then received blind-reader, source-inventory, and test-source reviews in separate QA contexts;
they found no material issue and recommended two minor citation refinements, which are included.
The QA fallbacks and main's bounded source fact-check were a disclosed routing deviation. No tests,
builds, runtime, browser, CI, or reindexing were run; test citations remain source evidence only.
**V21's three-role review is complete**, and user sign-off remains pending. The v1–v21
local drafts and old snapshot are preserved. **The authorized archive was materialized at
`docs/reverse-engineering/grill-with-ui/snapshots/working-tree-20261203-review-01/` on 2026-12-04;
this does not imply user acceptance.**

