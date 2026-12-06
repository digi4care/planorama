
# Capabilities (as-is)

## CLI surface (7 subcommands, dispatch server.mjs:805-810)

| Command | Behavior | Key refs |
|---|---|---|
| `new [--topic T] [--intent I] [--doc PATH]` | creates session dir + `state.json` (exact initial state in 30, "Data lifecycle") + empty `events.jsonl`; prints `{session,key,project,id,doc,intent}`. All three flags are optional; an absent or value-less flag yields `""` (typeof-string check). **`cmdNew` never reads `--session`** — `o.session` is ignored; the directory name always derives from the timestamp | server.mjs:86-103 |
| `serve --session DIR [--port N] [--host ADDR] [--lan] [--open] [--open-command P] [--monitor] [--detach]` | starts HTTP server; foreground or detached | server.mjs:244-470 |
| `sessions [--all]` | derives the project root from **cwd** (:124), lists that project's sessions newest-first (`created` desc, id tiebreak), **unfinished only unless `--all`**; prints `{session,id,topic,intent,doc,created,finished,open,answered,handled,lastSeq}` per row. Row field definitions (:123-140): `finished` = the state's `finished` object, or `null` when absent; `open` = count of questions whose status is `open` **or** `reopened` (`isOpen` :120); `answered` = count with status `answered`; `handled` = `Number(agent.handled) \|\| 0` (absent ⇒ 0) | server.mjs:120-140 |
| `pending --session DIR` | prints the raw `events.jsonl` lines with `seq > agent.handled`; the baseline is `Number(agent.handled) \|\| 0` (:146), so an absent `handled` means **every** event is pending (replay on resume). When nothing past the baseline exists, `pending` prints **nothing** — no event line at all | server.mjs:143-150 |
| `wait --session DIR [--after N] [--timeout S]` | blocks until an event with seq > N, prints the raw event line, exit 0; exit 3 = idle timeout (default 480 s); writes the `listener.json` heartbeat every 2 s while waiting. **Without `--after`**, `after` latches to the `lastSeq(events)` snapshot taken at process start (:478-481) — everything already on disk counts as seen; the agent workflow therefore passes `--after <agent.handled>` explicitly | server.mjs:473-497 |
| `url --session DIR [--all] [--timeout S]` | reads `server.json`; prints its URL when `pid` is absent or the recorded process is alive; retries every 100 ms up to `--timeout` (default 5 s); prints `lanUrl` with `--all`; on timeout dies `no running server for <session>` exit 1. `cmdUrl` does not probe the printed URL; the server's detach-reuse path probes `/listener` (2 s) to decide reuse (:430-438), while the page separately polls `/state` and `/listener` (:410-423) | server.mjs:505-521,430-438; page.html:410-423 |
| `patch --session DIR [--file F]` | merges + validates a JSON patch into `state.json`; reads stdin or `--file` | server.mjs:771-802 |

### Session selection (all session-scoped commands)

`pending`, `patch`, `serve`, `wait`, and `url` all resolve their session through `mustSession`
(:65-69; call sites :144,:245,:474,:506,:772): a missing `--session` dies
`--session <dir> is required` (exit 2); a nonexistent directory dies
`no such session folder: <dir>` (exit 2); the path is `path.resolve`d. **There is no implicit
"current session"** — every session-scoped invocation names its session directory explicitly.
Only `sessions` works without `--session`, deriving the project from the caller's cwd (:124).
`new` is the exception in the other direction: it takes **no** `--session` — `cmdNew` never reads
the flag (`o.session` is silently ignored) and always derives the directory name from the
timestamp. Flag arity: `--session` is required (with a value) for the five session-bound commands;
`--topic`/`--intent`/`--doc` are optional and an absent or value-less flag yields `""` despite the
synopsis.

### stdout shapes (per command)

stdout is **not** uniformly JSONL, and the foreground `serve` is **not** the only JSONL emitter —
it is the only **long-running JSONL stream**. Each command has its own shape (all JSON lines go
through `print` = `JSON.stringify` + `"\n"`, :55):

- **Foreground `serve`**: one `{type:"ready",…}` JSON line at startup (:415), then zero-or-more
  `{type:"send",…}` JSONL lines over the life of the process, one per accepted send (:373).
  `serve --detach` (the parent) prints one one-shot `ready` JSON line (:444 with `already:true`
  on reuse, :464 for a new child).
- **`new`**: one JSON line `{session,key,project,id,doc,intent}` (:103).
- **`sessions`**: zero-or-more JSON lines, one per session row (:139).
- **`patch`**: one JSON line `{ok:true,questions,open,handled,bytes}` (:801) — `questions` = total
  question count, `open` = count with status `open`/`reopened` (the same `isOpen` :120), `handled`
  = `Number(agent.handled) \|\| 0` (absent ⇒ 0): **the same counters `sessions` prints** (:797-801).
