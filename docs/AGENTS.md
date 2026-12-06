# Repository Guidelines

## Project Overview

Planorama is a skill for coding agents that moves a "grilling" design interview onto a
local browser page. This monorepo holds the installable skill payload (`skill/`:
`SKILL.md`, `server.mjs`, `visual-brief.md`, and the prebuilt adapter-node page server in
`build/`), the SvelteKit source of the page app (`website/`), the Planorama installer
(`bin/`, `scripts/`), tests (`test/`), design material (`design/`), and documentation
(`docs/`). The shipped implementation is Node/SvelteKit/adapter-node. The long-term
framework/runtime choice remains open and Deno remains a candidate; do not present the
historical Deno-port documents in `docs/` as current decisions (each carries a status
banner).

## Architecture & Data Flow

`skill/server.mjs` is a plain-Node CLI (`new`, `serve`, `sessions`, `pending`, `wait`,
`url`, `patch`) that also wraps the built page server (`skill/build/handler.js`, imported
in-process). The SvelteKit endpoints under `website/src/routes/` own the page-facing route
contracts; the wrapper owns binding, Host/Origin/token guards, and the 1 MiB body cap. The
page appends one JSONL line per Send to `events.jsonl`; the agent updates session state
only through `patch`, which merges, validates, and atomically rewrites `state.json`.
Session data lives under `GRILL_HOME` (default `~/.grill-with-ui`), outside the user's
project.

## Key Directories

- `skill/` — the installable payload; everything the harness needs at run time.
- `website/` — SvelteKit source of the page app; builds the output shipped in
  `skill/build/`.
- `bin/`, `scripts/` — the Planorama installer (interactive multi-harness install via the
  Vercel `skills` CLI).
- `docs/` — current documentation plus preserved historical records; check each document's
  status banner before citing it.
- `test/` — Node test suite and Playwright E2E scripts.

## Development Commands

```sh
cd website && pnpm install && pnpm build   # build the page app (pnpm 12.25.1 via corepack)
node skill/server.mjs new --topic T        # exercise the CLI
node --test test/*.test.mjs                # server/markdown tests (need skill/build present)
node ./bin/planorama.mjs install           # run the installer locally
```

The website toolchain range is Node `^22.18.0 || ^24.11.0 || >=26.0.0`; the installer
requires Node ≥ 22.20 (Vercel `skills` CLI floor). Browser E2E scripts under
`test/*.e2e.mjs` need Playwright/Chromium via `PLAYWRIGHT_PKG`.

## Code Conventions & Common Patterns

Keep `skill/server.mjs` plain Node ESM with built-in-only dependencies. Persist JSON
atomically (same-directory temp file plus rename), preserve the JSONL event contract, keep
CLI diagnostics on stderr and protocol output on stdout, and treat route security,
session-file ownership, and event sequencing as behavior contracts. The Markdown renderer
lives in `website/src/lib/markdown.js`; the parity test guards it.

For documentation edits, state whether a claim is verified behavior, a recommendation, or
an unresolved decision. Historical docs under `docs/` describe the pre-SvelteKit app; check
the status banner before citing them. Line-number citations are not stable identifiers —
re-verify against current source.

## Important Files

- `README.md` — product description, install, usage, server commands.
- `skill/SKILL.md` — the prompt the agent follows (interview behavior contract).
- `skill/server.mjs` — CLI and page-server wrapper.
- `docs/harness-event-stream.md` — the stdout event protocol (language-neutral).
- `website/src/routes/+page.svelte` — the page; `website/src/routes/*/+server.js` — the
  endpoints.

## Testing & QA

Run the Node test suite with `node --test test/*.test.mjs` from the repository root; the
server tests spawn a real `serve` and need `skill/build/handler.js` present. Browser E2E
scripts are under `test/*.e2e.mjs` and require Playwright/Chromium; the root README
documents individual invocations, for example:

```sh
PLAYWRIGHT_PKG=/path/to/node_modules/@playwright/test/index.mjs node test/page.e2e.mjs
```

No coverage threshold is configured. Preserve existing behavior with targeted tests,
especially for session persistence, patch validation, HTTP security, event ordering,
monitor/listener behavior, and browser staging.

<!-- bv-agent-instructions-v8 -->

---

## Beads Workflow Integration

