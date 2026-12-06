import fs from "node:fs";
import { t as grillContext } from "../chunks/context.js";
// src/hooks.server.js
var ROUTES = /* @__PURE__ */ new Map([
	["/", ["GET"]],
	["/state", ["GET"]],
	["/listener", ["GET"]],
	["/events", ["GET"]],
	["/visual", ["GET"]],
	["/send", ["POST"]],
	["/theme", ["POST"]]
]);
var THEMES = [
	"system",
	"light",
	"dark"
];
var readTheme = () => {
	try {
		const t = JSON.parse(fs.readFileSync(grillContext().uiFile, "utf8")).theme;
		return THEMES.includes(t) ? t : "system";
	} catch {
		return "system";
	}
};
var json = (status, obj) => new Response(JSON.stringify(obj), {
	status,
	headers: {
		"content-type": "application/json",
		"cache-control": "no-store"
	}
});
async function handle({ event, resolve }) {
	const { pathname } = event.url;
	const methods = ROUTES.get(pathname);
	if (!methods || !methods.includes(event.request.method)) return json(404, { error: "not found" });
	const theme = readTheme();
	const response = await resolve(event, { transformPageChunk: ({ html }) => html.replaceAll("%grill.theme%", theme) });
	response.headers.set("cache-control", "no-store");
	if (pathname === "/") response.headers.set("content-type", "text/html; charset=utf-8");
	return response;
}
export { handle };

//# sourceMappingURL=hooks.server.js.map