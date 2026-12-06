#!/usr/bin/env node
// prepack gate: fail `npm pack`/`npm publish` when the runtime payload that
// ships in the tarball is incomplete. Repo-only script (not published).

import { checkPayload, PAYLOAD_DIR, payloadSkillName } from '../bin/lib/installer.mjs';

const { errors } = checkPayload();
if (errors.length > 0) {
  for (const error of errors) console.error(`error: ${error}`);
  process.exit(1);
}
console.log(`payload ok: ${PAYLOAD_DIR} (skill name: ${payloadSkillName()})`);
