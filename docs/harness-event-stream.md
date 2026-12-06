# Harness Event Stream (HES)

Technical specification of the stdout-based agent notification mechanism used by the
Planorama server. Written to be self-contained: a reader in a fresh session can understand,
discuss, or re-implement the mechanism from this document alone.

Sections are split into **Current implementation** (verified facts about the as-built Node
code), **Protocol concept / portable contract** (what a compatible port or harness must
provide), and **Open / not guaranteed** (known limits that must not be treated as guarantees).

## 1. Purpose and explicit boundary

HES is a **one-way, server → harness notification channel**. The local HTTP server emits one
JSON record per line on its own stdout when the browser submits a user action; a consuming
harness reads those lines and forwards them to the agent, which wakes up and processes the
submission.

HES is **not** full bidirectional agent communication:

- The stream carries no agent replies, acknowledgements, or commands back to the server.
- The agent never writes to the stream. It updates the shared session state through the
  existing `patch` CLI, which atomically rewrites `state.json`; the browser polls `/state`.
- The only acknowledgement concept that exists is the agent setting `agent.handled` to the
  highest `seq` it has processed (via `patch`), which gates what `pending` replays. There is
  no per-event receipt handshake.

Facts about state and files are in [`current-behavior.md`](current-behavior.md) (historical
pre-SvelteKit baseline — its file citations target the old source); project history is in
[`handoff.md`](handoff.md) (historical).

## 2. Current implementation: end-to-end flow

Source references are relative to this repository. The CLI and server wrapper is
`../skill/server.mjs` (cited as `server.mjs`); the page-facing endpoints live in the
SvelteKit app under `../website/src/routes/` and are cited by path.

```
browser --POST /send--> server --append--> <session>/events.jsonl
                            \
                             +--write same line--> stdout
                                                    |
                                        consuming harness reads & forwards to agent
                                                    |
                                        agent applies changes via `patch` CLI
                                                    (rewrites state.json; sets agent.handled)
```

1. The browser's Send button POSTs `{actions: [...]}` to `/send`
   (`../website/src/routes/send/+server.js:33`).
2. The server builds one JSONL record, **appends it to `events.jsonl` first**, then writes the
   **identical line** to stdout (`../website/src/routes/send/+server.js:52-53`).
   Append-before-print means a crash after the append still leaves the event replayable on
   disk.
3. A consuming harness (the "Monitor" pattern) has launched `serve` as a foreground child and
   subscribed to its stdout. Each forwarded `send` line wakes the agent.
4. The agent reads the event, applies its effects by calling `patch --session DIR` (which
   validates and atomically replaces `state.json` via same-directory temp file + rename,
   `server.mjs:57-62,789-815`), and acknowledges consumption by setting
   `agent.handled` to the event's `seq` in `state.json`.
5. `pending --session DIR` replays original event lines whose `seq` exceeds `agent.handled`
   (`server.mjs:141-148`), so unacknowledged events survive restarts.

## 3. Current implementation: record format

All records are single-line JSON, UTF-8, newline-terminated. Two record types exist today.

### `ready` — always first

Printed once when the server reports listening (`server.mjs:433`):

```json
{"type":"ready","url":"http://127.0.0.1:PORT/","session":"/abs/session/dir","lanUrl":"..."}
```

- `lanUrl` is optional and present only when the server actually listens beyond loopback.
- The detached (`--detach`) variant of `ready` adds `pid`, `log`, and sometimes `already:true`
  (`server.mjs:462,482`).

### `send` — one per browser submission

Emitted by `POST /send` (`../website/src/routes/send/+server.js:45-53`):

```json
{"type":"send","seq":3,"at":"2026-12-03T07:00:00.000Z","session":"/abs/session/dir","actions":[...]}
```

- Fields, exactly: `{type, seq, at, session, actions}`.
- `seq` starts above the existing maximum in `events.jsonl` (captured at server startup as
  `GRILL_SEQ_BASE`) and survives server restart (`server.mjs:114,293-295`,
  `../website/src/routes/send/+server.js:35`).
- `actions` must be a non-empty array; invalid bodies are rejected with 400.
- The stdout line and the `events.jsonl` line are byte-identical (the same string is written
  to both, `../website/src/routes/send/+server.js:52-53`).

### Channel discipline

- stdout is protocol-only: `print()` writes JSON records to stdout
  (`server.mjs:53`).
- All diagnostics go to stderr (`die()` writes `grill: <msg>` to stderr,
  `server.mjs:55`); open-command failures also report to stderr without
  touching stdout (`server.mjs:208-230`).

## 4. Protocol concept / portable contract

- **Transport is language-neutral.** HES is "newline-delimited JSON on process stdout".
  Nothing in the contract requires Node, JavaScript, or any Node API. `fstat`, `tty.isatty`,
  and process spawning in the current code are implementation details of the Node port.
- **Harness obligations.** A compatible harness must:
  1. launch `serve` (or a ported equivalent) as a foreground child process,
  2. read its stdout line by line,
  3. parse each line as JSON and forward `send` records to the agent as wake-up events.
