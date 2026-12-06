
# Architecture & data contracts

## Containers

```mermaid
C4Container
  title grill-with-ui — containers (as-is)
  Person(human, "Human")
  Person(agent, "Agent")
  Container_Boundary(gwu, "grill-with-ui") {
    Container(server, "server.mjs", "Node ESM, no deps", "CLI + HTTP + validator + session store")
    Container(page, "page.html", "single-file SPA", "staging, polling, threads, visual iframe")
    ContainerDb(store, "session store", "state.json / events.jsonl / server.json / listener.json / visual.html")
  }
  System_Ext(sub, "Visual subagent", "draws visual.html per visual-brief.md")
  Rel(human, page, "uses")
  Rel(agent, server, "CLI")
  Rel(page, server, "GET / (document bootstrap); GET /state /listener; iframe GET /visual; POST /send /theme")
  Rel(server, store, "atomic write / read")
  Rel(sub, store, "writes visual.html")
```

The server also exposes `GET /events` (raw NDJSON, server.mjs:357), but **no page GET of `/events`
exists**. The browser first requests `GET /` for the document; page script GETs `/state` and
`/listener`, its iframe GETs `/visual?v=…`, and it POSTs `/send` and `/theme`. External `/events`
consumer is possible but unknown (U9).

## Modules

| Module | Role | Notes |
|---|---|---|
| `server.mjs` | everything server-side | imports node:http/crypto/fs/path/os/tty/child_process/url (:26-33); `HERE`-relative page resolution (:35-36,282) |
| `page.html` | everything client-side | inline markdown copy kept in sync with `markdown.mjs` (comment :317; parity test) |
| `markdown.mjs` | `md`, `esc` | consumed by `test/markdown.test.mjs:5` and `test/page-markdown-parity.test.mjs:10` only; never imported by `server.mjs` |
| `SKILL.md` | agent operating contract | dirty in this tree; summarized below |
| `visual-brief.md` | drawing rules for the visual subagent | summarized below |

## Data lifecycle

1. `new` creates the session directory with this **exact initial state** (server.mjs:86-103):

   ```json
   {
     "topic": "", "intent": "", "doc": "",
     "project": "<project root>", "created": "<ISO now>",
     "agent": { "status": "working", "since": "<ISO now>" },
     "terms": [], "questions": []
   }
   ```

   `topic`/`intent`/`doc` default to `""` when the flags are absent or value-less (typeof-string
   check); `axes`, `visual`, and `finished` are **omitted**; `events.jsonl` is created empty. This
   initial state is distinct from the agent's later Start procedure (SKILL.md), which patches
   round 1 and flips `agent.status` to `waiting`.
2. Agent patches `state.json` via `patch` (merge → validate → atomic write).
3. Page polls `GET /state` (1 s) and renders; human acts; page POSTs `/send` → one NDJSON line.
4. Agent learns of events via Monitor stdout lines or `wait`/`pending`; **applies each action in
   order**; acks with `agent.handled = last seq` in the same patch that closes the round.
5. Visual subagent (or inline draw) writes `visual.html`; agent bumps `visual.version` in the same
   patch that clears `drawing`.
6. Finish: doc + `finished` patch + visual reconcile/export; server stopped (W9).

## CT-1: state.json schema (validator `validateState` server.mjs:656-761)

Top-level optional strings: `topic`, `intent`, `doc`, `project`, `created`, `note` (:669).

