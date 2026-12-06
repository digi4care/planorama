import fs from "node:fs";
import { r as json } from "../../../chunks/exports.js";
import { t as grillContext } from "../../../chunks/context.js";
// src/routes/state/+server.js
var lastGoodState = null;
function GET() {
	const { stateFile } = grillContext();
	try {
		const raw = fs.readFileSync(stateFile, "utf8");
		JSON.parse(raw);
		lastGoodState = raw;
	} catch {}
	if (lastGoodState === null) return json({ error: "no state" }, { status: 404 });
	return new Response(lastGoodState, { headers: { "content-type": "application/json" } });
}
export { GET };

//# sourceMappingURL=_server.js.map