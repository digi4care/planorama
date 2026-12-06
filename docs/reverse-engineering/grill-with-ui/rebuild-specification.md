# grill-with-ui — Rebuild Specification

> **Status: superseded exploratory specification.** This no-framework/Node rebuild spec was
> never approved and is preserved unchanged as exploration history; its behavior facts fed
> the later SvelteKit rebuild. The shipped implementation is Node/SvelteKit/adapter-node in
> this repository; the long-term framework/runtime choice remains open and Deno remains a
> candidate.

**Status:** implementation specification for a behavior-preserving rebuild. This document makes the technical defaults needed to proceed; it is not an implementation, test report, or request for user sign-off.

**Evidence baseline:** reviewed snapshot [`working-tree-20261203-review-01`](snapshots/working-tree-20261203-review-01/), which describes the source working tree at base `91bf9764bc6f4a3cca203eb4b3b16f02aeafe15b` plus the dirty files recorded in its manifest. The archived snapshot is immutable. Its `20-capabilities.md`, `30-architecture-data-contracts.md`, `40-workflows.md`, `50-evidence-matrix.md`, `55-coverage-readiness.md`, and `60-open-questions.md` are the detailed contract references below.

## 1. Outcome and scope

Rebuild the current local guided-question application while preserving its existing capability set and observable contracts. Internal structure may change; behavior does not change merely because the implementation is being rebuilt.

**In scope**

- Preserve all ten capabilities CAP-1–CAP-10 in `20-capabilities.md`: session lifecycle; structured rounds; state patching; page-to-agent events; Wait/Monitor modes; visual lifecycle; LAN/token access; global theme; detached serving; Markdown rendering.
- Preserve the documented workflows and current source-observed CLI, HTTP, state, event, UI, security, and persistence behavior described in the snapshot.
- Retain current Node.js runtime, version 20 or newer.

**Out of scope**

- Deno or any other runtime port.
- New product features, capability removals, or silent changes to user-visible behavior.
- Replacing the existing app in-place while the source working tree has user changes. Implement in a clean branch/worktree, leaving the dirty source tree untouched.
- Resolving external harness behavior that the repository cannot establish. Keep those boundaries explicit.

## 2. Decisions for this rebuild

| Decision | Specification | Rationale / status |
|---|---|---|
| Runtime | Node.js ≥20, plain ESM `.mjs` | Fixed by user direction and existing project conventions. No runtime port. |
| Dependencies | Node built-ins only; no framework, bundler, package manager, or runtime dependency | Smallest compatible choice; the current app has no package manifest or runtime dependencies. Revisit only if an implementation requirement cannot be met with Node built-ins. |
| Product scope | Keep every existing capability and workflow; no net-new features | Conservative interpretation of “rebuild based on what we have made.” |
| Architecture | One local modular monolith: pure core logic behind filesystem, CLI, and HTTP edges | Recommended structure for testability without adding services or deployment complexity; not an as-is fact. |
| UI | Keep the local single-page HTML/CSS/JS surface and its existing interaction behavior; no frontend framework or redesign | Avoids changing user workflows while allowing internal organization to improve. |
| Persistence | Preserve `GRILL_HOME`, global `ui.json`, per-project session directories, and the existing file contracts | Compatibility with existing sessions and the current user workflow. |
| Concurrency | Treat one active writer/server per session as the supported operating assumption; do not promise cross-process serialization | The as-is behavior is unexamined (U8). Do not add a locking protocol in this rebuild without evidence or a separate requirement. |
| External harness | Preserve emitted stdout/stderr and CLI listening interfaces; do not claim the server can detect harness subscription | Monitor subscription and Wait turn/poll behavior remain external unknowns (U1/U6). |

These are rebuild decisions, not claims about current implementation. If implementation reveals a conflict with the reviewed baseline, preserve the baseline or document the smallest necessary deviation before changing behavior.

## 3. Target architecture

Keep a single local application process. Separate policy from I/O; do not introduce a database, background service, or external runtime dependency. Preserve the local HTTP surface, optional LAN mode, and the optional Mermaid CDN use allowed by the existing visual-drawing rules.

| Boundary | Responsibility | Required behavior |
|---|---|---|
| CLI entry point (`server.mjs`) | Parse arguments, dispatch commands, preserve stdout/stderr and exit contracts | Commands remain `new`, `serve`, `sessions`, `pending`, `wait`, `url`, and `patch`. |
| Core state module | Initial state, patch merge, validation, timestamps, state projections | Pure functions where practical; inputs such as time are explicit. Preserve CT-1/CT-2 semantics exactly. |
| Core event module | Event parsing, sequence handling, pending/wait selection, output-line preservation | Keep the JSONL event contract and ordering described by CT-3. Do not add validation that rejects existing inputs without a documented compatibility decision. |
| Session storage adapter | `GRILL_HOME` paths, project key derivation, JSON/JSONL reads and writes, atomic state writes | Keep the on-disk layout and session discovery semantics in `05-project-profile.md` and CT-6. |
| HTTP server/routes | Local HTTP lifecycle, route dispatch, request limits, host/origin/token checks | Preserve the route and security contracts in `10-system-context.md` and `20-capabilities.md`. |
| Browser page (`page.html`) | Poll state/listener, stage and send actions, render rounds and visuals, persist browser-local drafts | Keep the existing single-page interaction model and localStorage key/shape from `40-workflows.md`. |
| Markdown renderer (`markdown.mjs` plus page copy) | Escaping and inline Markdown rendering | Preserve CT-5 and the existing parity requirement; keep the two copies synchronized. |

Suggested internal layout, subject to the existing repository’s naming conventions:

```text
server.mjs                 executable entry point
lib/core/state.mjs         state defaults, patch merge, validation
lib/core/events.mjs        event parsing and sequence selection
lib/storage/sessions.mjs   GRILL_HOME and session files
lib/http/server.mjs        server lifecycle, routes, security
page.html                  local browser UI
markdown.mjs               shared/testable renderer
```

This is a suggested module map, not a requirement to split every function into its own file. Keep modules cohesive and avoid abstractions that do not protect a real contract.

## 4. Persistence and data contracts

### Session layout

Keep the current layout:

```text
$GRILL_HOME/                         # default ~/.grill-with-ui
├── ui.json                          # global theme
└── sessions/<project-key>/<YYYYMMDD-HHMMSS>/
    ├── state.json
    ├── events.jsonl
    ├── server.json
    ├── listener.json
    ├── serve.log                    # detached server output
    └── visual.html                  # present when a visual exists
```

The project key remains derived from the Git common root (so worktrees share a key), or from the resolved current directory outside Git. The `doc` value is project-relative; Finish writes the design document there and exports a reconciled visual alongside it. `GRILL_HOME` is not the project output root.

