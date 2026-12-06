# Fresh-session handoff

> **Status: historical record (pre-monorepo).** This handoff was written for the Deno-port
> workspace and is preserved unchanged as a record of that phase. Its claims about the
> sibling `../grill-with-ui/` checkout, the absence of a package manifest, and Deno as the
> selected runtime are stale. The shipped implementation is Node/SvelteKit/adapter-node in
> this repository; the long-term framework/runtime choice remains open and Deno remains a
> candidate. Start from the [root README](../README.md) instead.

## Read first

- [`../README.md`](../README.md) — overall goal and unresolved product questions.
- [`current-behavior.md`](current-behavior.md) — verified behavior of the existing implementation.
- [`software-archaeology-and-porting-method.md`](software-archaeology-and-porting-method.md) — the evidence-guided RUP+V-model method governing reconstruction of the current app as an evidence baseline, the user gates that classify what the rebuild keeps/changes/replaces/drops, and the framework-native rebuild; "port" does not mean 1:1, and no runtime, framework, or packaging is selected yet (existing Deno/Go records conflict and await the user's decision).
- [`architecture-and-migration.md`](architecture-and-migration.md) — recommended port structure and verification gates. Re-check it against source before relying on details.
- [`product-roadmap.md`](product-roadmap.md) — future direction and unresolved workflow decisions.
- Original source repository: [`../../grill-with-ui/`](../../grill-with-ui/). This path is retained only for source traceability; it is not the proposed product name.

## Current state

- The user chose Deno as the runtime direction for the first port and wants a fast, behavior-preserving migration before building new workflows.
- The user wants Planorama to be one suite with brainstorming, planning, and guided questions: Brainstorm collects and organizes ideas; Planning turns a selected idea into an actionable plan; Guided Questions sharpen an idea or plan and expose ambiguities. Detailed acceptance criteria and workflow handoffs remain open.
- The user selected **Planorama** as the product/project name. The sibling folder will use the lower-case path `../planorama`.
- No port implementation exists in this folder. The original source has not been changed as part of this documentation task.
- An earlier scoped source change added explicit `serve --monitor` behavior for the persistent-Monitor skill path and rejects `--monitor --detach`. Verification already run: `node --test --test-name-pattern='listener:|serve: --monitor' test/server.test.mjs` — 4 passed.
- Historical tracker `grill-with-ui-6h8` remains open from the earlier Tern investigation; it was not updated for this direction and is not approval for this port.
- Current source is the dependency-free Node app with `server.mjs`, `page.html`, `SKILL.md`, and tests; do not assume there is a `package.json`.

## First actions in a new session

1. Read `product-roadmap.md`; translate its confirmed high-level goals into testable acceptance criteria without inventing persistence or workflow handoffs.
2. Re-read the current source in `../../grill-with-ui/` before implementation; verify the cited paths and current behavior rather than assuming this snapshot remains unchanged.
3. Confirm whether this sibling workspace is the target for port source code, and settle whether temporary session files remain in `GRILL_HOME` or move to a project-local hidden folder. These choices affect `--project` and Deno permissions.
4. Keep the first implementation slice behavior-preserving. Do not build brainstorming or planning features in the port slice.

## Guardrails

- Keep the existing CLI, session files, JSON/JSONL event contract, HTTP routes/security, UI staging, interactive visual behavior, and both agent wake-up paths intact unless the user approves a change.
- Persistent Monitor path: foreground `serve --monitor`; send events remain JSONL lines on stdout. No-Monitor path: `serve --detach` plus foreground `wait` with heartbeat.
- Treat Deno API compatibility, detach behavior, `--project` semantics, and compiled permission scope as testable decisions, not assumed equivalence.
- No bead update or product-feature implementation was requested in this handoff task.
