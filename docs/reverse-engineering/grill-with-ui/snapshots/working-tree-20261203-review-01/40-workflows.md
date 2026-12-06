
# Workflows

## Timing constants

| Constant | Value | Ref |
|---|---|---|
| `LISTENER_FRESH_MS` | 30000 | server.mjs:158 |
| `HEARTBEAT_MS` (wait's listener.json heartbeat) | 2000 | server.mjs:159,483-490 |
| `wait` poll interval | 250 ms | server.mjs:494 |
| `wait` default timeout | 480 s | server.mjs:480 |
| detach ready deadline | 10000 ms | server.mjs:458 |
| detached-reuse probe timeout (`runningServer` `/listener` fetch) | 2000 ms | server.mjs:430-438 |
| `url` retry interval | 100 ms | server.mjs:519 |
| `url` default timeout | 5 s | server.mjs:508 |
| oversized-request socket close | 2000 ms | server.mjs:308-312 |
| `MAX_BODY` | 1048576 | server.mjs:292 |
| page poll | 1000 ms | page.html:423 |
| `GONE_AFTER_MS` | 3000 | page.html:345,421 |
| `DRAW_GRACE_MS` | 10 min | page.html:343,397 |
| working/pending grace | 5 min | page.html:342,511-528 |

## W1 — serve startup

1. Resolve the session via `mustSession` (failure table).
2. Parse flags; die on conflicts (see 20-capabilities serve flag semantics).
3. Resolve port (:386-392): explicit `--port N` used directly; otherwise remembered port tried, and
   only a non-explicit port that fails with `EADDRINUSE` falls back to ephemeral `listen(0)`.
   Explicit-port collision → die `server error: <msg>` exit 1 (:392).
4. Mint LAN token when exposed (:266-271); build `selfHosts`/`selfOrigins` (:407-413).
5. Write `server.json`; print `{type:"ready",url,session,lanUrl?}` (:415).
6. `--open`/`--open-command` → spawn opener (:213-242).
7. Shutdown: SIGINT/SIGTERM/SIGHUP each trigger an **immediate `process.exit(0)`** (:421-422) — no
   graceful drain, no signal-drain window. `server.json` is intentionally left on exit (:419-420
   comment).

## W2 — patch

1. Resolve the session via `mustSession`.
2. Read patch from `--file` or stdin (tty stdin → die `no patch: pipe a JSON patch on stdin or pass
   --file <path>`, :781).
3. Parse; empty → die `empty patch: send a JSON object shaped like state.json` (:784); invalid JSON
   → die `the patch is not valid JSON (state.json unchanged): <msg>` (:786).
4. Missing `state.json` → die ``no state.json in <session>; `new` creates it`` (:787); invalid
   state.json → die `state.json in <session> is not valid JSON, so it was not patched: <msg>` (:789).
5. Merge (:631-642) → `validateState` (:656-761) + `validateAxesChange` (:763-769); failure →
   `patch rejected …` / `could not apply the patch …` exit 2 (:794-795), file untouched.
6. Atomic write (:59-64); write failure → die `could not write state.json: <code|msg>` exit 1 (:798).
7. Print `{ok:true,questions,open,handled,bytes}`.
8. Concurrency of racing patches/processes: unexamined (U8).

## W3 — page poll & render

Poll `/state` + `/listener` every 1 s (withToken when LAN, page.html:350-352,416-423); gone after 3 s
without contact (:421); reconcile local pending vs `agent.handled` (trim entries with
`seq ≤ handled`, :429-431). **Selection fallback** (:425-434): `firstOpen()` prefers an open question
in the latest round, then any open question; if none is open it falls back to the last question, or
null if there are no questions (`page.html:369-372`). Selection is recalculated only (a) after pending
entries drain to empty when the selected question is not open/reopened (:432), or (b) when the selected
id is unset or no longer names a question (:434) — it does **not** re-jump on every state change.
**`GET /state` semantics** (server.mjs:349-355): each GET rereads `state.json` from disk, updates
the in-memory `lastGoodState` after a successful parse, and returns that fresh state; on a failed
read/parse it returns the last-good state, or 404 `{error:"no state"}` **only if no prior good
state exists**. There is **no cache-invalidation mechanism** — none is needed, because every
request rereads the file.

## W4 — listening

- **Persistent Monitor** is appropriate only if the harness subscribes to foreground
  `serve --monitor` stdout and delivers events after a turn ends (SKILL.md:21-22,119-121; U1).
  `--monitor` sets `selfListening` for `/listener`; it does not create the harness subscription.
- Wait mode: detached serve + `wait --after <handled>` loop (exit 0/3), `pending` drain per round —
  each pending action **applied in order** before the single ack patch (SKILL.md:443-483).
- Liveness reporting: `GET /listener` per the contract in 30 ("Listener liveness contract").

## W5 — send handling

Per SKILL.md "Handling a send" (summarized in 30): working → per-action → next round → stale-mark →
one ack patch (`handled = seq`) → one terminal line.

## W6 — detached serve

`serveDetached` (:440-470): reuse check via `runningServer` (pid alive + 2 s `/listener` fetch
matching this session, :430-438) → print `{type:"ready",url,session,lanUrl?,pid,log,already:true}`
(:444); else spawn detached child (stdio → `serve.log`, `--detach` stripped), wait up to 10 s (:458)
for the child's ready line → print `{type:"ready",url,session,lanUrl?,pid,log}` (:464); failure →
die `serve --detach: <why>[: <last log line>]; see <log>` exit 1 (:457).

## W7 — visual lifecycle

Choose a `prototype` for a UI topic and a `diagram` otherwise, deciding from topic and current
questions; user feedback may switch kind (`SKILL.md:286-290`). **Inference:** when feedback changes
kind, include the new `visual.kind` in the patch; one-level merge preserves omitted fields
(`server.mjs:590-598,631-642`; drawing guidance `SKILL.md:336-337`).
First Visualize → draw (kind+version 0) → page iframe `/visual?v=<version>`; redraw on request;
**stale marking** (SKILL.md "Handling a send" step 5): an ordinary (non-visual-request) send whose
answer/reopen/rec-change affects what the visual shows → patch `visual.stale:true` only; Finish
reconciles; version bump only with a new file; queued requests (one-line text bullets, e.g.
`feedback: …`) processed in order — when a draw lands and `queued` is non-empty, the **newest
queued request determines subagent vs inline mode** (inline when its `subagent` was `false`; the
queue stores text only, so the flag is recovered from `events.jsonl`; a queued inline draw sets
status working and clears `queued` when marking `drawing`, leaving `handled` unchanged —
SKILL.md:387-393) — the bullets become the next draw's change list and the patch sets
`"queued":null`; first-draw failure → `visual:null` plus a **top-level** `note` (SKILL.md Visualize
steps 4-5, :284-367).

## W8 — url

1. Resolve the session via `mustSession`.
2. Read `server.json`; retry every 100 ms until the deadline (`--timeout`, default 5 s) (:505-521).
3. When `server.json` holds a `url` and its recorded pid is alive (or absent) → print the url;
   with `--all` also print `lanUrl`; exit 0.
4. On timeout → die `no running server for <session>` exit 1.
5. **`cmdUrl` does not probe its printed URL.** The server's detach-reuse path probes `/listener`
   for up to 2 s to decide whether to reuse a server (:430-438); the page separately polls `/state`
   and `/listener` (page.html:410-423).

## W9 — finish (SKILL.md:408-441; identical to the Finish summary in 30)

**SKILL workflow:** the agent is instructed to write `finished` via `patch`; the page never writes
`state.json` and the server does not set it automatically. `cmdPatch` has no caller-identity check
(`server.mjs:771-802`), so “agent-written” is not a technical authorization guarantee.

1. Write the design doc to `doc` (order per the Finish summary in 30; `doc` default
   `docs/<slug>-design.md`, changeable via terminal input, SKILL.md:401-406).
2. Patch `finished:{doc}` + `agent:{status:"waiting"}` (+ `handled` when triggered by a page Finish
   send).
3. If `state.visual` exists, reconcile **before export**: no draw in flight + not stale + nothing
   disagrees → copy `<session>/visual.html` to the export path **beside the current doc — same
   folder, same slug, `-visual.html`** (`docs/<slug>-visual.html` under the default doc path; a doc
   moved outside `docs/` takes its export along, SKILL.md:401-406,429-438) and add
   `finished.visual` (`finished` is replaced whole — repeat `doc`, or fold this into the step-2
   patch). Otherwise request one reconciling draw (or let the in-flight one land), return to
   listening; when it lands, copy the file and patch `finished` with `visual`. An inline-selected
   finish draws before step 2 and exports in the same patch.
4. With no draw in flight and exports complete: stop the Monitor (TaskStop) or the server per Wait
   mode.
5. Print one line with the doc path (and the visual's).

After step 4 the workflow **stops** — no later `serve` is started for this grill (relevant to W10
when a pending `finish` is drained on resume).

## W10 — resume

`sessions` (project from cwd) → pick a session directory → read state + `pending --session <dir>` →
apply each pending action in order → one drain patch (`handled = last seq`) →
`serve --session <dir>` without `--open`. Two boundary cases:

- **Nothing pending** (`pending` prints no event): there is no action to apply and **no drain patch
  is specified** — SKILL.md's ack covers the actions it applied, an empty patch body is rejected
  (server.mjs:784), and no other no-op patch is specified here.
- **A pending `finish`**: handle it like any other action — follow Finish (W9) through doc, export,
  and stop. After a Finish completion the workflow **stops**; the resume flow does **not** then
  start `serve`.

## UI interaction flows (8)

The page's behavior is grouped here into **8 UI flow groups** — a selected set of top-level
groupings chosen for this map. The grouping is editorial: it is **not** claimed that every DOM
action is a separate flow, nor that these are the only possible groupings; the richer page.e2e
sub-scenarios are subrows of these groups, not additional flows. Assertion-source citations live in
50; no test was executed for this snapshot.

1. **Staging** — answers/threads/defer/reopen staged locally (page.html:437-462); localStorage
   `view` defaults `"questions"` (:359); `"visualize"` activates the visual view **only when a
   visual exists** — `activeView` requires `view === "visualize"` **and** `hasVisual()` (version
   ≥ 1), else the questions view renders (:395,398).
2. **Answers** — single/multi toggle, option-order sort, kind accept when set equals rec, empty
   unstages (:445-456).
3. **Threads** — per-question thread, staged messages sent with the batch (:437-462,500-509).
4. **Explore** — immediate own event, never staged (:558-561).
5. **Levels & ratings** — chip rows (:386-392); grouping `byLevel` (:379-380): no-levels keeps
   order, else rank by `LEVEL_RANK` (:377) then a numeric-aware id tiebreak
   (`String(a.id).localeCompare(String(b.id), undefined, {numeric:true})`, :380); unknown level →
   null (`levelOf` :378); axes default ux/correct/risk/cost (:383-384); block :376-398.
6. **Subagent toggle** — "Use subagent" checkbox default checked; `subagent` is included on
   visualize/visual-feedback actions and on Finish only when a visual exists; otherwise Finish is
   `{type:"finish"}` (:472,500-509,542-548).
7. **Keyboard** — one explicit handler (page.html:865-878): only **Ctrl/Meta+Enter**. With focus in
   a compose box (`#thread-in`, `#free`, `#feedback-in`) holding non-empty text (and not locked),
   the first press **stages** that draft (thread message / free-text answer / visual feedback);
   otherwise the press **sends** the staged batch (`send()`). There is **no keyboard shortcut for
   options** — options are click handlers. Test-linked: Meta+Enter staging of free text and thread
   (page.e2e.mjs:162-174); the Ctrl+Enter variant, the fallback press-sends path, and the absence
   of an option shortcut are not covered by a located test (E44).
8. **Drafts & local persistence** — localStorage key `grill:<project>:<created>` (:426) holding the
   `fresh()` shape `{staged:{}, pending:[], drafts:{}, view:"questions", vfeedback:[], subagent:true}`
   (:359); `load()` merges the stored value over `fresh()` defaults (:360); `save()` on change
   (:361). On each state poll, `pending` entries with `seq ≤ agent.handled` are trimmed (:429-431).
   On a successful send, `staged` and `vfeedback` are cleared and the sent batch is pushed to
   `pending` with its seq (:540). `drafts` holds typed-but-uncommitted text: per-question
   question-thread drafts (`d.thread`), per-question free-text answer drafts (`d.free`), and the
   visual panel's `__visual.thread` (:488-490). `send()` first runs `carryTyped()` (:535-537),
   which **automatically stages every non-empty typed thread note** — question thread notes go to
   that question's staged thread, `__visual.thread` goes to `vfeedback` — and deletes those
   `thread` drafts (:491-497); **free-text answer drafts are not auto-carried** (they would answer
   the question), and the footer names them as not staged / not sent (:817-819).

## State models

Question status: `open → answered | deferred`; `deferred → reopened`; `answered → reopened`;
`reopened → answered | deferred`. UI note: the page offers **Defer only on open/reopened** questions
and "Reopen" otherwise (page.html:734); the patch validator does not restrict transitions (CT-1).

Visual: `absent → drawing(version 0) → v1…vn`; `stale` flag orthogonal; `queued[]` requests;
`drawing:{seq}` while in flight.

## Failure table

Errors are plain text on **stderr** as `grill: <msg>` via `die` (:57), exit 2 by default (exit 1
for runtime failures: detach failure, state-write failure, serve error). **stdout scope:** the
foreground `serve` process is the only **long-running JSONL stream** on stdout — the `ready` line
at startup and one `send` line per accepted send (via `print` :55; :415,:373). The other commands
emit their own shapes: `serve --detach`'s parent prints one one-shot `ready` JSON line; `new` and
`patch` print one JSON line each; `sessions` prints zero-or-more JSON lines (one per row); `url`
prints plain URL lines (:513-514); `pending` and `wait` pass through raw event lines. Errors never
touch stdout; there is no JSON error envelope.

| Failure | Behavior | Refs |
|---|---|---|
| missing `--session` (pending/patch/serve/wait/url) | die `--session <dir> is required` exit 2 | :65-66 |
| nonexistent session dir | die `no such session folder: <dir>` exit 2 | :67-68 |
| bad Host header | 403 `{error:"unrecognized Host header"}` (enforcement :338; `hostAllowed` def :321-322; exact-match rules in 10) | :321-322,338 |
| missing/invalid LAN token on non-loopback socket | 403 `{error:"missing or invalid LAN token"}` (enforcement :342-343; `tokenOk` def :272-276) | :272-276,342-343 |
| cross-origin POST | 403 via `originOk` (def :329-333; enforced /send :367, /theme :377) | :329-333,367,377 |
| `/send` invalid JSON body | 400 `{error:"body must be JSON"}` | :369 |
| `/send` non-object or empty `actions` | 400 `{error:"actions must be a non-empty array"}` | :370 |
| `/theme` invalid theme value | 400 `{error:"theme must be system, light or dark"}` — rejected, not persisted | :378-379 |
| body > 1 MB | If the request passes applicable Host/LAN-token and route-specific Origin checks, body-reading `POST /send` and `POST /theme` return 413; an earlier guard may return 403 before the body is read. An incomplete request socket is destroyed after 2 s (source-only — E45) | server.mjs:292-312,335-343,367-380 |
| `url` with no running server | die `no running server for <session>` exit 1 after the timeout (default 5 s) | :505-521 |
| empty patch | die `empty patch: send a JSON object shaped like state.json` exit 2 | :784 |
| invalid patch JSON | die `the patch is not valid JSON (state.json unchanged): <msg>` exit 2 | :786 |
| missing state.json | die ``no state.json in <session>; `new` creates it`` exit 2 | :787 |
| invalid state.json | die `state.json in <session> is not valid JSON, so it was not patched: <msg>` exit 2 | :789 |
| literal own `__proto__` key at the patch root or in a `mergeOne`-merged object (`agent`, `visual`, a question entry) | PatchError `"__proto__" in <where> is not a state.json field` → `patch rejected …` exit 2 (nested objects written whole via `clean`, e.g. `questions[].rec`, are **not** checked — 30 CT-1) | :537-540,593,634 |
| patch rejected | die `patch rejected (state.json unchanged): <msg>` / `could not apply the patch (state.json unchanged): <msg>` exit 2 | :794-795 |
| write failure | die `could not write state.json: <code|msg>` exit 1 | :798 |
| tty stdin, no --file | die `no patch: pipe a JSON patch on stdin or pass --file <path>` exit 2 | :781 |
| `--file` unreadable | die `cannot read the patch file <path>: <code|msg>` exit 2 | :777 |
| stdin unreadable | die `cannot read the patch from stdin: <code|msg>` exit 2 | :782 |
| `--file` without path | die `--file needs a path` exit 2 | :776 |
| explicit port taken | die `server error: <msg>` exit 1 | :392 |
| detach failure | die `serve --detach: <why>[: <last log line>]; see <log>` exit 1 | :457 |
| unknown subcommand | die `usage: server.mjs new|serve|sessions|pending|wait|url|patch [--session DIR] ...` exit 2; other uncaught → one-line die exit 1 | :805-810 |

