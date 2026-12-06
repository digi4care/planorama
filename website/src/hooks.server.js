// Request pipeline for the SvelteKit app. The CLI-owned wrapper in server.mjs has already
// enforced the Host allowlist, the LAN token, the Origin check and the 1 MiB body cap on the
// two body-reading POST routes before a request reaches this hook; here live the remaining
// cross-cutting rules:
//   1. the route table — anything but the seven contract routes is the exact 404 JSON the
//      pre-SvelteKit server returned (static build assets never reach this hook: adapter-node
//      serves them first);
//   2. theme injection into the HTML shell;
//   3. the exact page content-type (text/html; charset=utf-8) for GET /;
//   4. cache-control: no-store on every response.
import fs from "node:fs";
import { grillContext } from "#lib/server/context.js";

// Exact path + method pairs of the product contract. A Map, so a pathname like "/__proto__"
// cannot walk the prototype chain.
const ROUTES = new Map([
  ["/", ["GET"]],
  ["/state", ["GET"]],
  ["/listener", ["GET"]],
  ["/events", ["GET"]],
  ["/visual", ["GET"]],
  ["/send", ["POST"]],
  ["/theme", ["POST"]],
]);

const THEMES = ["system", "light", "dark"];

// ui.json is global, not per session: the theme must survive a new grill on a new port.
const readTheme = () => {
  try {
    const t = JSON.parse(fs.readFileSync(grillContext().uiFile, "utf8")).theme;
    return THEMES.includes(t) ? t : "system";
  } catch {
    return "system";
  }
};

const json = (status, obj) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

export async function handle({ event, resolve }) {
  const { pathname } = event.url;
  const methods = ROUTES.get(pathname);
  if (!methods || !methods.includes(event.request.method)) return json(404, { error: "not found" });

  const theme = readTheme();
  const response = await resolve(event, {
    transformPageChunk: ({ html }) => html.replaceAll("%grill.theme%", theme),
  });
  response.headers.set("cache-control", "no-store");
  // The contract names the exact type for the page; SvelteKit's default omits the charset.
  if (pathname === "/") response.headers.set("content-type", "text/html; charset=utf-8");
  return response;
}