| Field | Rule | Refs |
|---|---|---|
| `finished` | object; optional `doc`, `visual`, `at` strings. The SKILL workflow instructs the agent to write this via `patch`; the page never writes `state.json` and the server does not set it automatically. `cmdPatch` has no caller-identity check, so this is not an enforced ownership guarantee | :670-673; server.mjs:771-802 |
| `agent` | object; optional `status` enum `waiting\|working`, `since` string, `handled` non-negative integer | :674-679 |
| `terms` | **array** (not a map) of objects with required string `term`; optional `def` string, `avoid` string[] | :680-689 |
| `axes` | non-empty array of `{key,name}` where **every entry needs a non-blank string `key` and a non-blank string `name`**, with **unique keys**; absent (or patched `null`) means the default four (`ux/correct/risk/cost`, :655); held fixed only while non-empty ratings exist in **both** the previous and the merged next state (`validateAxesChange` :763-769 — `if (!hasRatings(previous) \|\| !hasRatings(next)) return;`). Same rule in SKILL.md:488-493 | :690-698,763-769 |
| `questions` | **required array, unconditionally** — the merged state must contain it; `questions:null` deletes the key and is then rejected (test server.test.mjs:822) | :699 |
| `questions[].id` | required non-empty string, unique | :702-704 |
| `questions[].round` | required finite number | :705 |
| `questions[].title` | required string | :706 |
| `questions[].status` | required enum `open\|answered\|deferred\|reopened` (:649) | :707 |
| `questions[].rec` | **required object on every question**; optional `option`/`text`/`why` strings, optional `options` string[]; **no one-of requirement** among them | :708-710 |
| `questions[].body`, `deps`, `multi` | optional: `body` string, `deps` string[], `multi` bool | :711-713 |
| `questions[].options[]` | optional array of `{k, text?}` — string `k`, optional string `text` | :714-715 |
| `questions[].level` + `levelReason` | `level` optional enum `skim\|check\|careful\|yours` (:653); when `level` is present a non-blank `levelReason` is required — **enforced on the merged question**, so deleting `levelReason` while `level` remains fails | :653,716-718 |
| `questions[].options[].ratings` | ratings live **on option objects** (`questions[].options[].ratings`), not on the question; object from axis key to `good\|mixed\|poor\|na` (:654); keys must be this grill's axes; **`level:"yours"` prohibits ratings** on that question's options | :719-729 |
| `questions[].answer` | object; required `kind` enum `accept\|option\|text` (:650); optional `option`/`text` strings, optional `options` string[]. **No `at` field is validated**; field-kind consistency (e.g. `kind:"option"` ⇒ `option` present) is **not** checked | :730-734 |
| `questions[].explore` | object with required `rows` array; optional `at` string; rows are objects with optional `option` string and optional `pros`/`cons` string arrays. **No 2–4 row-count or per-option cardinality is validated** — the 2–4 guidance is SKILL.md authoring guidance only (see below) | :735-745 |
| `questions[].durable`, `updated` | optional bools | :746 |
| `questions[].thread` | messages via the `messages` helper (:664-668) | :664-668,747 |
| `visual` | object; `kind` (`prototype\|diagram`) and `version` (non-negative integer) **both required on the merged state** (exact error: `visual needs kind and version; the first Visualize draw creates it (version 0)`); optional `stale` bool, `note`/`at` strings, `drawing` object with optional `since` string (**`seq` is not actually checked**), `queued` string[], `thread` messages | :749-760, error :754 |

Message shape (question threads and `visual.thread`), exactly:
`{"who":"user"|"agent","text":<string>,"at"?:<string>}` (:664-668).

Unknown question id in a patch: with a `title` it is a new question requiring `round` + `rec`
(`patchQuestions` :600-618, errors :610,:613); without a `title` it is rejected. Defaults for new
questions: `status open`, `deps/options/thread` empty, `durable/updated false` (:615,:544).
`level` is **not** defaulted.

**Requiredness and unknown keys.** `questions` is the only top-level field required
unconditionally (:699); `agent` and `terms` are optional in the validator, so null-deleting either
via a patch is valid. Unknown keys survive: a patch's unknown top-level keys pass through `clean`
and are written whole, and unknown nested keys inside one-level merges also survive — the validator
checks only the known fields above. The one exception is a literal own `__proto__` key, rejected
**where `fieldsOf` checks it**: at the patch root (:634) and in each object passed through
`mergeOne` — `agent` (:636), `visual` (:637), and each question entry (:607,:614) —
(`"__proto__" in <where> is not a state.json field`, `fieldsOf` :537-540, call sites :593,:634).
Nested objects copied whole by `clean` (:542-543) are **not** checked: e.g. a `questions[].rec`
object retains an own `__proto__` key. Rejection is therefore **not** universal across the patched
tree. `visual:null` removes the visual (valid — `visual` is optional), but a patch
that creates `visual` with only `thread`/`queued` and no existing kind/version fails the merged
validation (:749-760, error :754).

**Validator vs authoring guidance.** The validator checks only the shapes above. The "2–4 options",
"one explore row per option, each with 2–4 pros and 2–4 cons", and "1–3 questions per round" are **SKILL.md authoring guidance** (:229-283, :532-538, and :186-188 respectively), not validated rules; nothing in `validateState` enforces counts.

