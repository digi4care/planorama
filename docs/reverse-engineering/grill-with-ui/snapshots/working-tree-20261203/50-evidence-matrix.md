# 50 — Evidence matrix

Every material claim in this snapshot, its label, and its direct source.
Labels: **Observed** (read in current source/tests during this mapping),
**Inferred** (derived; reasoning stated), **Unknown**, **Recommendation**,
**User decision**.

**Verification posture: no tests were executed in this mapping.** Where a row
cites a test, the citation means the test *source* exists and asserts the
behavior — not that it was run. Historical P3 results (62/62 unit tests,
4 E2E scripts passing) are historical only and predate the current dirty
worktree; the uncommitted `--monitor` tests in `test/server.test.mjs` are
**unverified**.

Source paths relative to `../grill-with-ui/`. Planorama paths relative to
this repository root.

| ID | Claim | Label | Source evidence | Test-source evidence |
|---|---|---|---|---|
| C1 | CLI surface is exactly `new\|serve\|sessions\|pending\|wait\|url\|patch` | Observed | `server.mjs:809` (usage/dispatch) | `test/server.test.mjs` (CLI tests exist; not run) |
| C2 | `new --topic T [--intent I] [--doc P]` creates a session under `GRILL_HOME` and prints `{session,key,project,id,doc,intent}` | Observed | `server.mjs:4`, `server.mjs:86` (`cmdNew`), `server.mjs:98-103` | `test/server.test.mjs` |
| C3 | `serve --monitor` declares a live stdout subscriber; `--monitor` is rejected with `--detach` | Observed | `server.mjs:261`, comment `server.mjs:280` | uncommitted `--monitor` tests in `test/server.test.mjs` — **unverified, not run** |
| C4 | `serve --detach` spawns a detached process and probes `/listener` for readiness with a 10 s deadline, 2 s per-fetch timeout, preserving `?t=` | Observed | `server.mjs:435-436`, `server.mjs:440` (`serveDetached`), `server.mjs:458` | `test/server.test.mjs` (not run) |
| C5 | `sessions` lists sessions incl. topic/intent/doc/created/finished | Observed | `server.mjs:123`, `server.mjs:133` | `test/server.test.mjs` (not run) |
| C6 | `pending` reports sessions with unanswered questions | Observed | `server.mjs:143` (`cmdPending`) | `test/server.test.mjs` (not run) |
| C7 | `wait` polls 250 ms, heartbeats 2 s, default timeout 480 s, `after` cursor latched at process startup | Observed | `server.mjs:159` (`HEARTBEAT_MS = 2000`), `server.mjs:473`, `server.mjs:480`, `server.mjs:494` | `test/server.test.mjs` (not run) |
| C8 | `patch` validates the **merged** state and writes atomically | Observed | `server.mjs:631` (`applyPatch`), `server.mjs:656` (`validateState`), `server.mjs:771` (`cmdPatch`) | `test/server.test.mjs` (not run) |
| C9 | State fields `topic,intent,doc,project,created,note` are type-checked as strings | Observed | `server.mjs:669` | — |
| C10 | Question **actions are only shallowly validated** | Observed | current worktree `server.mjs` (`validateState` region, `server.mjs:656` ff.) | not exercised by any cited test |
| C11 | HTTP routes: `GET /`, `/state`, `/listener`, `/events`, `/visual`; `POST /send`, `/theme` | Observed | `server.mjs:349-376` | `test/server.test.mjs`, `test/page.e2e.mjs` (not run) |
| C12 | `POST /send` appends the event to the on-disk log **before** writing to stdout | Observed | `server.mjs:366` ff. (current worktree ordering) | not run |
| C13 | Request body cap 1 MiB; over-cap ⇒ `413` with JSON error; remainder drained, socket destroyed after 2 s if incomplete | Observed | `server.mjs:292`, `server.mjs:306-311` | `test/server.test.mjs` (not run) |
| C14 | Default bind is loopback; non-loopback binds require a LAN token (`?t=`) plus host/origin checks | Observed | handler checks in `server.mjs:349` ff.; token-preserving probe `server.mjs:435` | optional LAN assertions in browser tests per `docs/current-behavior.md` (seed) |
| C15 | `/visual` is served under a Content-Security-Policy | Observed | `server.mjs:358` ff. | `test/manual-visual.e2e.mjs` exists (not run) |
| C16 | `GET /events` serves the raw NDJSON log (`application/x-ndjson`); empty body when no log exists | Observed | `server.mjs:357` | — |
| C17 | Listener freshness window is 30 s (`LISTENER_FRESH_MS`); status computed by `listenerOf(session, selfListening)`, exposed at `GET /listener` | Observed | `server.mjs:158`, `server.mjs:167`, `server.mjs:356` | `test/listener.e2e.mjs` exists (not run) |
| C18 | `stdoutIsRead()` is a pipe/descriptor heuristic, separate from `--monitor`; not a proven portable contract | Observed (code) + **Unknown** (portability) | `server.mjs:163`; caveat in `docs/current-behavior.md` (seed) | none cited |
| C19 | `page.html` is a single-file SPA with localStorage staging and polling | Observed | `page.html`; composition in `docs/current-behavior.md` (seed) | `test/page.e2e.mjs`, `test/subagent-toggle.e2e.mjs` exist (not run) |
| C20 | SPA embedded markdown renderer and `markdown.mjs` are textually different but parity-pinned on 24 inputs; only absolute `http(s)` links linkify; links open in a new tab | Observed | `test/page-markdown-parity.test.mjs:43-92`; `markdown.mjs`; `page.html` | parity suite source (not run) |
| C21 | Parity beyond the 24 pinned inputs | **Unknown** | — | — |
| C22 | Test surface: unit (`server.test.mjs`, `markdown.test.mjs`, `page-markdown-parity.test.mjs`) + 4 browser E2E scripts | Observed | `test/` file inventory | — |
| C23 | CI matrices define the intended test surface (`.github/workflows/ci.yml`, `e2e.yml`, `static.yml`); actual GitHub outcome | matrices **Observed**; outcome **Unknown** | `.github/workflows/` | — |
| C24 | Historical P3 run: 62/62 unit tests + 4 E2E passing | Observed (as historical record only; predates dirty worktree) | Planorama handoff records | not re-run |
| C25 | CBM index: 800 nodes / 2627 edges, ready, `indexed_at=2026-12-02T16:55:59Z` — older than this dirty tree | Observed (as tooling record) | CBM status this session | — (stale; navigation only, no reindex) |
| C26 | `../grill-with-ui/README.md` command synopsis omits `--intent` and `--monitor` | Observed (discrepancy) | `../grill-with-ui/README.md` (no match) vs `server.mjs:4`, `server.mjs:261` | — |
| C27 | Planorama `README.md`, `docs/handoff.md`, `docs/product-roadmap.md` state Deno as the chosen behavior-preserving port target; `docs/handoff.md` and `docs/software-archaeology-and-porting-method.md` record the Deno/Go conflict as unresolved | Observed (discrepancy with current user intent) | `README.md:7,10,16,28`; `docs/handoff.md:7,14,26,33`; `docs/product-roadmap.md:15`; `docs/software-archaeology-and-porting-method.md:58,74,257,347` | — |
| C28 | Beads read-only history conflicts: P2 `planorama-71w` current text says Go while older summaries/docs say Deno; P3 has Go/Deno revisions; P5 remains open | Observed (as recorded conflict; not resolved) | `.beads/issues.jsonl` (read-only inspection) | — |
| C29 | Current user intent: map first; no automatic 1:1; rebuild scope = current capability set, no net-new features; runtime/framework/paradigm/packaging and per-feature disposition remain open | **User decision** (pending) | assignment for this snapshot (2026-12-03) | — |
| C30 | Whether `finished` is set by the CLI itself or externally | **Unknown** | `server.mjs:133` reads it; setter not traced | — |
| C31 | Rebuild should target the archived capability set with evidence-linked parity criteria | **Recommendation** (advisory only, no decision implied) | this snapshot as a whole | — |

## Label distribution

- Observed: C1–C20 (code/test-source), C22, C23 (matrices), C24 (historical), C25, C26, C27, C28
- Inferred: none stand alone; inferential steps are inline in artifacts 10–40
- Unknown: C18 (portability), C21, C23 (CI outcome), C30
- User decision: C29 (and all per-feature/runtime decisions in [60](60-open-questions-decisions.md))
- Recommendation: C31
