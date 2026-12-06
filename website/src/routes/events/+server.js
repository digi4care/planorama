// GET /events — the raw events.jsonl bytes (any content), or an empty body when the file
// is missing.
import fs from "node:fs";
import { grillContext } from "#lib/server/context.js";

export function GET() {
  const { eventsFile } = grillContext();
  return new Response(fs.existsSync(eventsFile) ? fs.readFileSync(eventsFile) : "", {
    headers: { "content-type": "application/x-ndjson" },
  });
}