`server.json` stores `{url,port,pid,started,host,lanUrl?}` and is left in place after exit; `url` trusts a missing or live pid and does not probe the printed URL. `listener.json` stores the latest Wait heartbeat `{via:"wait",pid,at}`. Detached stdout/stderr go to `serve.log`. The session timestamp is local `YYYYMMDD-HHMMSS`; collisions receive a numeric suffix.

`new` creates the initial state documented in `30-architecture-data-contracts.md` (Data lifecycle): `topic`, `intent`, `doc`, `project`, `created`, `agent.status`, `terms`, and `questions`; `events.jsonl` starts empty. Theme is global to `GRILL_HOME`, defaults to `system`, and accepts `system`, `light`, or `dark`.

### State and patches

Preserve the complete validator and merge contract in CT-1/CT-2, including required `questions`, question/option/ratings shapes, axis constraints, status values, timestamp behavior, null deletion, one-level merges, append-only `thread`/`queued` fields, keyed question/term updates, unknown-key handling, and validation before persistence. Write successful state changes atomically (same-directory temporary file plus rename). Rejected patches must leave `state.json` unchanged.

Do not treat authoring guidance in `SKILL.md` (for example question counts or explore row counts) as server validation unless the as-is validator enforces it. The snapshot explicitly distinguishes these layers.

### Events

`POST /send` accepts a non-empty `actions` array, assigns the next process-local sequence, appends one NDJSON record to `events.jsonl`, writes the same line to stdout, then returns `{ok:true,seq}`. Preserve append-before-stdout ordering. The server does not validate action vocabulary beyond the existing body/array checks.

`pending` selects records with `seq > Number(agent.handled) || 0`; `wait --after N` selects a newer sequence and emits the original retained line. Preserve the default wait snapshot behavior, exit codes, heartbeat, timeout, and line format in CT-3. Implementations must not claim stronger event-shape validation than the baseline; malformed but parseable JSON behavior is called out in CT-3 as a source-level edge case.

## 5. CLI and HTTP surface

Preserve command names, arguments, command-specific stdout shapes, stderr diagnostics, and exit codes from `20-capabilities.md`:

- Session-scoped commands require an explicit `--session DIR`; `sessions` derives the project from cwd; `new` creates a timestamped session.
- `serve` retains foreground/detached operation, port selection, `--host`/`--lan`, `--open`/`--open-command`, and `--monitor` conflict rules.
- `pending` and `wait` output raw event lines; `url` outputs plain URL lines; the other command shapes remain command-specific JSON lines as documented.
- Errors remain plain `grill: ...` diagnostics on stderr, not JSON error envelopes.

Preserve the existing route set and externally visible status/body behavior:

| Route | Contract |
|---|---|
| `GET /` | Serve the page with the stored global theme injected. |
| `GET /state` | Read the current session state; preserve last-good-state fallback behavior. |
| `GET /listener` | Return the listener liveness record and its existing heuristic semantics. |
| `GET /events` | Return raw NDJSON or an empty body; retain the route although no in-repo page consumer was found. |
| `GET /visual` | Serve the session visual with the sandbox CSP; 404 when absent. |
| `POST /send` | Apply the existing JSON/action-array checks, origin/security checks, size cap, event append, stdout write, and response. |
| `POST /theme` | Validate and persist the global theme with the existing origin/security checks and body cap. |
| Other routes | 404 with the existing error shape. |

Security is part of compatibility: preserve Host allowlisting, non-loopback LAN token checks, timing-safe token comparison, Origin rules, and the order in which applicable guards run before body reads. The 1 MiB cap applies to body-reading `/send` and `/theme` requests; preserve the current 413 behavior and oversized/incomplete-request handling documented in E45. Serve the visual with `Content-Security-Policy: sandbox allow-scripts`.

## 6. Browser behavior and agent workflow

The page remains a local client of the server, not a state-file writer. It polls `/state` and `/listener`, stages user actions locally, sends one batch, reconciles pending UI state against `agent.handled`, and exposes the current questions/visual views. Preserve the eight interaction flow groups in `40-workflows.md`, including:

- Answer, thread, defer, and reopen staging; one Send commits staged actions.
- Immediate `explore` and `visualize`; staged visual feedback; Finish’s own confirmed send.
- Existing question selection fallback, keyboard shortcut, localStorage key/shape, theme cycling, listener/gone behavior, and subagent toggle behavior.
- Existing Markdown behavior and safe link rendering; no block Markdown.

Treat `SKILL.md` as the agent operating contract for Start, Resume, send handling, Monitor/Wait selection, drawing, and Finish. Preserve its order-sensitive rules: apply pending actions in order before acknowledging; acknowledge in one patch; ordinary turns only set `visual.stale:true` when they affect an existing visual; redraw only on the specified requests; export only a reconciled visual; stop after Finish. The page renders the stored stale flag; it does not infer staleness from changed answers.

## 7. Acceptance criteria

The rebuild is acceptable only when all of the following hold:

1. **Capability parity:** CAP-1–CAP-10 remain available; no existing capability is silently dropped and no new capability is added. Evidence baseline: `20-capabilities.md`.
2. **CLI parity:** all seven commands, flags, session-selection rules, stdout shapes, stderr format, and exit behavior match the snapshot. Evidence: `20-capabilities.md`, `40-workflows.md`.
3. **State parity:** initial state, patch semantics, validator behavior, atomic persistence, and state projections match CT-1/CT-2/CT-6. Evidence: `30-architecture-data-contracts.md`.
4. **Event parity:** append-before-stdout ordering, sequence behavior, raw-line pending/wait output, handled baseline, and listener heartbeat/timeout behavior match CT-3 and `40-workflows.md`.
5. **HTTP/security parity:** routes, response bodies/statuses, host/origin/token checks, request limits, and guard order match `10-system-context.md` and `20-capabilities.md`.
6. **UI parity:** all eight flow groups, polling/reconciliation, staging, keyboard handling, local persistence, and page/server boundaries match `40-workflows.md`.
7. **Visual/Finish parity:** stale flag ownership, iframe versioning/sandbox, drawing/queue behavior, Finish document structure, export location, and stop behavior match `30-architecture-data-contracts.md` and `40-workflows.md`.
8. **Markdown parity:** the standalone renderer and page-inline copy produce equivalent output for the current parity cases and retain safe-link behavior. Evidence: CT-5 and E32.
9. **Operational constraints:** runs with Node.js ≥20, built-ins only, no runtime port, and the current `GRILL_HOME` layout. CI remains reproducible on the configured OS/Node matrix.
10. **Evidence honesty:** tests and CI are reported only after execution against the rebuild; snapshot test citations are not pass results. Current unknowns U1–U9 remain labeled until directly resolved.

