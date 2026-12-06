import path from "node:path";
// src/lib/server/context.js
function grillContext() {
	const session = process.env.GRILL_SESSION;
	if (!session) throw new Error("GRILL_SESSION is not set: the endpoints only run under `server.mjs serve`");
	return {
		session,
		stateFile: path.join(session, "state.json"),
		eventsFile: path.join(session, "events.jsonl"),
		visualFile: path.join(session, "visual.html"),
		uiFile: process.env.GRILL_UI_FILE || "",
		lanToken: process.env.GRILL_LAN_TOKEN || "",
		selfListening: process.env.GRILL_SELF_LISTENING === "1"
	};
}
export { grillContext as t };

//# sourceMappingURL=context.js.map