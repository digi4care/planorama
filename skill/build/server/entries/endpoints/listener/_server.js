import fs from "node:fs";
import path from "node:path";
import { r as json } from "../../../chunks/exports.js";
import { t as grillContext } from "../../../chunks/context.js";
// src/routes/listener/+server.js
var LISTENER_FRESH_MS = 3e4;
function listenerOf(session, selfListening) {
	if (selfListening) return {
		listening: true,
		via: "serve",
		at: (/* @__PURE__ */ new Date()).toISOString(),
		session
	};
	const signs = [];
	try {
		const t = Date.parse(JSON.parse(fs.readFileSync(path.join(session, "listener.json"), "utf8")).at);
		if (Number.isFinite(t)) signs.push({
			via: "wait",
			t
		});
	} catch {}
	try {
		signs.push({
			via: "patch",
			t: fs.statSync(path.join(session, "state.json")).mtimeMs
		});
	} catch {}
	const last = signs.sort((a, b) => b.t - a.t)[0];
	if (!last) return {
		listening: false,
		via: null,
		at: null,
		session
	};
	return {
		listening: Date.now() - last.t <= LISTENER_FRESH_MS,
		via: last.via,
		at: new Date(last.t).toISOString(),
		session
	};
}
function GET() {
	const { session, selfListening } = grillContext();
	return json(listenerOf(session, selfListening));
}
export { GET };

//# sourceMappingURL=_server.js.map