## 8. Implementation sequence and verification gate

1. Establish fixtures from the archived initial state, patch cases, representative events, and browser state. Keep source snapshot examples read-only.
2. Implement core state defaults, patch merge, validation, and timestamps; verify against CT-1/CT-2.
3. Implement session storage, project-key derivation, atomic state writes, and event-file access; verify the on-disk layout and restart behavior.
4. Implement CLI commands and stdout/stderr contracts; then HTTP routes, security guards, and event/listener behavior.
5. Rebuild the page and Markdown parity surface against the eight UI flow groups.
6. Implement visual lifecycle and Finish export/stop rules; verify stale, redraw, queue, and version transitions.
7. Run focused Node tests while implementing, then the existing Node test files and E2E scripts; run syntax checks and the configured CI matrix before declaring the rebuild complete.

Verification commands for the implementation phase (not run for this specification):

```sh
node --check server.mjs
node --check markdown.mjs
node --test test/*.test.mjs
PLAYWRIGHT_PKG=/path/to/node_modules/@playwright/test/index.mjs node test/page.e2e.mjs
```

Also run the documented standalone E2E scripts and CI workflows in the clean implementation worktree. Record OS/Node matrix outcomes separately; the historical CI state in the snapshot is unknown or not executed.

## 9. Known boundaries

- **Monitor / Wait harness behavior (U1/U6):** external to this repository. Implement the documented CLI/stdout contract; do not claim subscription or turn-polling guarantees from server behavior.
- **Cross-process concurrency (U8):** unexamined. Initial support assumes one active writer/server per session; no multi-process correctness guarantee is part of this spec.
- **`GET /events` consumer (U9):** unknown outside the repository. Preserve the route; do not infer a client.
- **Other unknowns (U2–U7):** retain the definitions in `60-open-questions.md`; distinguish source behavior, test-source assertions, SKILL obligations, and runtime verification.
- The archived evidence describes a dirty working tree at the recorded base revision. Do not overwrite or import its uncommitted changes. Re-check the actual clean implementation worktree before coding against line-specific assumptions.

This specification resolves the rebuild’s routine technical defaults. It does not request user sign-off and does not authorize implementation changes in this deliverable.
## Appendix A — normative compatibility contract

This appendix states the implementation contract directly. The snapshot links are provenance; an implementer should not need to infer these rules from source code. Where this appendix is silent, preserve the behavior identified in the reviewed snapshot rather than inventing a feature.

### A1. CLI contract

`server.mjs` remains the executable entry point. Argument parsing treats a `--flag` with no following value (or followed by another flag) as boolean `true`; otherwise the next argument is its string value. Session-scoped commands resolve paths with `path.resolve`.

| Command | Required inputs and behavior | stdout |
|---|---|---|
| `new [--topic T] [--intent I] [--doc PATH]` | No `--session`; `--session` is ignored. Optional values default to `""`, including a value-less flag. Project key comes from Git common root, or resolved cwd outside Git. Creates a timestamped session and initial files. | One JSON line `{session,key,project,id,doc,intent}`. |
| `serve --session DIR [--port N] [--host ADDR] [--lan] [--open] [--open-command P] [--monitor] [--detach]` | Starts a local HTTP server. `--lan` conflicts with `--host`; `--open` conflicts with `--open-command`; `--open-command` needs a program path; `--monitor` conflicts with `--detach`. Explicit port is used directly (`--port 0` asks the OS for an ephemeral port and skips remembered-port reuse). Without an explicit port, try the remembered port; only a remembered-port `EADDRINUSE` falls back to ephemeral. | Foreground: one `{type:"ready",url,session,lanUrl?}` line, then one `{type:"send",…}` line per accepted send. Detached parent: one `{type:"ready",url,session,lanUrl?,pid,log,already?}` line. |
| `sessions [--all]` | Project derives from cwd. Lists unfinished only unless `--all`, ordered by `created` descending then id descending as tie-break. | Zero or more JSON lines, one per session: `{session,id,topic,intent,doc,created,finished,open,answered,handled,lastSeq}`; `open` includes `open` and `reopened`, `answered` counts `answered`, and missing handled becomes 0. |
| `pending --session DIR` | Reads event lines with `seq > (Number(agent.handled) || 0)`. An absent handled value means baseline 0. | Original event lines, unchanged; no output when caught up. |
| `wait --session DIR [--after N] [--timeout S]` | Waits for `seq > N`; default timeout 480 seconds. Without `--after`, snapshots `lastSeq` at process start. Writes `listener.json` heartbeat every 2 seconds while waiting. | The original event line that wakes the waiter. Exit 0 on event; exit 3 on idle timeout. |
| `url --session DIR [--all] [--timeout S]` | Reads `server.json`; prints its URL if pid is absent or recorded process is alive; retries every 100 ms, default timeout 5 seconds. `cmdUrl` does not probe the URL. | Plain URL line(s), not JSON; `--all` includes `lanUrl`. |
| `patch --session DIR [--file F]` | Reads JSON patch from `--file` or stdin; validates and atomically writes state. TTY stdin without `--file` is rejected. | One JSON line `{ok:true,questions,open,handled,bytes}`. |

All session-bound commands (`serve`, `pending`, `wait`, `url`, `patch`) require an existing `--session DIR`; there is no implicit current session. Missing/nonexistent session errors exit 2. Diagnostics are one plain `grill: ...` line on stderr; errors never touch stdout. Validation/usage failures default to exit 2; runtime/serve/write failures exit 1; wait idle is exit 3. Exact known messages and HTTP error bodies are listed in A11 below.

`--lan` requires a LAN IPv4 interface and binds `0.0.0.0`; its primary URL is localhost and a separate tokenized `lanUrl` is printed. `--host ADDR` rejects an empty address. Non-loopback or any-interface exposure uses a fresh 16-byte token rendered as 32 lowercase hex characters; loopback host spellings are `127.0.0.1`, `localhost`, `::1`, and `::ffff:127.0.0.1`. Wildcard `--host 0.0.0.0`/`::` prints a localhost primary URL and adds tokenized `lanUrl` only when a LAN IPv4 exists; unlike `--lan`, no IPv4 does not make wildcard `--host` fail. `--open`/`--open-command` run only on startup; do not open again on resume. Detached start waits up to 10 seconds for the child's ready line; failure reports the log path.

### A2. Session state schema

`new` writes exactly this initial shape, with actual values for placeholders:

```json
{
  "topic": "",
  "intent": "",
  "doc": "",
  "project": "<resolved project root>",
  "created": "<ISO timestamp>",
  "agent": { "status": "working", "since": "<ISO timestamp>" },
  "terms": [],
  "questions": []
}
```