## CT-2: patch merge rules (`applyPatch` :631-642, `mergeOne` :590-598, `cmdPatch` :771-802)

**There is no deep/recursive merge.** The root dispatch in `applyPatch` (:631-642), applied to each
top-level key of the (time-stamped) patch:

| Root key | Rule |
|---|---|
| any key with value `null` | **delete** the key from state |
| `agent` | one-level merge (`mergeOne`): each given key replaces that key's whole value; a nested `null` deletes that key |
| `visual` | one-level merge, with `thread` and `queued` **appending** (`VISUAL_APPENDS` :546); nested `null` deletes keys |
| `questions` | keyed by `id` (`patchQuestions` :600-618): a known id gets a **one-level** question merge with `thread` appending; an unknown id with a `title` is appended as a new question with defaults; an unknown id without a `title` is an error |
| `terms` | keyed by `term` (`patchTerms` :620-629): an existing term is **replaced whole** (`ts[i] = clean(t)`), a new term appended |
| every other root key | the patch value **replaces the entire existing value** (`out[k] = clean(v)`); `clean` (:542-543) recursively strips null-valued keys from values written whole |

Ordinary nested objects and arrays are **not** recursively merged: within a one-level merge, each
key named in the patch replaces that key's whole value. After the merge the **entire merged state**
is validated (`validateState` + `validateAxesChange`); on success only, the result is written
atomically (tmp + rename, :59-64 — the mechanism is source-observed; see E22 for what the tests do
and do not pin). On any failure the state file is never written.

Null examples (consequences of the dispatch + validation):

- `"axes": null` deletes the key → the merged state falls back to the **default four axes**.
- `"questions": null` deletes the key → validation rejects (`questions must be an array`), because
  `questions` is required; the patch fails and state is unchanged.
- `"visual": null` deletes the key → the visual is removed (valid, since `visual` is optional).

| Aspect | Rule |
|---|---|
| timestamps | server stamps `agent.since` (when the patch sets `agent.status`), `explore.at`, `visual.at` (only when `visual.version` changes), `drawing.since`, `finished.at`, and `at` on appended thread messages (`stampTimes` :558-582); explicit values win (only null/absent fields are filled); per SKILL.md a user thread message is patched with the send's `at` |
| errors | `PatchError` → `patch rejected (state.json unchanged): <msg>`; other → `could not apply the patch (state.json unchanged): <msg>`; both exit 2 (:794-795); state file never written on failure |

## CT-3: event stream & end-to-end event contract (events.jsonl)

**Write path (`POST /send`, :367-376).** The server validates the body is JSON (:369) and that
`actions` is a non-empty array (:370) — it does **not** validate the action vocabulary. On success
it:

1. builds one line `{type:"send",seq,at,session,actions}` (`seq` increments within this server process from the startup `lastSeq` baseline; concurrent foreground servers can allocate duplicate values, U8; `at` stamped);
2. **appends it to `events.jsonl` first** (`fs.appendFileSync`, :372);
3. writes the same line to stdout (:373) — this is what wakes a Monitor-mode agent;
4. responds `{ok:true,seq}` (:374).

(Test-linked: response shape, file line = stdout line, and seq surviving restart —
server.test.mjs:64-87.)

**Action shapes** (page-produced, page.html:500-562; documented SKILL.md:532-538):

| Action | Shape | Delivery |
|---|---|---|
| answer | `{q,type:"answer",kind,option?/options?/text?}` | staged → Send batch |
| thread | `{q,type:"thread",text}` | staged → Send batch |
| defer / reopen / explore | `{q,type}` | defer/reopen staged → Send batch (a staged reopen is serialized by `buildActions` as `{q,type:"reopen"}`, page.html:503 — the page **can** send it; the page tests cover staging/clearing only, E27); **explore is an immediate own event** (:558-561) |
| visualize | `{type:"visualize",subagent}` | immediate own event (:551-556) |
| visual-feedback | `{type:"visual-feedback",text,subagent}` | **staged** in the visual panel, batched into the next Send (staged page.e2e.mjs:378-380; sent subagent-toggle.e2e.mjs:82-89) — not immediate on staging |
| finish | `{type:"finish",subagent?}` | own confirmed send (subagent-toggle.e2e.mjs:90-93) |

