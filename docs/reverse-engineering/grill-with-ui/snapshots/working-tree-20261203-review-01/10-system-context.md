
# System context

## Actors

| Actor | Relationship |
|---|---|
| Human (grill-ee) | answers in the page; the page POSTs events |
| Agent (interviewer) | runs the CLI, patches state, listens for events per `SKILL.md` |
| Visual subagent | draws/redraws `visual.html` under `visual-brief.md` rules |
| e2e harness | spawns server + headless page (test only) |

## External systems

| System | Use | Evidence |
|---|---|---|
| GRILL_HOME filesystem | Global `ui.json` theme and session data; not the project output root | server.mjs:37,40,86-102 |
| Project filesystem | Finish doc at the configured project-relative `doc` path; exported visual next to it | SKILL.md:108,412,429-433 |
| Agent harness / stdout | Monitor delivery requires harness subscription; `stdoutIsRead()` is an fd-type heuristic, not a live-reader check | server.mjs:163-166,281; SKILL.md:118-121 |
| OS opener | `--open` / `--open-command` browser launch | server.mjs:213-242 |
| LAN | `--lan` / `--host` exposure with token gate | server.mjs:244-282,342-343 |
| git | project-key derivation | server.mjs:73-81 |
| GitHub Actions | CI (read, not executed) | .github/workflows/ |
| Mermaid CDN | optional diagram rendering inside visual.html (>~15 nodes) | visual-brief.md |

## C4 context

```mermaid
C4Context
  title grill-with-ui — system context (as-is)
  Person(human, "Human", "answers in the page")
  Person(agent, "Agent", "runs CLI, patches state, listens")
  System(gwu, "grill-with-ui", "server.mjs + page.html + session store")
  System_Ext(fs, "Filesystem", "$GRILL_HOME theme and sessions")
  System_Ext(projectfs, "Project filesystem", "Finish doc and visual exports")
  System_Ext(harness, "Agent harness", "stdout pipe / Monitor / wait")
  System_Ext(os, "OS opener", "--open / --open-command")
  Rel(human, gwu, "HTTP (page)")
  Rel(agent, gwu, "CLI: new/serve/patch/wait/url/sessions/pending")
  Rel(gwu, fs, "read/write session files")
  Rel(agent, projectfs, "writes Finish doc and visual exports per SKILL.md")
  Rel(gwu, harness, "stdout JSONL (ready/send); errors on stderr")
  Rel(gwu, os, "spawn opener")
```

## Trust boundaries

| Boundary | Mechanism | Evidence |
|---|---|---|
| Host header allowlist | `hostAllowed` lowercases and exact-matches Host against `selfHosts`; the server builds that list from loopback spellings, any minted LAN URL host, and a configured display host when it is not an any-interface bind and differs from literal `127.0.0.1`/`localhost` (the added display host may itself be loopback). A valid token admits any Host only on a non-loopback socket; loopback never gets that exception | server.mjs:321-333,407-413 |
| LAN exposure | token gate: every request on a non-loopback socket must carry a valid `?t=` when a token was minted; `tokenOk` uses a timing-safe compare | server.mjs:271-276,342-343 |
| Cross-origin POSTs (separate rule from Host) | absent Origin → allowed; self-origin → allowed; otherwise only a non-`"null"` Origin with a valid LAN token is allowed for `/send` and `/theme`; else 403 | server.mjs:329-333,367,377,407-413 |
| Body size | The 1 MB cap applies only to body-reading `POST /send` and `POST /theme` after applicable Host/LAN-token and route-specific Origin guards pass; earlier guard failures may return 403 before the body is read. After the guards pass, oversized bodies receive 413; an incomplete request socket is destroyed after 2 s (source-only, no located behavioral test) | server.mjs:292-312,335-343,367-380 |
| Visual iframe | served with `Content-Security-Policy: sandbox allow-scripts` | server.mjs:358-365 |