`events.jsonl` is created empty. `axes`, `visual`, and `finished` are omitted initially. If `axes` is absent, its default is exactly `[{key:"ux",name:"User experience"},{key:"correct",name:"Technical correctness"},{key:"risk",name:"Risk"},{key:"cost",name:"Cost"}]`.

| State field | Required shape and validation |
|---|---|
| `topic`, `intent`, `doc`, `project`, `created`, `note` | Optional strings. |
| `agent` | Optional object; `status` if present is `waiting` or `working`; `since` is a string; `handled` is a non-negative integer. |
| `terms` | Optional array of objects. Each has required string `term`; optional `def` string and `avoid` string array. |
| `axes` | If present and non-null, a non-empty array of `{key,name}`; both are non-blank strings and keys are unique. Ratings constrain axis changes only when both previous and merged states contain non-empty ratings. |
| `questions` | Required array on every merged state; deleting it or setting it to null fails validation. |
| Each question | Required unique non-empty string `id`, finite numeric `round`, string `title`, status in `open`, `answered`, `deferred`, `reopened`, and required `rec` object. Optional `body` string, `deps` string array, `multi` boolean, `durable`/`updated` booleans. |
| Question `rec` | Optional `option`, `text`, `why` strings and `options` string array. There is no one-of constraint among these fields. |
| Question `options` | Optional array of objects with required string `k`, optional string `text`, and optional `ratings` object. Rating values are `good`, `mixed`, `poor`, or `na`; keys must belong to this grill's axes. |
| Question `level` | Optional enum `skim`, `check`, `careful`, `yours`. If present, `levelReason` must be a non-blank string. A `yours` question may not have option ratings. `level` is not defaulted. |
| Question `answer` | Optional object with required `kind` enum `accept`, `option`, `text`; optional `option`/`text` strings and `options` string array. No `at` field or kind/field consistency is validated. |
| Question `explore` | Optional object with required `rows` array. Row objects may contain `option` string and `pros`/`cons` string arrays. There is no server-enforced 2–4 row or cardinality rule. |
| Question `thread` | Optional array of messages shaped `{who:"user"|"agent",text:string,at?:string}`. |
| `finished` | Optional object with optional string fields `doc`, `visual`, `at`. It is not set automatically by the page or server. |
| `visual` | Optional object; if present, merged state requires `kind` (`prototype` or `diagram`) and non-negative integer `version`. Optional `stale` boolean, `note`/`at` strings, `drawing` object (`since` optional string; `seq` is not validated), `queued` string array, and `thread` messages. |

The server validates the merged state, not just the patch. Unknown keys survive except for the literal own `__proto__` key at the patch root and objects processed through the one-level merge (`agent`, `visual`, each question entry). Do not silently strengthen that guard to a universal nested-object rejection if strict behavioral parity is required. Values written whole pass through `clean`, which recursively strips null-valued keys.

### A3. Patch merge contract

There is no general deep merge.

| Patch root key | Rule |
|---|---|
| Any key with value `null` | Delete that state key. |
| `agent` | One-level merge; supplied keys replace whole values; nested null deletes that key. |
| `visual` | One-level merge; `thread` and `queued` append; nested null deletes keys. |
| `questions` | Key by `id`. Existing question gets one-level merge and `thread` appends. Unknown id requires `title`, `round`, and `rec`; new question defaults to `status:"open"`, empty `deps`/`options`/`thread`, and `durable:false`/`updated:false`. No default `level`. |
| `terms` | Key by `term`; existing term is replaced whole; new term appends. |
| Every other key | Replace the whole prior value; recursively remove null-valued keys from the replacement. |

After merging, validate the entire result and axis-change rule. On any failure, do not write `state.json`. On success, write a same-directory temporary file and rename it atomically. Preserve server-stamped `agent.since`, `explore.at`, `visual.at` (only on version change), `drawing.since`, `finished.at`, and appended-thread `at`; explicit non-null supplied timestamps win.

### A4. Event and listener contract

Each accepted `POST /send` creates one line:

```json
{"type":"send","seq":1,"at":"<ISO timestamp>","session":"<session path>","actions":[...]}
```

Sequence starts from the maximum numeric `seq` found at server startup and increments in that process. The server appends the line to `events.jsonl` before writing that same line to stdout, then returns `{ok:true,seq}`. `/send` checks JSON parsing and requires a non-empty `actions` array; it does not validate action vocabulary.

`readEvents` skips blank and JSON-unparseable lines, but retains any parseable JSON value without validating its shape. `lastSeq` uses `Math.max(Number(ev.seq) || 0, ...)`, not the final physical line. `pending` and `wait` assume `ev.seq`; if processing succeeds, they print the original retained line, not reserialized JSON. A parseable JSON `null` can cause property access failure; treat this as a source-inferred edge case, not an executed result.

Page-produced action shapes:

| Action | Shape | Delivery |
|---|---|---|
| Answer | `{q,type:"answer",kind,option?/options?/text?}` | Staged; sent in batch. For single-select, kind is `accept` iff chosen key equals `rec.option`, else `option`. Multi-select is ordered by question option definition; kind is `accept` iff selected set equals `rec.options`; empty selection unstages. |
| Thread | `{q,type:"thread",text}` | Staged; sent in batch. |
| Defer / reopen | `{q,type}` | Staged. Page offers defer only for open/reopened questions; other states offer reopen. Reopen is serializable, but test coverage is partial. |
| Explore | `{q,type:"explore"}` | Immediate separate send. |
| Visualize | `{type:"visualize",subagent}` | Immediate separate send. |
| Visual feedback | `{type:"visual-feedback",text,subagent}` | Staged in visual panel; included in next batch. |
| Finish | `{type:"finish",subagent?}` | Own confirmed send; `subagent` is present only when a visual exists. |

The page's staged `pending` list is trimmed when `seq <= agent.handled`. Resume reads state and pending events, applies every pending action in order, then acknowledges the last applied sequence in one patch. If no events are pending, no drain patch is specified. A pending Finish is completed and then the workflow stops; do not start another `serve` afterward.

`wait --after N` emits the next event with `seq > N`, exits 0 on event and 3 on timeout. Without `--after`, it snapshots `lastSeq` at process start, so already-on-disk events are not re-emitted. Default timeout is 480 seconds; polling is 250 ms; listener heartbeat is every 2 seconds. `pending` baseline is `(Number(agent.handled) || 0)`.

`GET /listener` returns `{listening,via,at,session}`. A `serve` process reports `via:"serve"` if `--monitor` is set or stdout's fd heuristic treats it as readable; the heuristic does not prove a live consumer. Otherwise the most recent `listener.json` wait heartbeat or `state.json` mtime is used as a 30-second freshness signal; neither proves an agent is currently listening.