- **`url`**: **plain URL lines, not JSON** (:513-514) — the url, plus `lanUrl` with `--all`.
- **`pending`**: the raw `events.jsonl` lines past the handled baseline (:148) — raw pass-through,
  not re-serialized JSON; nothing when caught up.
- **`wait`**: the raw event line that woke it (:491) — the same raw pass-through.
- **Errors never touch stdout**: `die` writes `grill: <msg>` to stderr (:57). There is no JSON
  error envelope.

### serve flag semantics (server.mjs:244-282)

- `--lan` ⊕ `--host` conflict → die `use --lan or --host <addr>, not both` (:247).
- `--lan`: requires a LAN IPv4 interface (else die `--lan needs a LAN IPv4 interface and none was found`,
  :254); binds `0.0.0.0` (:255); the printed primary URL is localhost and a **separate** tokenized
  `lanUrl` is printed.
- `--host ADDR`: empty value dies `--host needs an address` (:258). If ADDR is **non-loopback**
  (`isLoopbackHost` :210-212 = `127.0.0.1|localhost|::1|::ffff:127.0.0.1`), a token is minted
  (`exposed = needLanUrl || anyInterface || !isLoopbackHost(host)`, :270-271) and the **primary**
  printed URL carries the token: `http://ADDR:port/?t=<token>` (listening handler, :396-410).
  `--host 0.0.0.0`/`::` is `anyInterface` (:266); the printed primary URL is localhost, while a tokenized
  `lanUrl` is added only if `lanIPv4()` returns an address (:399-401). Unlike `--lan`, no IPv4 does
  not make wildcard `--host` fail. A loopback `--host` mints no token.
- `--open-command` needs a program path → die `--open-command needs a program path` (:249);
  `--open` ⊕ `--open-command` → die `use --open or --open-command <program>, not both` (:250).
- `--monitor` ⊕ `--detach` → die `--monitor cannot be combined with --detach` (:261).
- `--monitor` (foreground only) sets `selfListening = --monitor===true || stdoutIsRead()` (:281);
  this affects `GET /listener` but does **not** subscribe a harness or guarantee wake-up. SKILL.md
  uses it only when the harness subscribes to stdout and delivers events after the turn ends
  (:21-22,:119-121; U1). The fd heuristic does **not** prove a live reader.
- **Port selection** (:386-392): an explicit `--port N` is used directly. Without one, the remembered
  port from `server.json` (`rememberedPort` :499) is tried; if that bind fails with `EADDRINUSE`,
  the server falls back to an ephemeral port (`listen(0)`) and rewrites `server.json`. An explicit
  port that is taken dies `server error: <msg>` exit 1 (:392).

### Detached serve stdout (serveDetached, :440-470)

