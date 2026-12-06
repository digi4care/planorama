# Architecture & migration — Planorama

> **Status: historical exploration.** This Deno-port analysis is preserved unchanged as a
> record of the pre-monorepo migration planning. Its premise (a behavior-preserving Deno
> port as the immediate next step) and its description of the dependency-free Node app are
> superseded: the shipped implementation is Node/SvelteKit/adapter-node in this repository,
> and the long-term framework/runtime choice remains open with Deno still a candidate.
> Treat its recommendations as exploratory, not current decisions.

Handoff document for a clean session continuing the Deno port of the current
guided-question workflow server in the sibling source repository
`../../grill-with-ui/`. The selected product name is **Planorama**; Deno is
the chosen runtime for the first, behavior-preserving port. Technical
references to the runtime below do not make it part of the product name.

**Status of this document**

- The **Deno direction is chosen**. Everything else below is labeled:
  - **FACT** — verified by direct inspection of the current source and tests
    (path:line cited). Facts describe the original Node implementation; they
    are not claims about Deno behavior.
  - **REC** — recommended design; needs validation before building.
  - **OPEN** — unresolved decision that needs a user call.
- **Deno port tests have not run.** The focused Node run for the explicit
  Monitor change passed 4 tests; see [`current-behavior.md`](current-behavior.md).


---

## 1. Source identity (FACT)

Verified against the repository listing and file contents on 2026-12-02:

- The entire server is **one dependency-free Node ESM file**,
  [`server.mjs`](../../grill-with-ui/server.mjs) (810 lines), with a
  `#!/usr/bin/env node` shebang and the header comment "Plain Node, no
  dependencies, no build step." [imports and header](../../grill-with-ui/server.mjs#L1-L35)
- There is **no `package.json`** anywhere in the repo; the tool is run
  directly from source. There are no npm dependencies — no `ajv`, nothing.