### A5. HTTP routes and security order

| Request | Success behavior | Failure behavior |
|---|---|---|
| `GET /` | Serve `page.html`, resolved relative to the server module (not cwd), replacing `__GRILL_THEME__` with the global theme (`system` fallback); `text/html; charset=utf-8`. | Host/security guards run first. |
| `GET /state` | Reread `state.json` on every request; return parsed state as `application/json` and update last-good state. | If read/parse fails, return last-good state; if none exists, 404 `{error:"no state"}`. |
| `GET /listener` | Return listener contract in A4 as JSON. | Host/security guards run first. |
| `GET /events` | Return raw `events.jsonl` as `application/x-ndjson`, or empty body if absent. | Host/token guard may return 403; external consumer unknown. |
| `GET /visual` | Serve session `visual.html` as `text/html; charset=utf-8` with CSP `sandbox allow-scripts`. | 404 `{error:"no visual"}` if absent. |
| `POST /send` | On success append/send one event and return 200 JSON `{ok:true,seq}`. | Origin mismatch → 403 `{error:"cross-origin request rejected"}`; invalid JSON → 400 `{error:"body must be JSON"}`; missing/empty/non-array actions → 400 `{error:"actions must be a non-empty array"}`; accepted oversized body → 413 `{error:"request body too large (limit 1 MB)}`. |
| `POST /theme` | Valid theme (`system`, `light`, `dark`) is persisted in global `ui.json`; return 200 JSON `{ok:true}`. | Origin mismatch → 403 `{error:"cross-origin request rejected"}`; invalid JSON or invalid theme → 400 `{error:"theme must be system, light or dark"}`; accepted oversized body → 413 `{error:"request body too large (limit 1 MB)}`; rejected writes do not persist. |
| Other | — | 404 JSON `{error:"not found"}`. |

Apply security checks in this order: Host allowlist; non-loopback LAN token; for body-reading POST routes, Origin check; then body reading/size handling and route validation. The Host allowlist lowercases and exact-matches configured self-host spellings, including loopback `127.0.0.1`, `localhost`, `::1`, and `::ffff:127.0.0.1`; exposed serve also adds its configured display/LAN hosts. A valid token admits an otherwise unmatched Host only on a non-loopback socket; loopback never gets that exception. Every non-loopback request requires the minted 16-byte random hex token, compared timing-safely. For `/send` and `/theme`, absent Origin or self-origin is allowed; otherwise a non-`"null"` Origin with valid LAN token is allowed, else 403. The body cap is 1 MiB and applies only to these body-reading routes after guards; oversized accepted requests return 413. An incomplete request socket is destroyed after 2 seconds.

The two POST routes do not gate on `Content-Type`; they parse the request body as JSON. For `/send`, parse failure yields the JSON-body error. For `/theme`, parse failure leaves the theme undefined and yields the theme-value error.

### A6. Page interaction contract

- Poll `/state` and `/listener` every 1 second. Mark server gone after 3 seconds without contact. Working/pending grace is 5 minutes; draw grace is 10 minutes.
- Selection fallback prefers an open question in the latest round, then any open question; if none is open, select the last question, or none if there are no questions. Recalculate only after pending entries drain when selection is no longer open/reopened, or when the selected id is absent; do not jump on every state change.
- Stage answer/thread/defer/reopen and visual feedback locally; a single Send commits the batch. `explore` and `visualize` send immediately. Finish requires confirmation; the confirmed Finish send includes staged actions before the `finish` action, and a completed Finish locks the page.
- Ctrl/Meta+Enter: if an unlocked compose field has non-empty text, stage that draft; otherwise send the staged batch. There is no option keyboard shortcut.
- localStorage key is `grill:<project>:<created>` with exact defaults `{staged:{},pending:[],drafts:{},view:"questions",vfeedback:[],subagent:true}`. On successful send, clear staged/vfeedback and append sent actions to local pending. Typed thread drafts are automatically carried into a send; free-text answer drafts are not.
- The visual view is active only if the stored view is `visualize` and `visual.version >= 1`. The iframe source is `/visual?v=<version>` and reloads only when version changes. The page renders `visual.stale`; the agent/SKILL flow is responsible for setting it.

### A7. Visual lifecycle and Finish contract

One visual artifact belongs to one session. Use `prototype` for a UI topic and `diagram` otherwise; user feedback may change kind. First draw creates visual state with `version:0`, `stale:false`, empty thread, and drawing sequence; version 0 is not served as a file. Bump version only after a new file lands. Do not create a file without a version bump or bump without a new file.

Draw only on first Visualize, explicit Regenerate, visual feedback, or Finish reconciliation. Ordinary answer/reopen/recommendation changes that affect an existing visual set `visual.stale:true` only; they do not redraw or change file/version/time/note. While a draw is in flight, further draw requests queue as text bullets. The newest queued request determines subagent versus inline mode; recover the mode from the originating event because the queue stores text only. Successful queued inline work returns agent to waiting and leaves `handled` unchanged. First-draw failure removes the visual and sets a top-level note; redraw failure clears drawing and records an agent-thread message without bumping version.

Finish is ordered:

1. Write a self-contained doc at `doc` (default `docs/<slug>-design.md`) with: summary; Terms/Avoid; Why; Locked decisions and option/axis rating table for durable questions; Routine choices; Verified facts; Risks; Deferred/reopen conditions; Open threads. Do not include importance levels.
2. Patch `finished.doc` and `agent.status:"waiting"`; on a page Finish send, include handled in the same patch.
3. If a visual exists, reconcile it with every answered question before export. When no draw is in flight, it is not stale, and nothing disagrees, copy `visual.html` next to the doc using the same slug and `-visual.html` suffix; set `finished.visual`. Otherwise request/await one reconciling draw, then export and patch `finished.visual`.
4. Once exports are complete and no draw is in flight, stop Monitor or the server according to Wait mode.
5. Print one line with the doc path and visual path, if any; stop the workflow. Do not start `serve` again after Finish.

### A8. Markdown contract

`esc(s)` computes `String(s ?? "")` and escapes `&`, `<`, `>`, `"`, and `'`. `formatInline` applies bold (`**…**`) and italic (`*…*`, word-bounded `_…_`) transformations to already-escaped text. `md` escapes first, protects single-line backtick code spans, then applies inline formatting and links. Only absolute HTTP(S) URLs matching the existing safe-URL rule become links; generated anchors use `target="_blank"` and `rel="noopener noreferrer"`. Unsafe, relative, protocol-relative, and fragment URLs remain escaped text. There is no block Markdown. Keep the page-inline copy in parity with `markdown.mjs`.

### A9. Timing and failure values