**Per-kind answer payloads** (page-produced): a single-select click stages
`{kind:"accept", option:<k>}` when `<k>` equals `rec.option`, else `{kind:"option", option:<k>}`
(page.html:751); a multi-select keeps its set sorted by the question's option-definition order,
uses kind `"accept"` iff the sorted set equals the rec set (else `"option"`), and payloads
`{options:[…]}` — an empty set unstages (page.html:445-456); free text stages `{kind:"text",text}`
(:754,:873). `buildActions` emits only the fields present (:500-509), and the validator does not
enforce kind-field consistency (CT-1).

**Three-layer vocabulary:** (1) server: non-empty array only; (2) SKILL.md: the 8 documented types
above; (3) the page: its own subset via `buildActions` (:500-509) plus immediate events (:551-561).

`readEvents` skips blank lines and JSON parse failures but retains any parseable JSON value without validating event shape (`server.mjs:107-114`). `lastSeq` reduces `Number(ev.seq) || 0` over those records, taking the maximum numeric sequence rather than the final physical line (`:116`); `pending` and `wait` also assume `ev.seq` (`:147-148,:490-491`). **Inference, not executed:** a parsed JSON `null` record is retained and property access can throw. Where processing succeeds, `pending` and `wait` emit the retained original line plus a newline, not reserialized JSON (:143-150, :483-494).

**Read path.** Monitor mode: the harness reads serve stdout. Wait mode: `wait --after <handled>`
prints the next raw event line with `seq > after` and exits 0 (exit 3 on idle timeout, default
480 s). **Without `--after`**, `wait` latches `after` to the `lastSeq(events)` snapshot taken at
process start (:478-481), so events already on disk are not re-printed — the agent workflow
therefore always passes `--after <handled>` explicitly (SKILL.md Wait mode). `pending --session
<dir>` prints the raw lines with `seq > agent.handled` (:143-150).
The pending baseline is `Number(agent.handled) || 0` (server.mjs:146; the page trims with the same
`|| 0` fallback, page.html:427-431) — an absent `agent.handled` means baseline 0 and **all** events
are pending. Per SKILL.md (Resume step 3 / Handling a send), the agent must **apply each pending
action in order** and only then ack with a single patch setting `handled` to the last applied
seq — advancing `handled` without applying loses user input. **When `pending` prints nothing**
(nothing past the baseline), there is no event to apply and **no drain patch is specified** —
SKILL.md's ack covers the actions it applied; an empty patch body is rejected
(`empty patch: send a JSON object shaped like state.json`, :784), and whether any other no-op
patch would be meaningful is not specified here. **When a pending action is `finish`**, the agent
follows Finish (W9 / SKILL.md:408-441) through doc, export, and stop — after a Finish completion
the workflow stops; no later `serve` is started (W10).

`GET /events` serves the raw file (:357); no page caller; external consumer unknown (U9).

## CT-4: HTTP contract

See `20-capabilities.md` HTTP table; origin/host/token rules in `10-system-context.md`.

## Listener liveness contract (`GET /listener` → `listenerOf` :167-175, route :356)

Response shape: `{listening, via, at, session}`.

- If `selfListening` (server started with `--monitor`, or `stdoutIsRead()` fd heuristic :163-166 —
  which **does not prove a live reader**, only that stdout looks like a pipe): `{listening:true,
  via:"serve", at:<now>, session}` (:168).
- Otherwise the newest sign of life wins: `listener.json`'s `at` (written by a running `wait` every
  2 s — `HEARTBEAT_MS` :159, tick :483-490, `{via:"wait",pid,at}`) or `state.json`'s mtime
  (`via:"patch"`). This mtime is only a heuristic: `new` creates `state.json` (:96), and local
  `patch` has no caller-identity check (:771-802), so it does not prove an agent is currently
  listening. Fresh means age ≤ `LISTENER_FRESH_MS` (30 s, :158). Response:
  `{listening:<fresh?>, via:"wait"|"patch", at:<ISO of newest sign>, session}`.
- No signs at all: `{listening:false, via:null, at:null, session}`.

## CT-5: renderer parity & markdown rules

