import fs from "node:fs";
import { r as json } from "../../../chunks/exports.js";
import { t as grillContext } from "../../../chunks/context.js";
// src/routes/send/+server.js
function readEvents(file) {
	if (!fs.existsSync(file)) return [];
	const out = [];
	for (const line of fs.readFileSync(file, "utf8").split("\n")) {
		if (!line.trim()) continue;
		try {
			out.push({
				line,
				ev: JSON.parse(line)
			});
		} catch {}
	}
	return out;
}
var lastSeq = (file) => readEvents(file).reduce((m, { ev }) => Math.max(m, Number(ev.seq) || 0), 0);
var seq = null;
async function POST({ request }) {
	const { session, eventsFile } = grillContext();
	if (seq === null) seq = Number(process.env.GRILL_SEQ_BASE ?? lastSeq(eventsFile)) || 0;
	let parsed;
	try {
		parsed = await request.json();
	} catch {
		return json({ error: "body must be JSON" }, { status: 400 });
	}
	if (!parsed || !Array.isArray(parsed.actions) || parsed.actions.length === 0) return json({ error: "actions must be a non-empty array" }, { status: 400 });
	const line = JSON.stringify({
		type: "send",
		seq: ++seq,
		at: (/* @__PURE__ */ new Date()).toISOString(),
		session,
		actions: parsed.actions
	});
	fs.appendFileSync(eventsFile, line + "\n");
	process.stdout.write(line + "\n");
	return json({
		ok: true,
		seq
	});
}
export { POST };

//# sourceMappingURL=_server.js.map