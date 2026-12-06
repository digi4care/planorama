import fs from "node:fs";
import { r as json } from "../../../chunks/exports.js";
import { t as grillContext } from "../../../chunks/context.js";
// src/routes/visual/+server.js
function GET() {
	const { visualFile } = grillContext();
	if (!fs.existsSync(visualFile)) return json({ error: "no visual" }, { status: 404 });
	return new Response(fs.readFileSync(visualFile), { headers: {
		"content-type": "text/html; charset=utf-8",
		"content-security-policy": "sandbox allow-scripts"
	} });
}
export { GET };

//# sourceMappingURL=_server.js.map