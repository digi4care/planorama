# 20 — Capabilities and use cases

Entry-point inventory for the full current app: CLI subcommands, HTTP routes,
and the use cases they compose. Labels per the manifest conventions; full
sourcing in [50-evidence-matrix.md](50-evidence-matrix.md). Source paths are
relative to `../grill-with-ui/`.

## CLI entry points

Dispatch: `server.mjs new|serve|sessions|pending|wait|url|patch`
(**Observed**, usage line `server.mjs:809`).

| Command | Implementation | Capability | Evidence |
|---|---|---|---|
| `new --topic T [--intent I] [--doc P]` | `cmdNew` (`server.mjs:86`) | Creates a session folder under `GRILL_HOME`; prints `{session,key,project,id,doc,intent}` as JSON | **Observed** (`server.mjs:4` header comment, `server.mjs:98-103`) |
| `serve` | `cmdServe` (`server.mjs:244`) | Starts the HTTP server for a session; `--monitor` declares a live stdout subscriber and **cannot be combined with `--detach`** | **Observed** (`server.mjs:261`, `server.mjs:280`) |
| `serve --detach` | `serveDetached` (`server.mjs:440`) | Spawns a detached server process; waits for readiness via a `/listener` probe with a 10 s deadline | **Observed** (`server.mjs:435-436`, `server.mjs:458`) |
| `sessions` | `cmdSessions` (`server.mjs:123`) | Lists sessions with topic/intent/doc/created/finished metadata | **Observed** (`server.mjs:133`) |
| `pending` | `cmdPending` (`server.mjs:143`) | Reports sessions with unanswered questions | **Observed** (function; behavior per source) |
| `wait` | `cmdWait` (`server.mjs:473`) | Poll-based alternative to the stdout stream: polls every 250 ms, emits heartbeat every 2 s, default timeout 480 s, default `after` latched at process startup | **Observed** (`server.mjs:159` `HEARTBEAT_MS = 2000`; `server.mjs:480`; `server.mjs:494`) |
| `url` | — | Prints the URL for a session (incl. LAN `?t=` token form when applicable) | **Observed** (usage `server.mjs:809`; token-bearing URL handling `server.mjs:435`) |
| `patch` | `cmdPatch` (`server.mjs:771`) | Applies a state patch: validates the **merged** state, then writes atomically | **Observed** (`applyPatch` `server.mjs:631`, `validateState` `server.mjs:656`) |

**Doc discrepancy:** `../grill-with-ui/README.md` command synopsis omits
`--intent` and `--monitor`, both of which exist in source
(`server.mjs:4`, `server.mjs:261`). Recorded as a discrepancy in
[60](60-open-questions-decisions.md); the README itself is left unchanged.

## HTTP routes

All handled in `cmdServe`'s request handler (**Observed**, `server.mjs:349-376`):

| Route | Method | Capability | Evidence |
|---|---|---|---|
| `/` | GET | Serves the SPA (`page.html`) | **Observed** (handler block `server.mjs:349` ff.) |
| `/state` | GET | Returns current session state JSON | **Observed** (`server.mjs:349`) |
| `/listener` | GET | Returns listener status from `listenerOf(session, selfListening)` | **Observed** (`server.mjs:356`, `listenerOf` `server.mjs:167`) |
| `/events` | GET | Returns the raw NDJSON event log (`application/x-ndjson`), empty if no log yet | **Observed** (`server.mjs:357`) |
| `/visual` | GET | Serves visual brief content under a CSP | **Observed** (`server.mjs:358`) |
| `/send` | POST | Appends the submitted event to the log **before** writing it to stdout | **Observed** (`server.mjs:366` ff.; ordering per current worktree source) |
| `/theme` | POST | Records theme selection | **Observed** (`server.mjs:376`) |

Cross-cutting HTTP behavior (**Observed**): host/origin checks and LAN token
validation on non-loopback binds; request body cap `MAX_BODY = 1024 * 1024`
(1 MiB) with `413 { error: "request body too large (limit 1 MB)" }` and the
remainder drained rather than buffered (`server.mjs:292`, `server.mjs:306-311`).

## Browser UI capabilities

- Single-file SPA; staging of answers in `localStorage`; polling of
  `/state`/listener endpoints. **Observed** (`page.html`).
- Markdown rendering with a renderer embedded in `page.html` that must match
  `markdown.mjs`; only absolute `http`/`https` links render as links, links
  open in a new tab, HTML is escaped. **Observed** (parity tests
  `test/page-markdown-parity.test.mjs:70-92`; 24 input cases at
  `test/page-markdown-parity.test.mjs:43-69`).
- Textual differences between the embedded renderer and `markdown.mjs` are
  tolerated **only** because the parity tests cover 24 inputs; they are not
  interchangeable implementations. **Inferred** (from the existence and shape
  of `test/page-markdown-parity.test.mjs`).

## Use cases

1. **Agent-driven question round.** Agent: `new` → `patch` (add questions) →
   `serve` (foreground with `--monitor`, or detached) → reads stdout JSONL or
   runs `wait` → user answers in browser → `/send` appends event → agent
   consumes answers. **Observed** (composition of the cited entry points).
2. **Human-driven session.** Human runs the same CLI commands directly; no
   harness pipe exists, so `wait`/polling replaces the stream.
   **Inferred** (from the existence of the `wait` alternative,
   `server.mjs:473`).
3. **Session triage.** `sessions`/`pending` enumerate and filter prior
   sessions from on-disk state. **Observed** (`server.mjs:123`,
   `server.mjs:143`).
4. **Visual brief review.** `/visual` serves rendered brief content
   (`visual-brief.md`) under CSP for browser inspection. **Observed**
   (`server.mjs:358`; `visual-brief.md` present in repo root).
5. **LAN sharing.** Non-loopback bind with token-guarded URLs for another
   machine on the network. **Observed** (token checks; `server.mjs:435`);
   optional LAN assertions exist in browser tests per
   `docs/current-behavior.md` (audited seed).

## Explicitly out of scope for this inventory

No net-new capabilities are proposed. The initial rebuild scope, per current
user intent, is this existing capability set with no additions; per-feature
keep/change/replace/drop remains a user decision (see
[60](60-open-questions-decisions.md)).
