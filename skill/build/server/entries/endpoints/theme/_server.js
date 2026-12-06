import fs from "node:fs";
import { r as json } from "../../../chunks/exports.js";
import { t as grillContext } from "../../../chunks/context.js";
// src/routes/theme/+server.js
var THEMES = [
	"system",
	"light",
	"dark"
];
function writeJson(file, obj) {
	const text = JSON.stringify(obj, null, 2) + "\n";
	const tmp = `${file}.${process.pid}.tmp`;
	try {
		fs.writeFileSync(tmp, text);
		fs.renameSync(tmp, file);
	} catch (e) {
		fs.rmSync(tmp, { force: true });
		throw e;
	}
	return Buffer.byteLength(text);
}
async function POST({ request }) {
	const { uiFile } = grillContext();
	let t;
	try {
		t = (await request.json()).theme;
	} catch {}
	if (!THEMES.includes(t)) return json({ error: "theme must be system, light or dark" }, { status: 400 });
	writeJson(uiFile, { theme: t });
	return json({ ok: true });
}
export { POST };

//# sourceMappingURL=_server.js.map