This project uses a Beads tracker—either the Go `bd` CLI or the Rust `br` CLI—for issue tracking, plus [beads_viewer](https://github.com/Dicklesworthstone/beads_viewer) (`bv`) for graph-aware triage. Issues are stored in `.beads/`. `bv` auto-discovers supported JSONL exports, including `.beads/issues.jsonl` and legacy `.beads/beads.jsonl`.

**Choose the tracker CLI from this repository's instructions and configuration.** Use `bd` commands in a Go Beads workspace and `br` commands in a beads_rust workspace. Do not run both trackers against the same workspace or infer the tracker solely from the JSONL filename.

### Using bv as an AI sidecar

bv is a graph-aware triage engine for Beads projects. Instead of parsing .beads/issues.jsonl / .beads/beads.jsonl directly or hallucinating graph traversal, use robot flags for deterministic, dependency-aware outputs with precomputed metrics (PageRank, betweenness, critical path, cycles, HITS, eigenvector, k-core).

**Scope boundary:** bv handles *what to work on* (triage, priority, planning). The selected tracker CLI (`bd` or `br`) handles creating, claiming, modifying, and closing beads.

**CRITICAL: Use ONLY --robot-* flags. Bare bv launches an interactive TUI that blocks your session.**

#### The Workflow: Start With Triage

**`bv --robot-triage` is your single entry point.** Its `triage` object contains:
- `quick_ref`: at-a-glance counts + top 3 picks
- `recommendations`: ranked actionable items with scores, reasons, unblock info
- `quick_wins`: low-effort high-impact items
- `blockers_to_clear`: items that unblock the most downstream work
- `project_health`: status/type/priority distributions, graph metrics
- `commands`: copy-paste shell commands for next steps

```bash
bv --robot-triage        # THE MEGA-COMMAND: start here
bv --robot-next          # Minimal: just the single top pick + claim command

# TOON output (--format toon): a compact tabular encoding. Measured on this
# repository it is 7% smaller than JSON for --robot-graph but 9-15% LARGER for
# nested payloads (--robot-triage, --robot-plan, --robot-insights,
# --robot-label-health); use --stats to see both sizes before adopting it.
# TOON encoding shells out to the tru binary. With no encoder installed,
# --format toon prints a fallback warning, emits JSON with output_format "json",
# and --stats prints no sizes at all.
bv --robot-graph --format toon
bv --robot-triage --format toon --stats
```

By default, `triage.recommendations` and `triage.quick_ref.top_picks` surface ready, actionable leaf work (pass `--robot-include-inactive` to inspect blocked, deferred, parked, or umbrella epic items; assigned `in_progress` items remain marked `claimable=false`). A suggested action records its original local ID, working directory, and tracker route. Use that route rather than a namespaced display ID or an unrelated current directory. Inspect current tracker state before execution: analysis does not reserve work or guarantee that a later claim succeeds.

#### Other bv Commands

| Command | Returns |
|---------|---------|
| `--robot-plan` | Parallel execution tracks with unblocks lists |
| `--robot-priority` | Priority misalignment detection with confidence |
| `--robot-insights` | Full metrics: PageRank, betweenness, HITS, eigenvector, critical path, cycles, k-core |
| `--robot-alerts` | Stale issues, blocking cascades, priority mismatches |
| `--check-drift --robot-drift` | Baseline drift evaluation + live issue health alerts |
| `--robot-suggest` | Hygiene: duplicates, missing deps, label suggestions, cycle breaks |
| `--robot-diff --diff-since <ref>` | Changes since ref: new/closed/modified issues |
| `--bead-history <id>` | Single-bead lifecycle events and correlated git commits |
| `--robot-graph [--graph-format=json\|dot\|mermaid]` | Dependency graph export |

Robot analysis commands default to JSON; `--format toon` selects TOON, and `--robot-help` defaults to text. In JSON mode, `--graph-format=dot` or `mermaid` puts diagram text in the `graph` field (`bv --robot-graph --graph-format=dot | jq -r .graph`).

#### Scoping & Filtering

```bash
bv --robot-plan --label backend              # Scope to label's subgraph
bv --robot-insights --as-of HEAD~30          # Historical point-in-time
bv --recipe actionable --robot-plan          # Pre-filter: ready to work (no blockers)
bv --recipe high-impact --robot-triage       # Pre-filter: top PageRank scores
```

### Tracker Commands for Issue Management

Use exactly one command family, matching the tracker configured for the repository.

#### Rust beads_rust (`br`)

Use `br` 0.6.0 or newer when executing saved claim commands. It rechecks
deferred status and future `defer_until` values when the claim runs, so a
recommendation captured before a deferral cannot bypass it. This requirement
applies to executing tracker claims.

```bash
br ready --json                       # Show issues ready to work (no blockers)
br list --status=open --json          # All open issues
br show <id> --json                   # Full issue details with dependencies
br create --title="..." --type=task --priority=2 --json
br update <id> --claim --json         # Claim for the current actor and start work
br close <id> --reason="Completed" --json
br close <id1> <id2> --reason="Completed" --json
br sync --flush-only                  # Export DB to JSONL after Beads mutations
```

#### Go Beads (`bd`)

```bash
bd ready --json                       # Show issues ready to work
bd show <id> --json                   # Full issue details
bd create "..." -t task -p 2 --json
bd update <id> --claim --json         # Atomically claim work
bd close <id> --json
bd dep add <issue> <depends-on>
bd export -o .beads/issues.jsonl        # Refresh the compatibility export read by bv
```

### Workflow Pattern

1. **Triage**: Run `bv --robot-triage` to find the highest-impact actionable work
2. **Verify**: Check the selected tracker's `show`/`ready` output before claiming
3. **Claim**: Use `br update <id> --claim --json` or `bd update <id> --claim --json`
4. **Work**: Implement the task
5. **Complete**: Use the selected tracker's `close` command
6. **Refresh for bv**: Run `br sync --flush-only` or the `bd export` command above so the JSONL export is current

### Key Concepts

- **Dependencies**: Issues can block other issues. `br ready --json` and `bd ready --json` show unblocked work.
- **Priority**: P0=critical, P1=high, P2=medium, P3=low, P4=backlog (use numbers 0-4, not words)
- **Types**: task, bug, feature, epic, chore, docs, question
- **Blocking**: Use `br dep add <issue> <depends-on>` or `bd dep add <issue> <depends-on>` to add dependencies

### Git Policy

Tracker commands do not grant permission to commit or push application code. Follow this repository's own git and tracker instructions before staging, committing, syncing, or pushing. If the repository says "commit only when asked," that rule overrides any generic workflow advice.

<!-- end-bv-agent-instructions -->