| Behavior | Required value |
|---|---:|
| Listener freshness | 30 seconds |
| Wait heartbeat | 2 seconds |
| Wait polling | 250 ms |
| Wait default timeout | 480 seconds |
| Detached-ready deadline | 10 seconds |
| Detached-reuse `/listener` probe timeout | 2 seconds |
| `url` retry interval / default timeout | 100 ms / 5 seconds |
| Request body cap | 1 MiB |
| Incomplete oversized-request socket close | 2 seconds |
| Page poll / server-gone threshold | 1 second / 3 seconds |
| Draw grace / working-pending grace | 10 minutes / 5 minutes |

The exact diagnostic strings and HTTP error bodies are listed in A11. Missing session and patch validation errors exit 2; `url` timeout, explicit occupied port, detached startup, server, and state-write failures use exit 1; wait idle is exit 3. Preserve whether each error goes to stderr or an HTTP response. Do not infer exact test coverage from the source-assertion table.

### A10. External unknowns retained

The following are explicitly outside the app contract until directly observed: Monitor subscription and event delivery after a turn (U1); portability/meaning of the stdout fd heuristic across harnesses (U2); CI outcomes on the dirty source tree (U3); GitHub Pages deployment state (U4); Mermaid CDN availability in the sandbox (U5); Wait-mode harness turn lifetime/polling (U6); Markdown inputs beyond the located parity cases (U7); concurrent process behavior against one session (U8); and external consumers of `GET /events` (U9). The initial rebuild must preserve repository-defined behavior without inventing guarantees for these unknowns.
### A11. Exact diagnostics and HTTP errors

| Condition | Required output | Exit/status |
|---|---|---|
| Missing `--session` | `grill: --session <dir> is required` on stderr | 2 |
| Session directory absent | `grill: no such session folder: <dir>` on stderr | 2 |
| `--lan` with `--host` | `grill: use --lan or --host <addr>, not both` | 2 |
| `--lan`, no LAN IPv4 | `grill: --lan needs a LAN IPv4 interface and none was found` | 2 |
| Empty `--host` | `grill: --host needs an address` | 2 |
| `--open-command` without program path | `grill: --open-command needs a program path` | 2 |
| `--open` with `--open-command` | `grill: use --open or --open-command <program>, not both` | 2 |
| `--monitor` with `--detach` | `grill: --monitor cannot be combined with --detach` | 2 |
| `--open-command` or `--file` without path | `grill: --open-command needs a program path` or `grill: --file needs a path` | 2 |
| Explicit occupied port | `grill: server error: <msg>` | 1 |
| Detached startup failure | `grill: serve --detach: <why>[: <last log line>]; see <log>` | 1 |
| `url` timeout | `grill: no running server for <session>` | 1 |
| TTY stdin without `--file` | `grill: no patch: pipe a JSON patch on stdin or pass --file <path>` | 2 |
| Empty patch | `grill: empty patch: send a JSON object shaped like state.json` | 2 |
| Invalid patch JSON | `grill: the patch is not valid JSON (state.json unchanged): <msg>` | 2 |
| Missing state file | `grill: no state.json in <session>; \`new\` creates it` | 2 |
| Invalid state JSON | `grill: state.json in <session> is not valid JSON, so it was not patched: <msg>` | 2 |
| Validation failure | `grill: patch rejected (state.json unchanged): <msg>` | 2 |
| Unexpected patch/merge failure | `grill: could not apply the patch (state.json unchanged): <msg>` | 2 |
| Patch file unreadable / stdin unreadable | `grill: cannot read the patch file <path>: <code|msg>` / `grill: cannot read the patch from stdin: <code|msg>` | 2 |
| State write failure | `grill: could not write state.json: <code|msg>` | 1 |
| Unknown command | `grill: usage: server.mjs new|serve|sessions|pending|wait|url|patch [--session DIR] ...` | 2 |

`die` writes only to stderr. Unexpected uncaught command failures are reduced to one line and exit 1. Substitution values such as `<msg>`, `<path>`, `<session>`, and `<code>` are runtime values; preserve the literal prefix and formatting.

| HTTP condition | Required response |
|---|---|
| Host rejected | 403 `{"error":"unrecognized Host header"}` |
| Missing/invalid token on non-loopback socket | 403 `{"error":"missing or invalid LAN token"}` |
| Rejected Origin on `/send` or `/theme` | 403 `{"error":"cross-origin request rejected"}` |
| Invalid `/send` JSON | 400 `{"error":"body must be JSON"}` |
| Invalid `/send` action array | 400 `{"error":"actions must be a non-empty array"}` |
| Invalid JSON or invalid theme for `/theme` | 400 `{"error":"theme must be system, light or dark"}` |
| Accepted oversized body | 413 `{"error":"request body too large (limit 1 MB)"}` |
| No state available to `GET /state` | 404 `{"error":"no state"}` |
| No visual for `GET /visual` | 404 `{"error":"no visual"}` |
| Unknown route | 404 `{"error":"not found"}` |

The 413 body is sent after the request passes applicable Host/token/Origin guards. The server resumes and discards the rest of the body, then destroys an incomplete request socket after 2 seconds. For `/theme`, malformed JSON is treated as an invalid theme and uses the theme error body, not the `/send` JSON error.

### A12. Browser surface and visual style

Reproduce the following page hierarchy and visual rules; the existing page is not a blank canvas for a redesign:

```text
optional status banner
header: topic, doc path, expandable intent, Levels/Terms controls,
        Visualize + Use subagent, listener status, theme toggle, progress bar
three-pane desktop row:
  left: round/question navigation
  center: selected question card and answer controls
  right: discussion thread (or visual feedback in visual mode)
visual mode: visual occupies the left+center panes; feedback remains at right
footer: staged-action summary, warnings, Finish confirmation, Send button
```

Desktop uses a viewport-height grid: columns `260px / minmax(0, 1fr) / 33vw`; header and footer span all columns; panes scroll independently. The selected question column is capped at 680px. At widths ≤760px, panes become one page-scroll column, navigation is capped at 24vh, footer sticks to the bottom, and the visual pane is 78vh. Respect `prefers-reduced-motion`; progress indicators remain legible rather than freezing into a broken spinner.

Typography uses system sans (`-apple-system`, BlinkMacSystemFont, Segoe UI, Helvetica, Arial) for controls/body and Iowan Old Style/Charter/Georgia serif for the topic, question headings, and option keys. Keep the palette tokens:

