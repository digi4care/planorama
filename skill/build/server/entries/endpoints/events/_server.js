import fs from "node:fs";
import { t as grillContext } from "../../../chunks/context.js";
// src/routes/events/+server.js
function GET() {
	const { eventsFile } = grillContext();
	return new Response(fs.existsSync(eventsFile) ? fs.readFileSync(eventsFile) : "", { headers: { "content-type": "application/x-ndjson" } });
}
export { GET };

//# sourceMappingURL=_server.js.map