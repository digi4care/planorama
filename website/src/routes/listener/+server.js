// GET /listener — is an agent listening for sends? The page warns when no agent is
// listening, because sends then only queue. A sign of life is a heartbeat from a running
// `wait` (listener.json) or a patch (state.json's mtime: only the agent writes it). It counts
// for LISTENER_FRESH_MS: the wait loop re-runs `wait` every few seconds, so this spans the
// gap between one wait and the next, yet a listener that is gone shows within half a minute.
// A `serve` whose output a Monitor reads is itself the listener (the fd heuristic in
// server.mjs's stdoutIsRead, passed here as GRILL_SELF_LISTENING).
import fs from "node:fs";
import path from "node:path";
import { json } from "@sveltejs/kit";
import { grillContext } from "#lib/server/context.js";

const LISTENER_FRESH_MS = 30_000;

function listenerOf(session, selfListening) {
  if (selfListening)
    return { listening: true, via: "serve", at: new Date().toISOString(), session };
  const signs = [];
  try {
    const t = Date.parse(
      JSON.parse(fs.readFileSync(path.join(session, "listener.json"), "utf8")).at,
    );
    if (Number.isFinite(t)) signs.push({ via: "wait", t });
  } catch {
    /* no wait has run */
  }
  try {
    signs.push({ via: "patch", t: fs.statSync(path.join(session, "state.json")).mtimeMs });
  } catch {
    /* no state */
  }
  const last = signs.sort((a, b) => b.t - a.t)[0];
  if (!last) return { listening: false, via: null, at: null, session };
  return {
    listening: Date.now() - last.t <= LISTENER_FRESH_MS,
    via: last.via,
    at: new Date(last.t).toISOString(),
    session,
  };
}

export function GET() {
  const { session, selfListening } = grillContext();
  return json(listenerOf(session, selfListening));
}
