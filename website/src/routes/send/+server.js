// POST /send — append one event line to events.jsonl BEFORE printing the same line to
// stdout (the agent's Monitor reads stdout), then respond {ok:true,seq}. The server checks
// JSON parsing and requires a non-empty actions array; it does not validate action vocabulary.
// The wrapper in server.mjs has already enforced the 1 MiB cap on the socket, so
// request.json() reads buffered bytes.
import fs from "node:fs";
import { json } from "@sveltejs/kit";
import { grillContext } from "#lib/server/context.js";

function readEvents(file) {
  if (!fs.existsSync(file)) return [];
  const out = [];
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    if (!line.trim()) continue;
    try {
      out.push({ line, ev: JSON.parse(line) });
    } catch {
      /* partial or corrupt line: skip */
    }
  }
  return out;
}
const lastSeq = (file) =>
  readEvents(file).reduce((m, { ev }) => Math.max(m, Number(ev.seq) || 0), 0);

// Sequence starts from the maximum numeric seq found at server startup (section 4.4): the
// wrapper captured it in GRILL_SEQ_BASE before this module could load lazily on the first
// send. The lastSeq fallback covers a serve started without the wrapper. The session context
// is read on the first request, not at import time: SvelteKit imports this module during
// route analysis at build time, when no GRILL_SESSION is set.
let seq = null;

export async function POST({ request }) {
  const { session, eventsFile } = grillContext();
  if (seq === null) seq = Number(process.env.GRILL_SEQ_BASE ?? lastSeq(eventsFile)) || 0;
  let parsed;
  try {
    parsed = await request.json();
  } catch {
    return json({ error: "body must be JSON" }, { status: 400 });
  }
  if (!parsed || !Array.isArray(parsed.actions) || parsed.actions.length === 0) {
    return json({ error: "actions must be a non-empty array" }, { status: 400 });
  }
  const line = JSON.stringify({
    type: "send",
    seq: ++seq,
    at: new Date().toISOString(),
    session,
    actions: parsed.actions,
  });
  fs.appendFileSync(eventsFile, line + "\n");
  process.stdout.write(line + "\n"); // this is what wakes the agent
  return json({ ok: true, seq });
}
