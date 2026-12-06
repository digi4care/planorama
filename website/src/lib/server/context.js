// Per-serve session context for the SvelteKit server endpoints. The CLI
// (server.mjs serve) sets these environment variables before it imports
// build/handler.js; the bundled endpoints run in the same process and read
// them here. One serve process serves exactly one session.
import path from "node:path";

export function grillContext() {
  const session = process.env.GRILL_SESSION;
  if (!session) {
    throw new Error("GRILL_SESSION is not set: the endpoints only run under `server.mjs serve`");
  }
  return {
    session,
    stateFile: path.join(session, "state.json"),
    eventsFile: path.join(session, "events.jsonl"),
    visualFile: path.join(session, "visual.html"),
    uiFile: process.env.GRILL_UI_FILE || "",
    lanToken: process.env.GRILL_LAN_TOKEN || "",
    selfListening: process.env.GRILL_SELF_LISTENING === "1",
  };
}
