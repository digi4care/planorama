
# Open questions, decision points, reserved decisions

## Unknowns (recorded, not filled in)

- **U1** Monitor-mode harness behavior (subscription mechanics, line delivery) — external to repo; documented only from SKILL.md.
- **U2** `stdoutIsRead()` (:163-166) portability across harnesses/platforms; the heuristic does not prove a live reader.
- **U3** CI outcomes on this working tree (E41) — not executed.
- **U4** GitHub Pages deployment state (E42) — not examined.
- **U5** Mermaid CDN behavior inside sandboxed iframe (network dependent).
- **U6** Wait-mode harness behavior only — whether the harness keeps the turn active on the foreground `wait` loop and polls yielded processes in ≤60 s steps as documented in `SKILL.md`. The server-side wait exit codes and `listener.json` heartbeat are source-observed (:473-497); harness-side turn/poll behavior remains unknown. Monitor subscription/delivery is U1.
- **U7** Parity beyond the 24-case markdown table (untested inputs).
- **U8** **Concurrency** of concurrent CLI/serve processes against one session (racing patches, serve during patch, or multiple foreground servers starting from the same `lastSeq` baseline and allocating duplicate `seq` values) — unexamined; atomic `writeJson` (:59-64) and process-local sequence increment (:283,:371) are source-observed; no cross-process coordination or concurrency test was located.
- **U9** `GET /events` consumer — no page caller (grep-verified); external caller unknown.

## Source notes and decision points (user-owned choices remain undecided)

- **D1** README synopsis (:169-185) omits `--intent` and `--monitor` — doc drift to reconcile or confirm intentional.
- **D2** `questions` required unconditionally (:699) — confirm intended for all future state shapes.
- **D3** Status transitions unrestricted by validator while UI gates defer (page.html:734) — confirm intended asymmetry.
- **D4** `/events` endpoint with no observed consumer — keep, document, or drop (feeds RD-2).
- **D5 — source-tree state**: `SKILL.md`, `server.mjs`, and `test/server.test.mjs` are dirty and `.beads/` is untracked. The handoff records that condition and cites the current working tree but does not embed or copy dirty diffs. Committing or amending those changes is outside this documentation snapshot.

## Reserved decisions (user authority; none approved)

- **RD-1** Target/platform, framework, and packaging decisions for any rebuild (interacts D2/D3).
  The runtime is **not** part of this decision: user direction fixes the current Node.js (≥ 20)
  runtime, and no runtime port happens without separate authorization.
- **RD-2** Per-feature disposition (keep/change/replace/drop) for the initial rebuild — unapproved.
- **RD-3** Expansion **beyond** the initial rebuild feature cap — user direction fixes the initial
  cap at the current grill-with-ui capability set (no net-new features for the initial rebuild); any
  expansion is a reserved later decision.
- **RD-4** Session storage location.
- **RD-5** Sign-off on this snapshot — **pending**.