| Token | Light | Dark |
|---|---|---|
| background | `#f7f4ee` | `#16130f` |
| panel | `#ffffff` | `#1e1a15` |
| primary ink | `#1f1c18` | `#ece7dd` |
| secondary ink | `#625b51` | `#b3aa9c` |
| rule | `#e6e0d4` | `#322c24` |
| hover | `#efebe3` | `#2a241d` |
| accent | `#9a3a26` | `#d9d1c3` |
| success | `#3d6b4a` | `#7fb08d` |
| staged/warning | `#b8791f` | `#d9a441` |
| preference/“Your call” | `#5d4a86` | `#b4a2e0` |

`system` follows OS color scheme; the theme button cycles `system → light → dark → system` and persists via `POST /theme`. Answered states use success color; open/reopened use accent; staged/pending use staged color; `careful` (“Decide carefully”) uses the careful accent, `yours` (“Your call”) uses preference color, `check` is “Check”, and `skim` is “Skim”. Recommended options are outlined as recommended; a `yours` question says “My lean” and has no rating chips. Use semantic native controls and preserve existing keyboard/focus behavior; do not make color the only status signal.

The selected-question card shows its id/round and dependency/update/status crumbs, optional importance pill and reason, title/body, ordered options with recommendation/lean and rating chips, recommendation rationale, staged/pending markers, free-text answer entry, and defer/reopen controls. The right pane shows the question discussion and exploration pros/cons table; in visual view it becomes visual feedback. Terms and importance levels open as header popovers; the footer always summarizes staged, sent, and unstaged typed answers and contains Send/Finish.

### A13. Acceptance scenarios

These are required future verification scenarios, not tests run for this specification:

1. **Session start/restart:** create a session outside Git and inside a Git worktree; verify key derivation, exact initial state, empty event file, printed JSON, session listing order/filter, and persistence across server restart.
2. **Patch semantics:** cover one-level `agent`/`visual` merge, append fields, question/term keying, root null deletion, unknown-id defaults/rejections, axis changes with/without ratings, timestamp fill/explicit values, invalid merged state leaves file byte-for-byte unchanged, and atomic replacement.
3. **CLI outputs/errors:** verify command-specific JSON/raw/plain URL output; flags and conflicts; explicit/remembered port behavior; detached ready/reuse/failure; Wait 0/3 exit; stderr-only diagnostics and exact messages in A11.
4. **HTTP routes/security:** exercise each route, last-good-state fallback, 404s, Host allowlist, LAN token and timing-safe path, Origin cases (absent/self/foreign/`null`), 1 MiB boundary/413, and guard precedence. Verify no rejected write mutates events/theme.
5. **Event loop:** send an action and assert exact line equality/order between `events.jsonl` and stdout; verify `pending` handled baseline and raw line, Wait explicit/default `--after`, timeout, heartbeat, and duplicate-sequence risk remains outside the one-server assumption.
6. **Question UI:** verify round navigation/selection fallback; single/multi recommendation, free text, thread, defer/reopen, staging/reconcile after send/reload, typed draft carry rules, Ctrl/Meta+Enter, localStorage isolation, and finished locking.
7. **Visual lifecycle:** verify first-draw state, versioned iframe, sandbox/CSP, stale flag rendering without inference, explicit regenerate, queued redraw/subagent mode, failures, Finish reconciliation/export, and stop-after-Finish.
8. **Theme/Markdown/responsive:** cycle all theme values and reload; compare page-inline and module Markdown on existing parity cases plus safe/unsafe URLs; verify 760px responsive transition and reduced-motion behavior.
9. **Compatibility matrix:** run Node syntax checks, all `node:test` files, the four standalone E2E scripts, and configured OS/Node CI matrix in the clean rebuild worktree. Record actual outcomes; none are established by this document or the as-is snapshot.
The four standalone browser E2E scripts are `test/page.e2e.mjs`, `test/manual-visual.e2e.mjs`, `test/subagent-toggle.e2e.mjs`, and `test/listener.e2e.mjs`; run each with the documented `PLAYWRIGHT_PKG` setup. CI syntax checks should cover `server.mjs`, `markdown.mjs`, `test/*.mjs`, and any retained demo script. These commands are future implementation gates, not results from this specification.

### A14. Exact state/patch validation messages

The following are the inner validator/merge messages placed inside the `patch rejected (state.json unchanged): <msg>` wrapper. The outer CLI uses one-line whitespace normalization and the `grill: ` stderr prefix.

| Invalid input | Exact inner message |
|---|---|
| Optional top-level string field | `<field> must be a string` |
| `finished` not an object | `finished must be an object ({"doc","visual","at"})`; a supplied `finished.doc`, `.visual`, or `.at` with wrong type is `finished.<field> must be a string` |
| `agent` not object / invalid member | `agent must be an object`; `agent.status must be "waiting" or "working"`; `agent.since must be an ISO time string`; `agent.handled must be a whole number (the seq of the last handled send)` |
| `terms` not array / malformed entry | `terms must be an array`; `terms[i] needs a string term`; `term "<term>": def must be a string`; `term "<term>": avoid must be an array of strings` |
| Invalid axes array or member | `axes must be a non-empty array of {"key","name"}; leave it out (patch null) for the default four`; `axes[i] must be {"key","name"} with a non-empty string key and name`; `axis key <key> appears twice in axes` |
| `questions` missing or not array | `questions must be an array` |
| Invalid question identity | `questions[i] needs a string id`; `question id <id> appears twice` |
| Invalid required question member | `<id>.round must be a number`; `<id>.title must be a string`; `<id>.status must be one of open|answered|deferred|reopened`; `<id>.rec must be an object ({"option","why"}, {"options","why"} or {"text","why"})` |
| Invalid question recommendation/options | `<id>.rec.<field> must be a string`; `<id>.rec.options must be an array of option letters`; `<id>.options must be an array of {"k","text"} with string k and text` |
| Invalid question optional fields | `<id>.multi must be true or false`; `<id>.body must be a string`; `<id>.deps must be an array of question ids`; `<id>.durable must be true or false`; `<id>.updated must be true or false` |
| Invalid level | `<id>.level must be one of skim|check|careful|yours`; `<id>.levelReason must be a string`; `<id>.levelReason is required with a level: a short line saying what drove it ("high stakes, close call")` |
| Invalid ratings | `<id> is a Your-call question (level "yours"), so its options carry no ratings: drop <path>`; `<path> must be an object from axis key to good|mixed|poor|na`; `<path>: <key> is not an axis of this grill (axes: <keys>)`; `<path>.<axis> must be one of good|mixed|poor|na` |
| Invalid answer | `<id>.answer.kind must be one of accept|option|text`; `<id>.answer.<field> must be a string`; `<id>.answer.options must be an array of option letters` |
| Invalid explore | `<id>.explore must be {"at","rows":[…]}`; `<id>.explore.at must be an ISO time string`; `<id>.explore.rows[i] must be {"option","pros":[…],"cons":[…]}`; `<path>.option must be a string`; `<path>.pros must be an array of strings`; `<path>.cons must be an array of strings` |
| Invalid thread message | `<path> must be an array`; `<path>[i] must be {"who":"user"|"agent","text":"…","at":"ISO"}` |
| Invalid visual | `visual must be an object`; `visual.kind must be "prototype" or "diagram"`; `visual.version must be a whole number`; `visual needs kind and version; the first Visualize draw creates it (version 0)`; `visual.stale must be true or false`; `visual.<field> must be a string`; `visual.drawing must be {"since":"ISO","seq":N}`; `visual.queued must be an array of strings` |
| Axes changed while ratings remain in both old and new state | `axes cannot change while ratings remain; choose axes before rating options` |