- `markdown.mjs` exports `md`, `esc`; page.html carries an inline copy (comment :317: "Keep in
  sync with markdown.mjs").
- **`formatInline`** (`markdown.mjs:14-19`, `page.html:319-322`) transforms already-escaped text: `**…**` to `<strong>`, `*…*` and word-bounded `_…_` to `<em>`. It does not escape input itself; `md` uses it for link labels and formatted output.
- **`esc`** (:4-12): `String(s ?? "")` (stringifies, null-coalesces), then escapes `& < > " '` to
  entities.
- **`md`** (:21-48): escapes first, then — protecting single-line backtick code spans so formatting
  stays literal inside them — applies **bold** `**…**`, **italic** `*…*` and `_…_`, and
  `[label](url)` links. Links render **only for absolute http(s) URLs** (`isSafeUrl`,
  `/^https?:\/\/[^\s"'<>]+$/`, :53-55) as `<a target="_blank" rel="noopener noreferrer">`;
  unsafe, relative, protocol-relative, and fragment URLs stay escaped plain text. **No block-level
  markdown** (no headings, lists, or fenced code blocks).
- Parity enforced by `test/page-markdown-parity.test.mjs` (**test-source evidence only**, never
  executed here): vm extraction of the page functions (:17-41), a 24-case table (:43-68), md parity
  (:70-74), esc parity (:76-80), link handling (:82-90), new-tab behavior (:92-97).

## CT-6: session files

See `05-project-profile.md` persistence roots. `server.json` is intentionally left on exit
(:419-420 comment); staleness is handled by the pid-liveness check in `cmdUrl` (:505-521) and the
`runningServer` pid + `/listener` reuse probe (:430-438).

## Agent operating contract (SKILL.md summary — stand-alone)

Source: `SKILL.md` (dirty working-tree version), sections: Listening mode (:17-42), Patching
(:43-103), Start (:104-138), Resume (:139-153), Event rule (:154-170), Handling a send (:171-228),
Interview method (:229-283), Visualize (:284-367), Subagent or inline (:368-398), Terminal input
(:399-407), Finish (:408-441), Wait mode (:443-483), state.json (:484-539, event/action shapes
:532-538). This summary is
sufficient to map behavior without reading SKILL.md; the file remains the normative source for the
agent.

**Files.** `state.json` is session state the SKILL workflow expects the agent to update via `patch`;
`events.jsonl` is normally populated by page sends. Neither is caller-identity enforced: local
`patch` has no caller check, and `/send` accepts requests without an `Origin` header; `visual.html`
is the third artifact.

**Listening modes.** Choose by actual harness behavior. **Persistent Monitor** is appropriate only
if the harness delivers foreground `serve --monitor` events after the turn ends; then publish the
update and end the turn. **Wait mode** keeps the turn active and returns to the foreground `wait`
loop; a timeout means wait again, and yielded processes are polled in ≤60 s steps. “Return to
listening” means resume the chosen mode. Whether a harness delivers Monitor lines remains U1;
Wait turn/polling behavior remains U6; neither server stdout heuristics nor `selfListening` proves
that a live reader exists.

**Start (5 steps).** 1. `new --topic --intent --doc` (doc default `docs/<slug>-design.md`); pass
   `--intent` as the user's goal in their words in 1–2 sentences (topic is title, intent is why;
   omit it only when the topic is a bare phrase with no goal attached, SKILL.md:109-112).
2. Patch round 1: 1-3 independent questions, each with level+levelReason, ratings, rec+why; terms;
axes only if replacing the default (round-1 patch only); `agent.status waiting`. 3. Persistent
Monitor: `serve --session <s> --open --monitor` (`--monitor` only when the harness subscribes stdout;
otherwise Wait mode; `--open` only on Start; `--lan` opt-in for a second machine — tokenized LAN URL,
drop `--open`). 4. `url` (`--all` with `--lan`). 5. Print ONE line: URL(s) (token included), question
count, doc path.

**Resume (4 steps).** `sessions` (project derived from cwd) → pick a session directory → read its
`state.json` once + drain `pending --session <dir>` in the same turn, **applying each pending action
in order**, with one patch `handled = last seq` → `serve --session <dir>` **without** `--open`
(port retry reconnects the tab). Session selection is always explicit (`--session DIR`); there is no
implicit current session (CT: 20 "Session selection"). Boundary cases: nothing pending → nothing to
apply and no drain patch specified (CT-3 read path); a pending `finish` → follow Finish below
through doc/export/stop — the workflow then stops and no later `serve` is started.

