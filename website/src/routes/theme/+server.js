// POST /theme — persist the global theme to ui.json (temp file + rename, so a reader never
// sees half a file). Malformed JSON is an invalid theme here, not a "body must be JSON"
// error. The wrapper in server.mjs has already enforced the 1 MiB cap.
import fs from "node:fs";
import { json } from "@sveltejs/kit";
import { grillContext } from "#lib/server/context.js";

const THEMES = ["system", "light", "dark"];

// Atomic: a temp file in the same folder, then rename, so a reader never sees half a file.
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

export async function POST({ request }) {
  const { uiFile } = grillContext();
  let t;
  try {
    t = (await request.json()).theme;
  } catch {
    /* malformed JSON: t stays undefined */
  }
  if (!THEMES.includes(t))
    return json({ error: "theme must be system, light or dark" }, { status: 400 });
  writeJson(uiFile, { theme: t });
  return json({ ok: true });
}