Merge-time validation failures use these exact messages:

| Invalid input | Exact inner message |
|---|---|
| Patch root not object | `the patch must be a JSON object shaped like state.json` |
| `agent`/`visual` one-level value not object | `<where> in a patch must be an object` |
| `__proto__` at a checked object boundary | `"__proto__" in <where> is not a state.json field` |
| Append field value not array | `<where> in a patch must be an array of the new entries to append` |
| Existing append target not array | `<where> in state.json is not an array` |
| Invalid `questions` patch/list | `questions in a patch must be an array of entries, each with an id`; `questions in state.json is not an array`; `every question entry in a patch needs a string id` |
| Unknown question without title | `no question "<id>" in state.json (ids: <ids>); a new question needs round, title, and rec` |
| New question missing required keys | `new question <id> needs round`, `new question <id> needs rec`, or `new question <id> needs round and rec` |
| Invalid `terms` patch/list | `terms in a patch must be an array of entries, each with a term`; `terms in state.json is not an array`; `every term entry in a patch needs a string term` |

### A15. Companion agent operating contract

The application includes an agent workflow as well as a server and page. The following rules define that workflow; they are not server-side authorization or validation rules.

**Start a grill**

1. Run `new --topic --intent --doc`. `topic` is the title, `intent` is the user's goal in their own words in one or two sentences, and the default doc is `docs/<slug>-design.md`. Omit intent only when the topic is a bare phrase with no goal attached.
2. Patch the first round: one to three independent questions; each has level and level reason, recommendation and why, options/ratings as appropriate, and terms. Change axes only in this round-one patch. Set `agent.status:"waiting"`.
3. Use persistent Monitor only if the harness subscribes to foreground `serve --monitor` stdout and delivers lines after the turn ends. Otherwise use Wait mode; do not infer harness support from the server's stdout heuristic.
4. On initial start, `--open` may be used once; use `--lan` only for a second machine and include its tokenized URL. Resume never uses `--open`.
5. Print one terminal line with URL(s), question count, and doc path.

**Interview policy**

- Explore the repository/source when an answer can be established there; do not substitute a user question for available evidence.
- Build frontier rounds of one to three questions with dependency links. When the decision tree is exhausted, add no more questions and state that Finish is next.
- A question has title/body, usually two to four options (or `options:[]` plus `rec.text` when no options are sensible), and a recommendation/why that names the trade-off. Ratings use the active axes. `why` identifies the weakest axis or explicitly says when one option is best on every axis.
- Level meaning: `skim` = low stakes; `check` = real stakes with a clear answer; `careful` = high stakes and a close call; `yours` = preference where the agent only has a lean. `yours` questions have no rating chips. Default axes are `ux`, `correct`, `risk`, `cost`; if replaced, choose once in the round-one patch.
- `multi:true` is allowed only for non-excluding choices, with `rec.options` and no “all of the above.”
- Maintain `terms`; use `explore` to research options when useful instead of asking the user. Explore rows correspond to options and normally have two to four honest pros and cons each; this is authoring guidance, not server validation.
- A `durable` decision must be hard to reverse, surprising, and a real trade-off. Durable decisions shape the final doc; importance levels do not.

**Handle every send**

1. Patch `agent.status:"working"`.
2. Apply each action in array order. Answer copies `kind` and option/options/text and marks answered. Thread appends the send timestamp and an agent reply without answering the question. Defer marks deferred. Reopen marks reopened, clears answer, and records the reason in thread. Explore records per-option pros/cons and may update the recommendation. Visualize draws. Visual feedback appends user/agent messages and requests a redraw (queued if a draw is active). Finish follows the Finish contract in A7.
3. If an answered question is contradicted, retain the recorded answer, reopen it, add a quoted thread note, move the recommendation to the implied option, and set `updated:true`. A changed recommendation on an open question sets `updated:true`; once answered, it is false.
4. Build the next frontier round (maximum three); update visual stale state only when an ordinary answer/reopen/recommendation change affects the existing visual.
5. Acknowledge the send in one patch that sets `agent.status:"waiting"` and `handled` to that send's sequence. Never acknowledge before applying all actions. Print one concise terminal line identifying the handled send, affected questions, next round, and visual status.

Every `{"type":"send"}` monitor line is user input and is handled immediately in that turn; `ready`, errors, and process exit are status. A visual subagent completion is another wake-up and is handled in that turn. In Wait mode, drain `pending` in order, then call `wait --after <handled>`; timeout means wait again. Resume reads state and pending actions, applies them in order, acknowledges once, then serves without `--open`. If nothing is pending, do not send a drain patch.

**Visual drawing contract**

- Inputs: session state, current `visual.html` on redraw, and project context for an existing-app prototype. Questions are the source of truth: answered decisions are drawn as settled; open/reopened/deferred decisions are shown as recommendations with an explicit “assumed” marker. Never draw a contradiction.
- Produce one self-contained `visual.html`, inline CSS/JS, system fonts, and no external assets/network except the optional Mermaid CDN for diagrams with more than roughly 15 nodes. Include an HTML comment recording topic, question ids/phrases, assumed regions, and redraw changes.
- Prototype: a working page with plausible data; for an existing app, reproduce the real page chrome and relevant style tokens. Diagram: labeled nodes/edges and a legend, using inline SVG or HTML/SVG; Mermaid CDN is optional above the size threshold.
- Default to a background subagent. `subagent:false` means inline drawing this turn. While a background draw runs, continue handling sends. On landing, confirm the file exists and mtime advanced before bumping version; publish version/note and clear drawing. Process queued requests in order, using the newest request's subagent mode (read the originating event because the queue stores text only). Never bump version without a new file.
- First-draw failure removes `visual` and sets a top-level note. Redraw failure clears `drawing`, reports an agent thread message, and does not bump version.

Terminal text that unambiguously answers the current question is recorded like a page send but does not advance `agent.handled`; if ambiguous, ask which question it answers in one line. Terminal text may also change `doc`.