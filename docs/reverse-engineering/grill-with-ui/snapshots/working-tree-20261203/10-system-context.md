# 10 — System context (C4 level 1)

Scope: what grill-with-ui is, who drives it, and what it touches. All claims
are labeled; full sourcing in [50-evidence-matrix.md](50-evidence-matrix.md).
Source paths are relative to `../grill-with-ui/`.

## Purpose

grill-with-ui is a single-process Node CLI (`server.mjs`) plus a single-file
browser SPA (`page.html`) that lets a human answer an agent's structured
questions in a browser instead of a terminal. An agent (or a human) drives it
through the CLI; the CLI serves state over HTTP, streams events over stdout,
and persists everything as files on disk. **Observed**
(`server.mjs:809` usage line; `SKILL.md`; `README.md`).

## Actors

| Actor | Interaction | Evidence |
|---|---|---|
| Human user (griller) | Opens the served URL in a browser, stages answers in the SPA (localStorage), submits; may pick a theme | **Observed** (`page.html`; `POST /send`, `POST /theme` at `server.mjs:366`, `server.mjs:376`) |
| Agent / harness | Runs CLI subcommands (`new`, `patch`, `wait`, …), reads the stdout JSONL event stream or polls `wait` | **Observed** (`server.mjs:809`; `cmdWait` `server.mjs:473`) |
| LLM agent under test (in E2E) | Exercises the real UI flows | **Observed** (E2E scripts in `test/`: `page.e2e.mjs`, `listener.e2e.mjs`, `manual-visual.e2e.mjs`, `subagent-toggle.e2e.mjs`) |

## External systems

| System | Relationship | Evidence |
|---|---|---|
| Filesystem (`GRILL_HOME` + per-project session dirs) | All durable state: session state JSON, `events` NDJSON log; patches written atomically | **Observed** (`cmdNew` `server.mjs:86`; `applyPatch` `server.mjs:631`; `cmdPatch` `server.mjs:771`; `GET /events` `server.mjs:357`) |
| Harness stdout pipe | Ready/send events are emitted as JSONL on stdout; `wait` is the polling alternative; `--monitor` declares a live stdout subscriber | **Observed** (`server.mjs:280` comment; `stdoutIsRead` `server.mjs:163`; `cmdWait` `server.mjs:473`) |
| Node.js runtime | Sole runtime; no dependencies beyond the runtime (single-file server) | **Observed** (`server.mjs`; `package`-free repo layout) |
| GitHub Actions | CI matrices (`.github/workflows/ci.yml`, `e2e.yml`, `static.yml`) define the intended test surface | **Observed** (workflow files exist); actual run outcomes **Unknown** |
| LAN clients | When bound non-loopback, requests require a LAN token (`?t=`) | **Observed** (`server.mjs:435` token-preserving probe; host/origin checks per [40](40-workflows-state-failures.md)) |

## C4 level 1 — system context

```mermaid
flowchart LR
    user["Human user<br/>(griller)"]
    agent["Agent / harness<br/>(LLM or human operator)"]

    subgraph sys["grill-with-ui (Node, single process)"]
        cli["CLI server.mjs<br/>new · serve · sessions · pending · wait · url · patch"]
        spa["page.html<br/>single-file browser SPA"]
    end

    fs[("Filesystem<br/>GRILL_HOME + session dirs<br/>state JSON · events NDJSON")]
    pipe[/"Harness stdout pipe<br/>JSONL ready/send events"/]
    ci["GitHub Actions CI<br/>(outcome unknown)"]
    lan["LAN clients<br/>(token-guarded)"]

    agent -->|CLI subcommands| cli
    cli -->|HTTP :loopback/LAN| spa
    user -->|browser| spa
    cli -->|atomic read/write| fs
    spa -->|"GET /state /events /visual · POST /send /theme"| cli
    cli -->|JSONL| pipe
    agent -->|reads| pipe
    lan -->|"HTTP + ?t= token"| cli
    ci -.->|tests the repo| cli
```

## Trust and exposure boundary

- Default bind is loopback; non-loopback binding enables LAN token checks.
  **Observed** (per source; see [40](40-workflows-state-failures.md)).
- Request bodies are capped at 1 MiB. **Observed** (`server.mjs:292`
  `MAX_BODY = 1024 * 1024`; 413 at `server.mjs:311`).
- `/visual` is served under a Content-Security-Policy. **Observed**
  (`server.mjs:358` handler; CSP header set there per source).
- The `--monitor` listener declaration assumes the harness truly subscribes to
  this process's stdout; the implicit `stdoutIsRead()` pipe heuristic is
  OS/runtime descriptor inspection and is **unproven as a portable contract**.
  **Observed + Unknown** (`server.mjs:163`, `server.mjs:280`; see
  [60](60-open-questions-decisions.md)).