- Imports are only Node builtins: `node:http`, `node:crypto`, `node:fs`,
  `node:path`, `node:os`, `node:tty`, `node:child_process` (`execFileSync`,
  `spawn`), `node:url`. [imports](../../grill-with-ui/server.mjs#L28-L35)
  All files are ESM `.mjs` with `import` syntax — **no CommonJS anywhere**,
  so no `--unstable-detect-cjs` or `.cjs` rename is needed.
- The CLI surface is **seven subcommands in one binary**: `new`, `serve`,
  `sessions`, `pending`, `wait`, `url`, `patch`. Unknown names print one
  `grill:` usage line on stderr and exit 2. [dispatch](../../grill-with-ui/server.mjs#L804-L810)
  [parser and errors](../../grill-with-ui/server.mjs#L45-L69)
- Supporting source files: [`page.html`](../../grill-with-ui/page.html) (the
  single-page UI, served with a theme placeholder replaced),
  [`markdown.mjs`](../../grill-with-ui/markdown.mjs) (inline-only markdown
  renderer; `page.html` inlines the same function, kept equal by a parity
  test), [`SKILL.md`](../../grill-with-ui/SKILL.md) (agent workflow), and
  [`README.md`](../../grill-with-ui/README.md).
- Tests: [`test/server.test.mjs`](../../grill-with-ui/test/server.test.mjs)
  (~1285 lines, `node:test` + `node:assert/strict`) plus browser E2E files
  (`page.e2e.mjs`, `listener.e2e.mjs`, `manual-visual.e2e.mjs`,
  `subagent-toggle.e2e.mjs`) that need Playwright + Chromium, and
  `markdown.test.mjs` / `page-markdown-parity.test.mjs`.
- CI runs `node --check server.mjs`, `node --check markdown.mjs`, and
  `node --test test/*.test.mjs` on a **Node 20 / 22 / 24** matrix — so the
  supported runtime floor is Node 20, not 22.
  [ci.yml](../../grill-with-ui/.github/workflows/ci.yml)
- The test harness spawns the server as `process.execPath [SERVER, ...args]`
  with `GRILL_HOME` pointed at a fresh temp dir — it inherits whatever
  runtime executes the test file. [test harness](../../grill-with-ui/test/server.test.mjs#L17-L31)

---

## 2. Load-bearing current facts

These behaviors are the contract the port must preserve. Each row was
re-checked against the source; [`current-behavior.md`](current-behavior.md)
carries the full detail.

| Area | FACT (citation) |
|---|---|
| Session storage root | `GRILL_HOME` env, default **`~/.grill-with-ui`** — a persistent home directory, **not** a temp dir. Global theme prefs live at `$GRILL_HOME/ui.json`. [home](../../grill-with-ui/server.mjs#L37-L44) |
| Project identity | `projectRoot(cwd)`: real path of the Git common root (`git rev-parse --path-format=absolute --git-common-dir`, so all worktrees share a key), falling back to realpath of cwd outside Git. `keyOf` strips leading separators and maps `/`, `\`, `:` runs to `-`. Called with `process.cwd()` — there is no `--project` flag today. [identity](../../grill-with-ui/server.mjs#L73-L83) |
| Session layout | `$GRILL_HOME/sessions/<key>/<YYYYMMDD-HHMMSS[-n]>/` containing `state.json`, `events.jsonl`, `server.json`, `listener.json`, `serve.log`, optional agent-written `visual.html`. [creation](../../grill-with-ui/server.mjs#L86-L104) [serve files](../../grill-with-ui/server.mjs#L277-L284) |
| Atomic writes | `writeJson`: temp file in the same directory + rename; used for `state.json`, `server.json`, `ui.json`, `listener.json`. [writer](../../grill-with-ui/server.mjs#L58-L64) |
| Patch core (pure) | `applyPatch(state, patch, now)` + `stampTimes` + `validateState` + `validateAxesChange` are **already pure functions** — state in, next state or `PatchError` out, no I/O. Merge rules: `null` deletes, `agent`/`visual` merge one level, questions keyed by `id` (thread appends), terms keyed by `term`, everything else replaces whole; server stamps omitted times. [merge/stamps](../../grill-with-ui/server.mjs#L524-L654) [validation](../../grill-with-ui/server.mjs#L656-L769) |
| `patch` command | Reads JSON from `--file` or stdin fd 0 (guarded by `tty.isatty(0)`), applies + validates, atomically replaces `state.json`, prints one summary line `{ok, questions, open, handled, bytes}` — never the state. Every failure is one `grill:` stderr line, exit 2; state untouched on rejection. [cmdPatch](../../grill-with-ui/server.mjs#L771-L802) |
| Event contract | One browser Send = one JSONL line `{type:"send",seq,at,session,actions}` appended to `events.jsonl` **and** the identical line printed to foreground `serve` stdout; append happens before print. `seq` resumes above the max on restart; `actions` must be a non-empty array. [send endpoint](../../grill-with-ui/server.mjs#L366-L375) [seq init](../../grill-with-ui/server.mjs#L277-L284) |
| Monitor stdout contract | Foreground stdout is a line protocol: one `{"type":"ready","url",...,"session"}` line first, then one line per Send; diagnostics go to stderr only. `stdoutIsRead()` treats readable pipe stdout as a live Monitor (tty/file/char-device do not count); `--monitor` forces listener status when stdout is redirected, and is forbidden with `--detach`. [stdoutIsRead](../../grill-with-ui/server.mjs#L163-L165) [flag check](../../grill-with-ui/server.mjs#L244-L282) [ready](../../grill-with-ui/server.mjs#L407-L417) |
| Listener freshness | `listenerOf`: a serve that is itself the listener, else `listener.json` heartbeat (written by `wait` every 2 s) or `state.json` mtime from a patch, fresh for 30 s. [listener algorithm](../../grill-with-ui/server.mjs#L152-L175) |
| `wait` | CLI long-poll **without HTTP**: polls `events.jsonl` every 250 ms, writes `listener.json` every 2 s, prints the first event with `seq > --after` and exits 0; default `--after` is the last on-disk seq; default timeout 480 s, exit 3 on timeout. [wait](../../grill-with-ui/server.mjs#L473-L497) |
| `serve --detach` | Spawns `process.execPath [SELF, ...args minus --detach]` detached with output to `serve.log`, waits ≤10 s for `server.json` to name the child pid, prints one ready line (with `pid`, `log`) and exits; reuses a live server after a pid-alive + `/listener` session probe (`already:true`). [detach](../../grill-with-ui/server.mjs#L425-L470) |
| HTTP routes | `GET /` (HTML + theme), `/state` (last-good JSON, 404 before first valid), `/listener`, `/events` (NDJSON), `/visual` (404 JSON if absent; else CSP `sandbox allow-scripts`); `POST /send`, `/theme`; everything else 404 JSON; `cache-control: no-store` on all responses. [routes](../../grill-with-ui/server.mjs#L335-L384) |
| HTTP security | Loopback `127.0.0.1` default; Host-header allowlist against DNS rebinding; LAN/`--host` exposure mints a fresh 128-bit token (`crypto.randomBytes(16)`), required (timing-safe compare) on every non-loopback socket, carried as `?t=` in the printed LAN URL; Origin allowlist on POSTs (no-Origin local clients allowed); request bodies >1 MiB → 413 with drained socket. [token/host](../../grill-with-ui/server.mjs#L244-L276) [checks](../../grill-with-ui/server.mjs#L313-L384) |
| Port selection | Explicit `--port` wins; otherwise retry the port remembered in `server.json`, and on `EADDRINUSE` fall back to ephemeral (`listen(0)`) so an open tab survives restart. [port](../../grill-with-ui/server.mjs#L386-L398) [rememberedPort](../../grill-with-ui/server.mjs#L499-L503) |
| Shutdown | `SIGINT`/`SIGTERM`/`SIGHUP` → `process.exit(0)`; `server.json` intentionally left on disk to remember the port. [signals](../../grill-with-ui/server.mjs#L419-L423) |
| Browser page | `page.html` polls `/state` then `/listener` ~1/s, renders only on change, marks server gone after 3 s of failed fetches; staged answers/drafts in `localStorage` keyed by project + session-created; Send ships all staged items in one event. [polling/storage](../../grill-with-ui/page.html#L342-L436) [send](../../grill-with-ui/page.html#L511-L563) |
| Markdown | Inline-only renderer (code, bold/italic, absolute `https?://` links with `noopener noreferrer`), escape-first; `markdown.mjs` is the testable seam and `page.html` inlines the same function (parity test). [renderer](../../grill-with-ui/markdown.mjs#L1-L55) |
| Exit codes | `2` usage/validation errors (`die` default), `3` wait timeout, `1` server/detach/url failures; success paths exit 0. [die](../../grill-with-ui/server.mjs#L57) [dispatch](../../grill-with-ui/server.mjs#L804-L810) |

---

## 3. Target organization: minimal modular monolith

**REC.** Keep the product as one CLI + one local server (a modular monolith —
the current shape is already right), and split it internally into a **pure
core** and **runtime edges**. Nothing about the Deno port requires services,
workers, or a framework.

### 3.1 Why this split, specifically

- **FACT.** The patch/state machinery is already pure: `applyPatch(state, p,
  now)`, `stampTimes(p, state, now)`, `validateState(s)`,
  `validateAxesChange(prev, next)`, plus the merge helpers, are functions of
  their arguments with no I/O — they only throw `PatchError`.
  [merge/stamps](../../grill-with-ui/server.mjs#L524-L654) [validation](../../grill-with-ui/server.mjs#L656-L769)
  The port should preserve that purity deliberately, because it is what
  makes behavior lockable by cheap unit tests instead of socket-level tests.
- **FACT.** The impure remainder is concentrated and small: HTTP serving,
  file reads/writes, process spawning (git, browser opener, detached self),
  signals, tty inspection, and env reads (`GRILL_HOME`).
- **REC.** Extract the core so the Deno port is verified at two levels: unit
  tests on the pure fold (merge/validate/stamp/cursor math), contract tests
  on the edges. The same seam also keeps the door open for the future suite
  (§10) without designing for it now.

### 3.2 Module map (proposed)

```
src/
  core/                    # pure: no Deno.*, no node:*, no fs/env/clock reads
    patch.mjs              # applyPatch, mergeOne, patchQuestions, patchTerms, clean
    stamp.mjs              # stampTimes (clock passed in as `now`)
    validate.mjs           # validateState, validateAxesChange, STATUSES/LEVELS/RATINGS/DEFAULT_AXES
    events.mjs             # event line shape, seq math, readEvents parsing of raw lines
    listener.mjs           # listener freshness decision from injected signs + now
    identity.mjs           # keyOf, stamp(id), session-id collision suffixing
  edges/                   # the only modules with I/O
    fs.mjs                 # read/writeJson (atomic tmp+rename), append, stat
    http.mjs               # request routing, host/origin/token guards, body limits
    proc.mjs               # spawn/execFileSync (git, opener, detached self), signals, pid-alive
    env.mjs                # GRILL_HOME resolution, tty inspection, network interfaces
  app/
    server.mjs             # subcommand dispatch + the seven command handlers
    serve.mjs              # cmdServe orchestration: routes -> core, long-lived state
    cli.mjs                # parseArgs, die/print, usage line
  page.html                # served asset (unchanged contract)
  markdown.mjs             # already a pure, tested seam — move as-is
```

- **REC.** Dependency direction: `app → edges → runtime`, `app → core`, and
  `core` imports nothing outside `core/`. `core` receives state, patches,
  raw event lines, and `now` as arguments.
- **REC.** Do the extraction as **verbatim code motion first, refactor
  second** (§8 Phase 2), so the existing suite detects any accidental
  behavior change.
- **FACT (current coupling to untangle).** Today the pure functions sit in
  the same file as the edges, `HOME` is computed from `process.env` at module
  load time [home](../../grill-with-ui/server.mjs#L37), and `cmdServe`
  closes over fs/http directly. None of this blocks the port, but the seam
  does not exist yet.

---

## 4. Runtime strategy: compat-first vs Deno-native

### 4.1 Compatibility surface (FACT, from official Deno docs)

Every builtin the source imports — `node:http`, `node:crypto`, `node:fs`,
`node:path`, `node:os`, `node:tty`, `node:child_process`, `node:url` — is
implemented in Deno's Node compatibility layer
(https://docs.deno.com/api/node/). The code uses no npm packages, no CJS, no
`node:test` features beyond the standard runner, and `import.meta.url` (not
`import.meta.dirname`). So unlike a typical port, **no unstable flags and no
dependency shims are expected to be needed at all**.

Specific call sites that still need Phase-1 verification under Deno
(**REC**: one focused test each before relying on them):

- `fs.readFileSync(0)` reading piped stdin for `patch`
  ([cmdPatch](../../grill-with-ui/server.mjs#L771-L790)) — the source
  deliberately avoids `process.stdin` because touching it flips fd 0 to
  non-blocking; confirm the shim preserves that.
- `tty.isatty(1)` + `fs.fstatSync(1)` mode inspection in `stdoutIsRead`
  ([stdoutIsRead](../../grill-with-ui/server.mjs#L163-L165)) — the Monitor
  heuristic depends on these being faithful.
- `process.on("SIGHUP")` and friends
  ([signals](../../grill-with-ui/server.mjs#L419-L423)) — Deno's signal
  support differs per platform; `SIGHUP` is Unix-only.
- `process.execPath` self-spawn for `serve --detach`
  ([detach](../../grill-with-ui/server.mjs#L440-L470)) — under Deno this is
  the `deno` binary, so the child needs permission flags (§7.1).
- `os.networkInterfaces()` for `--lan`
  ([lanIPv4](../../grill-with-ui/server.mjs#L191-L206)) — gated behind
  `--allow-sys` in Deno.
- `fetch` + `AbortSignal.timeout` in the detach reuse probe
  ([runningServer](../../grill-with-ui/server.mjs#L425-L438)) — both are
  stable globals in Deno; low risk.
- The test harness spawns `process.execPath`
  ([test harness](../../grill-with-ui/test/server.test.mjs#L17-L31)); under
  `deno test` that is `deno` itself, so spawned children get **no permission
  grants** unless the harness passes them — the harness must be adapted as
  part of the port, not treated as a shim detail.

### 4.2 Option A — Node compatibility-first

Run the existing `.mjs` files unmodified under Deno via the `node:*` shims.

- **Pros.** Smallest diff; behavior preservation is near-automatic; the
  existing `node:test` suite is designed to run under `deno test`'s
  `node:test` support; fastest proof that the compat assumptions in §4.1
  hold.
- **Cons.** Keeps Node semantics for HTTP, signals, and fd inspection rather
  than Deno natives; permissions stay coarse; "runs under Deno" can quietly
  become the end state.
- **Risk.** Low — and it is a stepping stone, not a destination.

### 4.3 Option B — Deno-native conversion

Rewrite the edges on `Deno.serve`, `Deno.*` fs APIs, `Deno.Command`,
`Deno.addSignalListener`, with a `deno.json` (tasks + permissions).

- **Pros.** Idiomatic; fine-grained permission story
  (https://docs.deno.com/runtime/fundamentals/security/); single runtime
  story; enables a clean `deno compile` evaluation.
- **Cons.** Largest single change; every edge behavior — the Monitor stdout
  heuristic, 413 socket draining, Host/Origin guards, remembered-port
  fallback, detach reuse probe — must be re-verified against §2; mixes a
  runtime port with a behavior port, the two hardest things to debug at
  once.
- **Risk.** Behavior drift hides inside "equivalent" rewrites of exactly the
  contracts in §5.

### 4.4 REC — staged hybrid

1. **Phase 1 compat-first:** run the unchanged source and its test suite
   under Deno with shims; fix only true incompatibilities.
2. **Phase 2 seam extraction:** carve `core/` out of `server.mjs` with pure
   unit tests, still on shims. This is where behavior gets locked by tests
   instead of by runtime luck.
3. **Phase 3 native edges:** swap one edge at a time (`http`, then `fs`,
   then `proc`/signals), each gated by the §5 contract checklist. Add
   `--project` here (§6).
4. **Phase 4 packaging:** `deno.json` tasks with scoped permissions,
   `deno compile` evaluation, delivery decision.

**Why not A-only:** leaves the project on shims with no permission story.
**Why not B-only:** big-bang rewrite of exactly the subtle behaviors
(Monitor heuristic, patch atomicity, listener freshness) that the tests
currently pin down only end-to-end.

---

## 5. Contracts to preserve

The port is done when these invariants hold identically under Deno. Each row
is FACT today (citations in §2 and `current-behavior.md`) and a release
gate for the port.

### 5.1 CLI contract

- Seven subcommands `new|serve|sessions|pending|wait|url|patch`, strict
  `--name value` / bare `--flag` parsing, `--session` must name an existing
  folder, unknown command → one `grill:` usage line on stderr, exit 2.
- Exit codes: `0` success, `2` usage/validation (including every patch
  rejection, with `state.json` untouched), `3` wait timeout, `1`
  server/detach/url failures.
- `new` prints one JSON object `{session, key, project, id, doc, intent}`;
  `sessions` prints one JSON line per session (unfinished by default,
  `--all` includes finished); `pending` replays original event lines past
  `agent.handled`.
- Error and help wording is user-visible; treat wording changes as contract
  changes unless deliberately approved. (The `grill:` prefix is a literal
  current string; renaming it is a product decision, not part of the port —
  §9.)

### 5.2 HTTP contract

- Route table, status codes, and error JSON shapes exactly as in §2
  (`/`, `/state`, `/listener`, `/events`, `/visual`, `/send`, `/theme`,
  404 fallback, `no-store` everywhere).
- Security behaviors are contract, not hardening detail: Host allowlist,
  LAN token mint/compare/placement, Origin rules (including the `"null"`
  origin carve-out for the sandboxed visual iframe), 1 MiB body limit with
  drained-socket 413, CSP sandbox on `/visual`.
- `/state` last-good semantics: a transiently invalid hand-edited
  `state.json` serves the last parse that worked; 404 only before the first
  valid read.

### 5.3 State / event contract

- `state.json` schema and merge semantics exactly as validated by
  `validateState` today (statuses, levels, ratings, axes, threads, visual,
  terms, agent); `null`-deletes; question/term keying; thread appends;
  server-stamped times with explicit times winning.
- Atomic tmp+rename writes; readers never see half a file.
- Event line shape `{type:"send",seq,at,session,actions}`; monotonic `seq`
  per session surviving restart; append-before-print ordering; `actions`
  non-empty.
- `listener.json` heartbeat shape and 30 s freshness; `server.json` fields
  (`url, port, pid, started, host, lanUrl?`) and its deliberate survival
  after exit.

### 5.4 Monitor contract

- Foreground stdout is protocol-only: first the `ready` line (optional
  `lanUrl`), then one JSON Send line per submission; all diagnostics on
  stderr; open failures never change stdout or fail setup.
- `stdoutIsRead` semantics: pipe = listened, tty/file/char-device = not;
  uninspectable stdout assumes listened. `--monitor` forces listened and is
  rejected with `--detach`.
- `serve --detach`: ready line with `pid`/`log`, ≤10 s startup budget,
  `already:true` reuse via pid-alive + `/listener` session probe.

### 5.5 Wait contract

- `--after` default = last on-disk seq at startup; first event with
  `seq > after` printed verbatim and exit 0; 250 ms poll; `listener.json`
  heartbeat every 2 s; default timeout 480 s; timeout exits 3 (not an
  event); callers reissue.

**REC.** Encode the pure parts of these contracts (merge/validate/stamp,
seq math, listener freshness windows, id keying) as `core/` unit tests in
Phase 2 — they are the subtlest logic in the repo and the most likely to
drift during a runtime swap.

---

## 6. Project identity, `--project`, and state location

### 6.1 Current behavior (FACT)

- Project identity is derived **from the process cwd**: Git common root if
  inside a worktree, else the realpath of cwd; the session key is a
  filesystem-safe encoding of that path. [identity](../../grill-with-ui/server.mjs#L73-L83)
- Only `new` and `sessions` use project identity; every other subcommand
  takes an explicit `--session DIR`.
- All server-managed state lives under `$GRILL_HOME` (default
  `~/.grill-with-ui`): per-session folders plus the global `ui.json` theme.
  **Nothing is written into the user's project by the server.**
- Project-local final artifacts do exist, but they are **agent-written, not
  server-written**: the design doc at `state.doc` (typically
  `docs/<slug>-design.md` in the user's project) and the optional exported
  visual `docs/<slug>-visual.html`, per the skill's Finish workflow.
  [finish paths](../../grill-with-ui/SKILL.md#L408-L441)

### 6.2 REC — explicit `--project`

- Add `--project <dir>` to `new` and `sessions`: resolve it, realpath it,
  and derive the Git common root from **that directory** instead of cwd.
  Default remains cwd, so the change is purely additive and the current
  contract is untouched.
- Rationale: today there is no way to create or list sessions for a project
  without `cd`-ing into it, which forces wrappers and harnesses to manage
  cwd. An explicit flag makes the identity input visible and testable.
- Keep the Git-common-root rule itself unchanged — worktree sharing is
  deliberate behavior with tests.
- Session-scoped commands (`serve`, `wait`, `patch`, `url`, `pending`) do
  not need `--project`; they already address sessions directly.
- **OPEN:** whether a `GRILL_PROJECT` env fallback should accompany the flag
  (mirroring the `GRILL_HOME` pattern) or the flag should stay the only
  override.

### 6.3 Keep the two storage classes distinct

**REC.** Preserve this split in the port; do not merge them:

| Class | Contents | Location | Owner | Lifetime |
|---|---|---|---|---|
| Session state | `state.json`, `events.jsonl`, `server.json`, `listener.json`, `serve.log`, `visual.html`, global `ui.json` | `$GRILL_HOME` (default `~/.grill-with-ui`) | server | until user deletes; survives reboots |
| Final artifacts | design doc, exported visual | the user's project (`state.doc`, `docs/<slug>-visual.html`) | agent (per SKILL.md) | permanent, user-facing |

- Do not move session state into the project silently: `server.json` holds a
  runtime pid/port, `serve.log` is diagnostic, and users have cleanup
  expectations around a dot-directory home.
- The port must keep `GRILL_HOME` overridable — the test harness depends on
  pointing it at a fresh temp dir per run
  ([test harness](../../grill-with-ui/test/server.test.mjs#L14-L16)).

---

## 7. Deno permissions and `deno compile`

### 7.1 Permission scoping (REC)

Deno denies filesystem/network/etc. access by default; grants are per-run
flags or `deno.json` permission entries
(https://docs.deno.com/runtime/fundamentals/security/). The actual call
sites imply, per subcommand:

| Command | Needs |
|---|---|
| `new` | read cwd (realpath), write `$GRILL_HOME`, run `git`, env `GRILL_HOME` |
| `sessions` | read `$GRILL_HOME/sessions`, run `git`, env `GRILL_HOME` |
| `serve` | read session dir + `page.html` (module dir), write session dir + `ui.json`, net bind (loopback; LAN if requested), run browser opener, env, sys `networkInterfaces` (for `--lan`), signals |
| `serve --detach` | the above **plus** run `process.execPath` (the `deno` binary) with flags that re-grant the child its permissions |
| `pending` | read session dir |
| `wait` | read session dir, write `listener.json` |
| `url` | read session dir, run/kill signal-0 pid probe |
| `patch` | read session dir + patch file or stdin, write session dir |

- **REC.** Start permissive-but-explicit (no blanket `--allow-all`), then
  tighten once `--project` exists. Note the tension: `$GRILL_HOME` and
  session dirs are runtime-chosen, so fully-scoped `--allow-read/write`
  path lists need either broad grants or a wrapper that computes them.
- **FACT-shaped gotcha (verify in Phase 1/3).** `serve --detach` spawns
  `deno server.mjs serve ...` as a child; a spawned `deno` without
  permission flags will deny or prompt. The detach path must propagate
  grants (flags on the child command line, or a `deno.json` permissions
  block picked up via cwd/config discovery). Same issue for the test
  harness's `process.execPath` spawns (§4.1).

### 7.2 `deno compile` implications (FACT about Deno + analysis)

`deno compile` embeds the module graph into one executable; assets outside
the graph need `--include`, and permissions are fixed at compile time
(https://docs.deno.com/runtime/reference/cli/compile/). Consequences:

- **Asset.** `page.html` is read from the module's directory at request time
  ([page read](../../grill-with-ui/server.mjs#L288-L289)); a compiled binary
  needs it embedded (`--include`) and the read path verified against the
  embedded VFS.
- **Dynamic paths.** Session state lives under a runtime-chosen
  `$GRILL_HOME` and (with §6.2) a runtime-chosen project dir. A compiled
  binary bakes its permission grants at compile time, so fs grants would
  have to be broad — weakening the permission story that motivated Deno.
- **Self-spawn.** `serve --detach` passes `SELF` (the script path) as the
  first child argument ([detach](../../grill-with-ui/server.mjs#L440-L470)).
  In a compiled binary there is no script path; the child re-executes the
  same binary and `SELF` would arrive as a bogus positional argument and
  fail dispatch. The detach spawn needs a compiled-mode variant (drop the
  script-path argument) — small, but only discoverable by testing the
  artifact.
- **Git dependency.** `new`/`sessions` shell out to `git`; a compiled binary
  still requires `git` on the host (or a fallback to cwd-only identity).
- **REC.** Evaluate delivery as (1) `deno install -g` from source with
  scoped permission flags (keeps the permission story, needs Deno
  installed); (2) `deno compile` single binary per platform with broader
  baked grants (best UX, weakest sandbox); (3) both. **OPEN (user
  decision):** delivery form — do not pick silently.

---

## 8. Staged port plan with test gates

> Gates use the repo's existing tests plus named additions. **No Deno-port
> test results are claimed yet.** The focused Node Monitor run passed 4
> tests; see [current behavior](current-behavior.md). Commands below are
> documented invocations ([README](../../grill-with-ui/README.md#L232-L250),
> [ci.yml](../../grill-with-ui/.github/workflows/ci.yml)). A contract
> checklist built from §5 is maintained from Phase 0 onward.

### Phase 0 — Baseline under Node (no code changes)

- Run the documented suites: `node --test test/*.test.mjs` (unit), plus the
  Playwright E2E files where a browser is available.
- Write the §5 contract checklist as a tracking file in this docs project.
- **Gate:** suites pass on the user's machine; checklist complete.
- **Risk:** none (read-only).

### Phase 1 — Run under Deno with Node shims

- Run the unchanged source under Deno; run the unit suite via `deno test`
  (which supports `node:test`). Expected to need no unstable flags (§4.1).
- Adapt the test harness's `process.execPath` spawns so children get
  permission grants (§7.1) — this is part of the port, not a shim.
- Verify each §4.1 call site with one focused test (stdin fd 0, tty/fstat
  heuristic, signals, detach self-spawn, `networkInterfaces`).
- **Gate:** unit suite green under Deno; §4.1 verification tests green;
  checklist unchanged.
- **Risks:** fd-0 stdin semantics; stdout-mode inspection differences;
  signal delivery differences; each caught by its focused test before any
  rewrite.

### Phase 2 — Seam extraction (pure core)

- Move `patch/stamp/validate/events/listener/identity` logic into `core/`
  as verbatim code motion; inject `now`, state, and raw lines. No behavior
  change.
- Add unit tests for: merge/validate/stamp rules, seq math, listener
  freshness windows, `keyOf` encoding, question/term keying, `null`-delete
  semantics, axes-change rejection.
- **Gate:** Phase-1 gates still green + new core unit tests green.
- **Risk:** accidental behavior change during extraction — mitigated by
  move-first/refactor-second and the existing end-to-end suite.

### Phase 3 — Deno-native edges + `--project`

- Swap edges one at a time — `http` (`Deno.serve`), `fs` (`Deno.*` file
  APIs), `proc` (`Deno.Command`, `Deno.addSignalListener`) — each behind
  the §5 checklist. The Monitor stdout heuristic and the 413 socket-draining
  behavior get explicit before/after contract tests.
- Implement `--project` (§6.2) with its own focused tests (git worktree,
  non-git dir, relative path, missing dir).
- Decide the dual-runtime question here (§9).
- **Gate:** contract checklist fully verified under Deno; if dual support is
  chosen, the same checklist verified under Node; `deno lint`/`deno fmt`
  clean.
- **Risks:** `Deno.serve` request lifecycle differences (client disconnect
  mid-body vs the current drain-and-destroy 413 path); `Deno.Command`
  detached/process-group semantics on the `--detach` path; double edge
  maintenance if dual support is kept.

### Phase 4 — Packaging and delivery

- `deno.json` tasks with scoped permissions (§7.1).
- Evaluate `deno compile` per §7.2, including the detach self-spawn variant
  and embedded `page.html`; decide delivery form with the user.
- **Gate:** install-from-clean-machine walkthrough succeeds; checklist
  spot-checked on the delivered artifact.
- **Risks:** baked-permission breadth; self-spawn under compile; host `git`
  availability.

---

## 9. Unresolved decisions (do not treat as settled)

| # | Question | Options | Current recommendation |
|---|---|---|---|
| 1 | **Delivery form** | `deno install -g` from source; `deno compile` binary; both | Prefer install-from-source first (permission story), evaluate compile in Phase 4 |
| 2 | **Dual Node+Deno support** | keep both runtimes via the edge interface; Deno-only cutover | Decide at the Phase 3 gate; dual doubles edge cost but de-risks shim surprises |
| 3 | **`--project` shape** | `--project <dir>` flag only; flag + `GRILL_PROJECT` env | Flag first; env fallback only if a harness needs it (§6.2) |
| 4 | **User-visible naming** | keep literal `grill:` error prefix, `GRILL_HOME`, usage text; rename with the product | Keep all literal strings for the port (contract preservation); rename only as a separately approved product decision |
| 5 | **Windows coverage** | support / best-effort / out of scope | No Windows CI today; signals, `detached` process-group spawn, and `xdg-open`/`cmd start` branches need a smoke pass before claiming support |
| 6 | **Schema versioning** | add an explicit version field to `state.json`/events; leave unversioned | Current files carry no version; additive versioning is possible but is a behavior change — needs user confirmation |
| 7 | **Node-shim fidelity** | trust shims; verify per call site; avoid shims | Verify per call site in Phase 1 (§4.1 list) before any native rewrite |

---

## 10. Long-term suite context (neutral note)

Planorama is one suite with Brainstorm, Planning, and Guided Questions.
The user confirmed these high-level outcomes:

- Brainstorm collects and organizes ideas.
- Planning turns a selected idea into an actionable plan.
- Guided Questions sharpen an idea or plan and expose ambiguities.

The behavior-preserving Deno port comes first. The order of these workflows
after the port is intentionally undecided. Fine-grained acceptance criteria,
data handoffs, persistence, and UI flow remain open; do not infer them from
the labels. Keep the port's core runtime-agnostic so future suite behavior
does not need to be re-ported from runtime-coupled logic.

---

## 11. Official Deno references

- Node compatibility overview: https://docs.deno.com/runtime/fundamentals/node/
- `node:*` API support matrix: https://docs.deno.com/api/node/
- Permissions & security: https://docs.deno.com/runtime/fundamentals/security/
- `deno run` CLI (flags incl. `--allow-*`): https://docs.deno.com/runtime/reference/cli/run/
- `deno test`: https://docs.deno.com/runtime/reference/cli/test/
- `deno compile`: https://docs.deno.com/runtime/reference/cli/compile/
- Deno API (`Deno.serve`, `Deno.Command`, fs APIs, signals): https://docs.deno.com/api/deno/