**Event rule.** Every `{"type":"send"}` monitor line **is** user input — act immediately in that
turn; never ask for confirmation. `ready`/errors/exit are status. A draw-subagent completion is a
second wake-up and is acted on in that turn.

**Handling a send (7 steps).** 1. Patch `agent.status working`. 2. Per action: **answer** (copy
kind/option/options/text; status answered; multi accept = selected set equals rec.options);
**thread** (append user msg with the send's `at` + agent reply; never answers the question);
**defer** → deferred; **reopen** → reopened + `answer:null`; **explore** (one row per option, each with
2–4 pros and 2–4 cons — authoring guidance, not validated, CT-1 — honest cons, may change rec + `updated:true`;
usually the sole action); **visualize** (draw per Subagent-or-inline); **visual-feedback** (append
visual.thread user+agent reply + request redraw, queued if a draw is in flight); **finish** → Finish.
Contradicting an **answered** question never changes the recorded answer: status reopened + quoted
note in thread + rec moved to the implied option + `updated:true`. 3. Rec change on an open
question → `updated:true` (false once answered). 4. Next round: frontier ≤3 questions with `deps`;
next round number; when the tree is walked, note it. 5. **Ordinary turns never redraw**: when an
answer, reopen, or changed recommendation affects what an existing visual shows, patch only
`visual.stale:true` (no file/version/at/note change, no draw); explicit visualize/visual-feedback
still draw; Finish reconciles. 6. ONE patch closing with `agent.status waiting` + `handled = seq` —
never split the round patch and the ack. 7. One terminal line, e.g. `grill: handled send #3 (Q2 → B,
Q4 thread); round 4 has 2 questions; visual v3 out of date`.

**Interview method.** Frontier rounds; title/body/2–4 options unless none are sensible (then
`options: []` and `rec.text`, SKILL.md:240); rec with a one-paragraph why naming the trade-off;
stakes×closeness + levelReason (skim = low stakes; check = high stakes clear answer; careful = high
stakes close call; yours = pure preference, page shows "My lean"); ratings on all options except
`yours`; default axes ux/correct/risk/cost replaceable once in the round-1 patch, never mid-grill;
why names the weakest axis or says best-on-every-axis plainly; `multi:true` only for non-excluding
options with a rec.options set and no "all of the above"; explore the codebase instead of asking when
possible; maintain terms; `durable` passes 3 gates (hard to reverse, surprising, real trade-off) and
shapes the doc only; stop when the tree is walked.

**Visualize.** One artifact per grill. Use a `prototype` for a UI topic and a `diagram` otherwise;
decide from topic and current questions. User feedback may switch the kind (`SKILL.md:286-290`).
For existing-app work, a prototype uses real app context/chrome. Questions are source of truth;
the visual is derived. **Inference:** when feedback changes the kind, include the new `visual.kind`
in the patch; one-level merge preserves omitted fields (`server.mjs:590-598,631-642`; drawing guidance
`SKILL.md:336-337`).
Default is a background subagent draw. The page checkbox is checked by default; `subagent` is
carried on visualize/visual-feedback/finish-with-visual (absent = true). `subagent:false` selects
inline drawing this turn (read visual-brief.md; write file; terminal rules apply).
Draw on first Visualize, Regenerate, visual feedback, or Finish reconciliation; a requested redraw
covers all current questions.
Subagent flow: stat mtime → launch one background subagent with the template prompt → patch
`drawing:{seq}` (first draw also kind+version 0+thread:[]+stale:false) → keep handling sends → on
landing, stat again (exists + newer mtime) → patch version+1 + note + drawing:null → if queued is
non-empty, draw the bullets next → print one terminal line.
Queued mode: an in-flight draw wins; new requests queue as text bullets. The newest queued request
determines subagent vs inline mode; recover the flag from `events.jsonl`. For queued inline work, set
`agent.status` to working and clear `queued` when marking drawing; publish the completed version and
return to waiting, leaving `handled` unchanged (the queued sends were already acknowledged).
Never bump without a new file, or create a file without bumping. First-draw failure → `visual:null` +
top-level note; redraw failure → `drawing:null` + agent thread message; neither bumps the version.
A subagent in flight wins; new requests queue. Background draws require a top-level session.

**Finish (SKILL.md:408-441; identical sequence in 40 W9).** 1. Write the design doc to `doc`
(relative to the project root; default `docs/<slug>-design.md` — terminal input can change `doc`,
e.g. "write the doc to …", SKILL.md:401-406): exhaustive, self-contained, in order — summary
(linking the visual at its export path, step 3, when there is one); **Terms** (each with its Avoid
list); **Why** (the problem in the user's words); **Locked decisions** (every durable question: decision + ratings table
options×axes, decision bold, word ratings, never invent, rejected options and why each lost);
**Routine choices**; **Verified facts**; **Risks**; **Deferred** (+reopen conditions); **Open
threads**; levels stay out of the doc.
2. Patch `"finished":{"doc":…}` + `"agent":{"status":"waiting"}` (after a page Finish this is the
send's one patch, with `handled`). 3. If `state.visual` exists it must be reconciled with every
answered question **before export**: if no draw is in flight, it is not stale, and nothing
disagrees, copy `<session>/visual.html` to the export path **beside the current doc — same folder,
same slug, `-visual.html`** (`docs/<slug>-visual.html` while `doc` is the default; a doc moved
outside `docs/` by terminal input takes its export along, SKILL.md:401-406,429-438) and add
`"visual":<that path>` to `finished` (`finished` is replaced whole, so repeat `doc` — or fold this
into the step-2 patch); otherwise request one reconciling draw (or let the in-flight one land),
return to listening, and when it lands copy the file and patch `finished` with `visual` then. An
inline-selected finish draws before step 2 and exports in the same patch. 4. Once no draw is in
flight and the exports are complete, stop the Monitor (TaskStop) or the server per Wait mode.
5. Print one line with the doc path (and the visual's). The SKILL workflow instructs the agent to
   write `finished` via `patch`; the page never writes `state.json` and the server does not set it
   automatically. `cmdPatch` has no caller-identity check (server.mjs:771-802), so this is not an
   enforced ownership guarantee.

**Wait mode.** `serve --detach --open` (drop `--open` on resume / with `--lan`); never a harness
background task or shell `&`; verify with `url`; if detached children are terminated, use a
harness-managed shell session; a live page ≠ listening. Loop: 1. drain `pending` like Resume step 3
(apply each action in order, then ack); 2. `wait --after <handled>` (`--timeout` default 480 bounds
the idle wait-process; exit 0 = send → handle + ack + loop; exit 3 = idle → re-wait; other failures
→ inspect/recover or report inactive listener); 3. draw completion → publish version → return to
the loop. Stop only per turn-boundary rules; on Finish stop the server via the verified pid in
`server.json`.

**Terminal input.** Unambiguous typed text answers the current question, recorded like a page send
(`handled` unchanged). The doc path may also be changed this way ("write the doc to …" → patch
`"doc"`, SKILL.md:401-406).

## Drawing rules (visual-brief.md summary — stand-alone)

Source: `visual-brief.md` (71 lines). Role: draw **one** HTML file. Inputs: `state.json` (topic,
terms, questions with status/options/rec/answer/thread/explore, `visual.thread` feedback newest
last), the existing `visual.html` on redraw (edit it, keep stable regions), and the project root when
matching a real UI/code. **Source of truth = the questions**: answered → drawn plain; open / reopened
/ deferred → drawn as the rec with an `assumed · Qn open` marker (dashed outline / corner tag); never
draw contradictions. **File**: one self-contained `visual.html`; inline CSS/JS; system fonts; no
network or external assets except the Mermaid CDN option; `grep -n '://'` must show only the Mermaid
script tag; a header HTML comment records topic, question ids + phrases, assumed regions, redraw
changes. **Prototype**: working page with real controls and plausible fake data; for an existing app,
reproduce the real page chrome and the app's own look (read stylesheets/tokens/components; copy
colors/type/spacing/radii/borders), existing as-is + changes as designed, screenshot-like fidelity,
web fonts → nearest system fallback noted in the comment; for new UI, a good wireframe in a neutral
palette. **Diagram**: inline SVG or HTML boxes + SVG arrows; legend; labeled edges; >~15 nodes may
embed Mermaid from CDN with a one-line network note. **Reply**: never paste the file; ONE line saying
what it shows/changed, naming question ids — the interviewer copies it to the version note.

