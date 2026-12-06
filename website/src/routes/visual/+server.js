// GET /visual — the session's visual.html, written only by the agent and shown by the page
// in a sandboxed iframe. The iframe's sandbox attribute only applies inside the page; the
// CSP header sandboxes the visual wherever it is opened (a new tab, a bookmark), so its
// scripts never get this server's origin and with it /state, /events or a same-origin /send.
import fs from "node:fs";
import { json } from "@sveltejs/kit";
import { grillContext } from "#lib/server/context.js";

export function GET() {
  const { visualFile } = grillContext();
  if (!fs.existsSync(visualFile)) return json({ error: "no visual" }, { status: 404 });
  return new Response(fs.readFileSync(visualFile), {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "content-security-policy": "sandbox allow-scripts",
    },
  });
}
