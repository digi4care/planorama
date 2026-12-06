
# Project profile — grill-with-ui (working tree @ 91bf976 + dirty)

## Stack

- Node.js ≥ 20 (README:36, also :61), pure ESM `.mjs`, **zero runtime dependencies** — no `package.json` at all.
- Single-file HTTP server (`server.mjs`, 810 lines) + single-file page (`page.html`, 882 lines) +
  a small shared markdown module (`markdown.mjs`).
- Tests: three `node:test` files; `server.test.mjs` has 50 top-level test declarations, including
  three `--monitor`-related cases (two listener-behavior tests :454-479; one flag-conflict test
  :481-486), `markdown.test.mjs` 8, and `page-markdown-parity.test.mjs` 4 — **62 declarations**.
  Four standalone E2E scripts (`page.e2e.mjs`, `manual-visual.e2e.mjs`, `subagent-toggle.e2e.mjs`,
  `listener.e2e.mjs`) are separate scripts, not additional `node:test` declarations. These are
  source counts only; no tests were executed. An earlier unanchored count of 63 matched the
  `.test()` method call at `server.test.mjs:1278`, not a `test(` declaration.
- CI: `.github/workflows/ci.yml` (3-OS × 3-Node matrix, syntax checks and the three `node:test`
  files), `e2e.yml` (3-OS matrix invoking the four standalone E2E scripts), and `static.yml`
  (syntax-checks `server.mjs`, `markdown.mjs`, `test/*.mjs`, and `design/record-demo.mjs`; greps
  `page.html` for selected external-resource patterns—HTTP `src`/`href`, Google Fonts, HTTP
  `fetch`/CSS URLs, and `@import`; `.github/workflows/static.yml:19-29`). Read, not executed.

## Layout

| Path | Role |
|---|---|
| `server.mjs` | CLI + HTTP server + session store + patch validator (810 lines) |
| `page.html` | the grill UI; carries an inline copy of the markdown renderer (page.html:317 comment: "Keep in sync with markdown.mjs") |
| `markdown.mjs` | markdown renderer (`md`, `esc`). **Never imported by `server.mjs`**; imported only by `test/markdown.test.mjs:5` and `test/page-markdown-parity.test.mjs:10`. Parity with the page's inline copy is enforced by `test/page-markdown-parity.test.mjs` |
| `SKILL.md` | agent operating contract (dirty in this tree) |
| `visual-brief.md` | drawing rules for the visual subagent |
| `README.md` | user-facing docs (synopsis at :169-185 omits `--intent` and `--monitor`; see D1) |
| `LICENSE` | license file |
| `docs/`, `design/` | design records and demo scripts |
| `test/` | unit + e2e tests (see 50-evidence-matrix) |
| `.github/workflows/` | `ci.yml`, `e2e.yml`, `static.yml` (read, not executed) |
| `.beads/` | untracked Beads data (read-only here) |
| `floorplan/` | present (`architecture.json`, `recent-work.json`, `serve.mjs`, `index.html`, caches) — **available, not used; overview-only if reused — never behavior evidence** |

## Path resolution

- `SELF = fileURLToPath(import.meta.url)`, `HERE = path.dirname(SELF)` (server.mjs:35-36).
  `page.html` is resolved as `path.join(HERE, "page.html")` (server.mjs:282) — **relative to the
  server.mjs script location, not the cwd**.
- `GRILL_HOME` defaults to `~/.grill-with-ui`, overridable via env (server.mjs:37).
- `ui.json` is **global** (one per GRILL_HOME, not per session). `readTheme()` (server.mjs:41-43)
  returns `"system"` when ui.json is missing, unreadable, or holds an unknown value
  (`THEMES = ["system","light","dark"]`, :39). The theme is baked into the served page via the
  `__GRILL_THEME__` replacement at `GET /` (:345-348) and persisted via `POST /theme`
  (page.html:846-860).

## Persistence roots

```
$GRILL_HOME (~/.grill-with-ui)
├── ui.json                      # global theme preference
└── sessions/<project-key>/<YYYYMMDD-HHMMSS>/
    ├── state.json               # session state; agent is expected to patch it under SKILL.md, but caller identity is not enforced
    ├── events.jsonl             # normally populated through page POST /send; logical workflow ownership, not a page-only write guarantee
    ├── server.json              # {url, port, pid, started, host, lanUrl?}
    ├── listener.json            # last wait-listener heartbeat {via:"wait", pid, at}
    ├── serve.log                # detached serve stdout/stderr
    └── visual.html              # the one visual artifact (when drawn)
```

- `project-key`: git common root with dashes (all worktrees share it), cwd outside git (server.mjs:73-81).
- Writes are atomic: `writeJson` writes tmp + rename (server.mjs:59-64).

## Seed audit

The dirty files in this tree are `SKILL.md`, `server.mjs`, `test/server.test.mjs` (+ untracked
`.beads/`). The uncommitted `server.test.mjs` delta adds the `--monitor`-related tests (:462-486:
the explicit `--monitor` listener test :462-479 and the `--monitor`⊕`--detach` combination test
:481-486); the committed piped-reader test is :454-461. All line references in this package are
against the **working tree as read on 2026-12-03**, not the base commit.

