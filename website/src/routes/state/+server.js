// GET /state — reread state.json on every request. `patch` swaps state.json in atomically,
// but a hand-written file can be caught mid-write: then serve the last parse that worked.
// 404 only when no parse has ever succeeded in this process.
import fs from "node:fs";
import { json } from "@sveltejs/kit";
import { grillContext } from "#lib/server/context.js";

let lastGoodState = null;

export function GET() {
  const { stateFile } = grillContext();
  try {
    const raw = fs.readFileSync(stateFile, "utf8");
    JSON.parse(raw);
    lastGoodState = raw;
  } catch {
    /* keep lastGoodState */
  }
  if (lastGoodState === null) return json({ error: "no state" }, { status: 404 });
  return new Response(lastGoodState, { headers: { "content-type": "application/json" } });
}