- Already running (per `runningServer`'s pid + `/listener` probe) → parent prints
  `{type:"ready",url,session,lanUrl?,pid,log,already:true}` (:444).
- New child → on success parent prints `{type:"ready",url,session,lanUrl?,pid:child.pid,log}` (:464).
- Failure → die `serve --detach: <why>[: <last log line>]; see <log>` exit 1 (:457), after a 10 s
  deadline (:458).

## HTTP API (route block server.mjs:335-385)

Eight route entries: seven named routes plus one catch-all 404.

| Route | Contract | Refs |
|---|---|---|
| `GET /` | serves `page.html` with `__GRILL_THEME__` replaced by `readTheme()` (default `"system"` when ui.json absent/invalid) | :345-348 |
| `GET /state` | **rereads `state.json` on every request**; a successful read+parse replaces the in-memory `lastGoodState` and is served; a failed read/parse serves the last good state, or 404 `{error:"no state"}` only when no prior good state exists — there is **no cache-invalidation mechanism**; none is needed, because every request rereads the file (a hand-written state file can be caught mid-write and the last good state is served instead) | :349-355 |
| `GET /listener` | listener liveness object `{listening,via,at,session}` — full contract in 30, "Listener liveness contract" | :356,:167-175 |
| `GET /events` | raw `events.jsonl` (NDJSON) or empty body. **No page GET of `/events` found** — its GET/read paths are `/state`, `/listener`, `/visual?v=…`; it also POSTs `/send` and `/theme` as listed below. An external consumer is unknown (U9) | :357 |
| `GET /visual` | serves session `visual.html` with CSP `sandbox allow-scripts`; 404 `{error:"no visual"}` | :358-365 |
| `POST /send` | body ≤ 1 MB; origin-checked; 400 `{error:"body must be JSON"}` on an unparseable body (:369); 400 `{error:"actions must be a non-empty array"}` unless `actions` is a non-empty array (:370) — **no vocabulary check**; appends one line `{type:"send",seq,at,session,actions}` to `events.jsonl` **before** writing the same line to stdout; responds `{ok:true,seq}` | :367-376 |
| `POST /theme` | persists `{theme}` to global `ui.json`; origin-checked; 400 `{error:"theme must be system, light or dark"}` for any other value — rejected, **not** persisted (:378-379); success `200 {ok:true}` | :377-383 |
| any other route | 404 `{error:"not found"}` | :384 |

Page → server action shapes (produced by `buildActions`/handlers, page.html:500-562; consumed per
SKILL.md): `answer {q,type:"answer",kind,option?/options?/text?}`, `thread {q,type:"thread",text}`,
`defer`/`reopen`/`explore` `{q,type}`, `visualize {type:"visualize",subagent}`,
`visual-feedback {type:"visual-feedback",text,subagent}` (**staged** in the panel, sent with the
Send batch — not immediate on staging), `finish {type:"finish",subagent?}` (own confirmed send).
Full end-to-end contract in 30 CT-3.

## Capabilities

| ID | Capability | Evidence |
|---|---|---|
| CAP-1 | Session lifecycle (new/list/pick; explicit `--session` selection) | server.mjs:65-69,86-140 |
| CAP-2 | Structured question rounds with levels, ratings, recommendations | server.mjs:600-761; SKILL.md:229-283 |
| CAP-3 | Patch-merge state updates with validation | server.mjs:558-802 |
| CAP-4 | Event stream page→agent (8 documented action types) | server.mjs:367-376; SKILL.md:532-538 |
| CAP-5 | Wait/Monitor listening modes + listener liveness reporting | server.mjs:152-175,281,473-497; SKILL.md:17-42,443-483 |
| CAP-6 | Visual artifact lifecycle (draw/redraw/stale/queued/version) | SKILL.md:284-398; server.mjs:749-760 |
| CAP-7 | LAN exposure with token auth | server.mjs:244-282,321-322,342-343 |
| CAP-8 | Theme preference (global, system/light/dark) | server.mjs:38-43,377-383; page.html:846-860 |
| CAP-9 | Detached serving with ready-line handshake | server.mjs:440-470; token enforcement :342-343 |
| CAP-10 | Markdown rendering (page inline copy + shared module, parity-tested) | page.html:317; markdown.mjs; test/page-markdown-parity.test.mjs |

## Use cases (from README + SKILL.md)

1. **Start a grill**: `new` → patch round 1 → `serve --open --monitor` (or Wait mode) → `url` → one line.
2. **Answer loop**: page send → agent handles per action type → one ack patch → next round.
3. **Visualize**: page checkbox event → subagent (default) or inline draw → version bump → page iframe.
4. **Resume**: `sessions` (project from cwd) → pick a session directory → read its state +
   `pending --session <dir>` → apply each pending action in order, then one drain patch with
   `handled = last seq` → `serve --session <dir>` (no `--open`). Boundary cases: when `pending`
   prints nothing there is no event to apply and **no drain patch is specified** (an empty patch
   body is rejected, server.mjs:784); when a pending action is `finish`, follow Finish (use case 5)
   through doc/export/stop — the workflow then **stops**, and no later `serve` is started (W10).
5. **Finish**: doc written per SKILL.md order → `finished` patch → visual reconcile + export → stop
   server. The SKILL workflow instructs the agent to patch `finished`; the page never writes state.json
   and the server does not set `finished` automatically. This is not caller-identity enforcement:
   `cmdPatch` accepts patches without a caller-identity check (server.mjs:771-802; CT-1, W9).

## UI capability summary (page.html)

- Staging: answers (single/multi), threads, defer, reopen, and **visual-feedback** staged locally;
  one **Send to Agent** commits the batch (:437-462,500-509,540).
- **Defer is offered only on open/reopened questions**; answered/deferred questions get "Reopen"
  (page.html:734). The patch format itself does not restrict status transitions (CT-1), so this is a
  UI gate, not a state-machine rule.
- Immediate events (own send, no staging): **visualize** (:551-556) and **explore** (:558-561).
  `finish` is its own confirmed send. `visual-feedback` is **not** immediate — it stages and goes
  with the batch.
- Views: `questions` | `visualize`; the localStorage `view` value defaults to `"questions"` (:359),
  and `"visualize"` activates the visual view **only when a visual exists** — `activeView` requires
  `local.view === "visualize"` **and** `hasVisual()`, with `hasVisual()` requiring
  `Number(version) >= 1` (:395,398); otherwise the questions view renders.
- Keyboard: a single explicit handler — **Ctrl/Meta+Enter only** (:865-878); details in 40, UI flow 7.
  There is **no option keyboard shortcut** (options are click handlers).
- Local persistence: localStorage key `grill:<project>:<created>` holding the `fresh()` shape
  `{staged,pending,drafts,view,vfeedback,subagent}` (:353-361,426); details in 40, UI flow 8.
- Listener/gone handling: poll 1 s; server gone after 3 s without contact (`GONE_AFTER_MS`,
  page.html:345,421); working/pending grace 5 min (:342,511-528).

