# 40 — Workflows, state, and failure paths

Sequence and failure models for the behaviors that matter to a rebuild.
Labels per the manifest conventions; full sourcing in
[50-evidence-matrix.md](50-evidence-matrix.md). Source paths are relative to
`../grill-with-ui/`.

## Timing constants (Observed, `server.mjs`)

| Constant | Value | Where | Meaning |
|---|---|---|---|
| `LISTENER_FRESH_MS` | 30 000 ms | `server.mjs:158` | A listener heartbeat older than 30 s counts as stale |
| `HEARTBEAT_MS` | 2 000 ms | `server.mjs:159` | `wait` heartbeat interval |
| `wait` poll interval | 250 ms | `server.mjs:494` | `setTimeout(tick, 250)` |
| `wait` default timeout | 480 s | `server.mjs:480` | `Number(o.timeout ?? 480) * 1000` |
| Detach readiness deadline | 10 000 ms | `server.mjs:458` | `Date.now() + 10_000` while probing the child |
| Readiness probe fetch timeout | 2 000 ms | `server.mjs:436` | `AbortSignal.timeout(2000)` on `/listener` probe |
| Body cap | 1 048 576 bytes (1 MiB) | `server.mjs:292` | `MAX_BODY = 1024 * 1024` |

## Workflow: session patch round

```mermaid
sequenceDiagram
    participant A as Agent/harness
    participant C as CLI (cmdPatch:771)
    participant S as state.json
    participant H as HTTP server (cmdServe:244)
    participant U as Browser SPA

    A->>C: patch --session DIR <patch>
    C->>S: read current state
    C->>C: applyPatch merge (:631)
    C->>C: validateState(merged) (:656)
    alt merged state invalid
        C-->>A: error, state file untouched
    else valid
        C->>S: atomic write
    end
    U->>H: GET /state (poll)
    H-->>U: merged state
    U->>U: stage answers in localStorage
    U->>H: POST /send
    H->>H: append event to log BEFORE stdout (:366)
    H-->>A: stdout JSONL send event (or wait poll sees it)
```

**Observed** end to end except the browser staging steps, which are
**Observed** in `page.html` but exercised here only as composition.

## Workflow: detached serve readiness

`serve --detach` → `serveDetached` (`server.mjs:440`) spawns the child, then
polls the child's `/listener` endpoint (preserving any `?t=` LAN token,
`server.mjs:435`) with per-fetch 2 s timeouts until a 10 s overall deadline
(`server.mjs:458`). **Observed.** Failure path: deadline expiry without a
successful probe → startup reported as failed; exact error surface
**Observed** only as the deadline constant — message wording not cited here.

## Workflow: listener detection

- Explicit: `--monitor` declares that the harness subscribes to this
  foreground process's stdout; mutually exclusive with `--detach`
  (`server.mjs:261`, comment `server.mjs:280`). **Observed.**
- Implicit: `stdoutIsRead()` (`server.mjs:163`) inspects the stdout pipe to
  guess whether anyone reads it. **Observed** as code; its correctness is
  **Unknown** — it is an OS/runtime descriptor heuristic and is not a portable
  contract (also flagged in the audited seed `docs/current-behavior.md`).
- Freshness: a listener is reported current only if its heartbeat is within
  `LISTENER_FRESH_MS` = 30 s (`server.mjs:158`), via
  `listenerOf(session, selfListening)` (`server.mjs:167`), exposed at
  `GET /listener` (`server.mjs:356`). **Observed.**

## Failure and edge paths

| Path | Behavior | Label / evidence |
|---|---|---|
| Request body > 1 MiB | `413 { error: "request body too large (limit 1 MB)" }`; unread remainder is drained and discarded, socket destroyed after 2 s if the request never completes | **Observed** (`server.mjs:292`, `:306-311`) |
| Patch produces invalid merged state | Rejected by `validateState` after merge; no write | **Observed** (`server.mjs:631-656`, `cmdPatch` order) |
| Malformed question actions inside a patch | Only **shallow** validation of actions; deep shape errors can pass validation | **Observed** (current worktree source); consequences **Unknown** — unexercised in this mapping |
| `wait` timeout | After 480 s default (or `--timeout N`), `wait` exits; heartbeats every 2 s meanwhile | **Observed** (`server.mjs:480`, `:159`) |
| Stale listener | Heartbeat older than 30 s ⇒ listener reported not-listening | **Observed** (`server.mjs:158`, `listenerOf`) |
| `--monitor` + `--detach` | Hard error (`die`) | **Observed** (`server.mjs:261`) |
| Host/origin/token mismatch | Rejected by host/origin and LAN-token checks on non-loopback binds | **Observed** (checks present in handler; exact status codes not re-cited here — see `docs/current-behavior.md` seed) |
| Event-log missing | `GET /events` returns empty body rather than 404 | **Observed** (`server.mjs:357`) |

## State model (session lifecycle)

```mermaid
stateDiagram-v2
    [*] --> Created: new (cmdNew:86)
    Created --> Open: patch adds questions (cmdPatch:771)
    Open --> Open: patch merges further state (validate-after-merge)
    Open --> Answered: POST /send appends event (:366)
    Answered --> Open: next patch round
    Open --> Served: serve / serve --detach (:244/:440)
    Served --> Open: process exit / detach end
    Open --> Finished: finished marker in state (:133 lists finished)
    Finished --> [*]
```

Transitions shown are those directly evidenced in source; whether `finished`
is ever set by the current CLI itself or only by external convention is
**Unknown** (not traced in this mapping).