- **No plugin installation.** The harness interacts with the process purely through standard
  process I/O. There is no harness-side plugin, SDK, or runtime dependency to install.
- **Not automatic.** Support is opt-in per harness: the harness must implement the
  launch/read/forward loop. Do not imply that every agent harness understands HES; a harness
  without this loop should use the `wait` alternative in §6.
- **Preserved invariants for a port:** append-before-print ordering, byte-identical stdout and
  `events.jsonl` records, `ready` before any `send`, stderr kept free of protocol records, and
  monotonic `seq`.

## 5. Current implementation: the `stdoutIsRead()` listener heuristic

The server uses a heuristic to decide whether its own stdout has a reader, which feeds the
`/listener` endpoint the page polls to warn "no agent is listening".

Exact current logic (`server.mjs:159-162`):

```js
function stdoutIsRead() {
  if (tty.isatty(1)) return false;
  try { const s = fs.fstatSync(1); return !(s.isFile() || s.isCharacterDevice()); } catch { return true; }
}
```

| fd 1 condition | Result |
|---|---|
| TTY (terminal) | `false` — nobody listening |
| fstat succeeds, regular file or character device | `false` |
| fstat succeeds, anything else (e.g. pipe, socket) | `true` |
| fstat throws | `true` — "if stdout cannot be inspected, assume a pipe: a false 'nobody listening' is the worse error" (source comment, `server.mjs:156-158`) |

Why this is unreliable **even in Node**: it classifies the descriptor type, not the presence of
a live reader. A pipe whose reader has exited still reports as a pipe; a redirected file that
is actively tailed reports "not listening". It is a proxy, not a receipt.

Scope of influence: the result only feeds `selfListening` (`o.monitor === true || stdoutIsRead()`,
`server.mjs:281`) and thereby the `via: "serve"` answer of the `/listener`
route (`../website/src/routes/listener/+server.js:15-17,42-45`). It changes nothing about the
event stream itself, delivery, ordering, or durability.

`--monitor` bypass: when the skill launches `serve` in a harness that genuinely subscribes to
stdout, it passes `--monitor`, which sets `selfListening` unconditionally and skips the
heuristic (`server.mjs:280-281`). `--monitor` is rejected in combination
with `--detach` (`server.mjs:248`), because detached stdout goes to a log
file, not to the harness.

**This heuristic is current behavior, not part of the HES contract.** A port may replace or
drop it; only the record stream in §3–§4 is contractual.

## 6. Current implementation: `wait` — the alternative for harnesses without a Monitor

For agents whose harness cannot hold a foreground process with a subscribed stdout, the same
guarantees are delivered by polling the durable log instead of reading stdout:

- `wait --session DIR [--after N] [--timeout S]` polls `events.jsonl` every 250 ms and prints
  the first line whose `seq > after`, then exits 0 (`server.mjs:491-516`).
- `--after` defaults to the current last sequence at startup (everything already on disk counts
  as seen); the wait-mode workflow passes `--after <agent.handled>` explicitly so a send that
  lands during boot is not skipped.
- Default timeout is 480 s; on timeout the process exits with code **3** and prints nothing.
  Timeout is not an event: the agent simply re-issues `wait`.
- While waiting it writes a heartbeat to `<session>/listener.json`
  (`{via:"wait", pid, at}`) every 2 s (`HEARTBEAT_MS`), which `/listener` treats as a sign of
  life together with recent `state.json` mtime; listener freshness is 30 s
  (`LISTENER_FRESH_MS`) (`server.mjs:155,504-507`,
  `../website/src/routes/listener/+server.js:13,15-39`).
- `serve --detach` starts the same server detached with stdout/stderr redirected to
  `<session>/serve.log`, waits up to 10 s for ready metadata, prints one `ready` JSON line, and
  exits; it refuses to start a duplicate when a live server already answers for the session
  (`server.mjs:449-489`). **Because detached stdout is a log file, not a
  harness pipe, `wait` is the wake-up path in detach mode** — the durable `events.jsonl` log
  makes the two paths equivalent.

## 7. Open / not guaranteed

- **No stdout acknowledgement.** Nothing confirms that a forwarded line was read or acted on.
  The only acknowledgement is the agent-side `agent.handled` marker, which is advisory and
  polled, not a handshake.
- **The descriptor heuristic does not prove receipt.** `stdoutIsRead()` guessing "pipe" means
  "some process holds the read end", not "a harness will forward this to an agent". See §5.
- **Windows behavior unverified.** The TTY/fstat classification is POSIX-tested; how Node
  reports redirected handles on Windows (file vs character device vs pipe) has not been
  verified. Treat the heuristic as untested on Windows.
- **No Deno equivalence established.** The current source is Node; Deno API compatibility,
  detach behavior, and descriptor inspection are testable port decisions, not assumed
  equivalence (see the caveat in [`current-behavior.md`](current-behavior.md)). The stale Deno
  plans in [`architecture-and-migration.md`](architecture-and-migration.md) are **not** current
  decisions and were not used for this document.
- **Single consumer.** HES assumes one harness reads the stream; fan-out to multiple harnesses
  or agents is out of scope.
