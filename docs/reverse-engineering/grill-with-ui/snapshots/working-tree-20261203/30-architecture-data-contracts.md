# 30 — Architecture, data lifecycle, and contracts (C4 levels 2–3)

Structural model of the current system and the contracts between its parts.
Labels per the manifest conventions; full sourcing in
[50-evidence-matrix.md](50-evidence-matrix.md). Source paths are relative to
`../grill-with-ui/`.

## C4 level 2 — containers

```mermaid
flowchart TB
    subgraph proc["Node process: server.mjs"]
        dispatch["CLI dispatch<br/>(server.mjs:809)"]
        handlers["Command handlers<br/>cmdNew:86 · cmdSessions:123 · cmdPending:143<br/>cmdServe:244 · serveDetached:440 · cmdWait:473<br/>cmdPatch:771"]
        patcher["State engine<br/>applyPatch:631 · validateState:656"]
        http["HTTP handler<br/>routes server.mjs:349-376"]
        listen["Listener status<br/>listenerOf:167 · stdoutIsRead:163"]
    end

    spa["page.html — single-file SPA<br/>(embedded markdown renderer)"]
    md["markdown.mjs — standalone renderer"]
    state[("state.json per session<br/>(schema per validateState:656)")]
    events[("events (NDJSON log per session)")]
    stdout[/"stdout JSONL stream"/]

    dispatch --> handlers
    handlers --> patcher
    patcher -->|validate after merge, atomic write| state
    http --> state
    http --> events
    http -->|serve| spa
    http -->|"/send: append before stdout"| events
    http --> stdout
    listen --> http
    md <-.->|"parity pinned by 24-input tests<br/>test/page-markdown-parity.test.mjs"| spa
```

## Modules (C4 level 3, code level)

| Module | Role | Evidence |
|---|---|---|
| `server.mjs` | Entire CLI + HTTP server + state engine in one file; no external dependencies | **Observed** (function inventory `server.mjs:86-771`; usage `:809`) |
| `page.html` | Single-file SPA: rendering, localStorage staging, polling, theme, embedded markdown renderer | **Observed** (file; parity tests reference its inline functions, `test/page-markdown-parity.test.mjs:70-92`) |
| `markdown.mjs` | Standalone markdown renderer; parity-pinned to the SPA's embedded renderer | **Observed** (`test/page-markdown-parity.test.mjs`; `test/markdown.test.mjs`) |
| `visual-brief.md` | Content served via `/visual` under CSP | **Observed** (`server.mjs:358`; file present) |
| `test/` | Unit tests (`server.test.mjs`, `markdown.test.mjs`, `page-markdown-parity.test.mjs`) + 4 browser E2E scripts (`page.e2e.mjs`, `listener.e2e.mjs`, `manual-visual.e2e.mjs`, `subagent-toggle.e2e.mjs`) | **Observed** (file inventory). Test outcomes in this mapping: none run |

## Data lifecycle

1. **Creation.** `new` creates a session folder under `GRILL_HOME` and returns
   identity `{session,key,project,id,doc,intent}` (**Observed**,
   `server.mjs:98-103`).
2. **Mutation.** `patch` merges a patch into current state via `applyPatch`,
   validates the **merged** state with `validateState`, then writes the state
   file atomically (**Observed**, `server.mjs:631`, `:656`, `:771`).
   Validation is field-type checking (`topic`, `intent`, `doc`, `project`,
   `created`, `note` must be strings — `server.mjs:669`); question **actions
   are only shallowly validated** (**Observed**, per current worktree source;
   see [40](40-workflows-state-failures.md) failure notes).
3. **Serving.** The HTTP handler reads state and the event log from disk per
   request; `/events` returns the raw NDJSON bytes (**Observed**,
   `server.mjs:357`).
4. **Submission.** `POST /send` appends the event to the log **before**
   writing it to stdout, so the durable record precedes the transient stream
   (**Observed**, current worktree source, handler at `server.mjs:366`).
5. **Consumption.** The agent reads stdout JSONL, or polls via `wait`
   (250 ms poll, 2 s heartbeat, 480 s default timeout; `after` cursor latched
   at process startup) (**Observed**, `server.mjs:159`, `:480`, `:494`).

## Contracts

### State document (per session)

- Validated by `validateState` (`server.mjs:656`); merge/stamp rules in
  `applyPatch` (`server.mjs:631`). **Observed.**
- Patches are validated **after merge**, so a patch is rejected iff the merged
  result is invalid; a patch file is never validated in isolation.
  **Observed** (call order in `cmdPatch`/`applyPatch`).
- Writes are atomic (write-then-rename pattern per `cmdPatch` path).
  **Observed** (current worktree source).

### Event stream

- On-disk form: NDJSON log per session, served verbatim at `GET /events`.
  **Observed** (`server.mjs:357`).
- stdout form: JSONL `ready` and `send` events emitted by the serve process;
  `wait` is the documented polling alternative. **Observed** (`server.mjs:280`
  comment; `cmdWait` `server.mjs:473`). The detailed event schema is recorded
  in the audited seed `docs/harness-event-stream.md` (Planorama), which this
  snapshot reuses rather than duplicates; discrepancies, if any, are listed in
  [60](60-open-questions-decisions.md).

### Renderer parity

- The SPA's inline renderer and `markdown.mjs` are kept behaviorally equal by
  a 24-input parity suite covering inline markdown, link-scheme filtering
  (only absolute `http`/`https` linkify), placeholder/escape edge cases, and
  HTML escaping (**Observed**, `test/page-markdown-parity.test.mjs:43-92`).
  Parity beyond those 24 inputs is **Unknown**.

## Existing-doc reuse (audited seeds)

- `docs/current-behavior.md` (Planorama) — behavior baseline; consistent with
  this snapshot's CLI/route/limits facts. **Observed-consistent.**
- `docs/harness-event-stream.md` — event-stream detail; reused, not duplicated.
- `docs/architecture-and-migration.md` — migration recommendations; treated as
  **Recommendation**-class content, not current-system fact.
- Discrepancies between seeds and this snapshot are recorded in
  [60](60-open-questions-decisions.md); no seed doc was modified.
