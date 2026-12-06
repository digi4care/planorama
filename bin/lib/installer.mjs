// Core installer logic for the Planorama CLI.
//
// Harness path mapping, copying, and removal are delegated to the official
// Vercel `skills` package (programmatic API). This module never hard-codes an
// agent skills directory: every target path comes from `getSupportedAgents()`
// or `listSkills()`. Installs use `mode: 'copy'` and `lockfile: false`, so no
// symlink ever points into an ephemeral npx cache and no lock file records a
// source path that will vanish. Update state lives in Planorama's own
// manifest (~/.planorama/installs.json); `update` reinstalls from the payload
// bundled in the currently running package.

import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const SKILL_NAME = 'planorama';
const MIN_NODE = '22.20.0';
export const GRILL_HOME_NOTE =
  'Session data (GRILL_HOME, default ~/.grill-with-ui) is never touched.';

const PKG_ROOT = path.resolve(fileURLToPath(new URL('.', import.meta.url)), '..', '..');
export const PAYLOAD_DIR = path.join(PKG_ROOT, 'skill');
export const PKG = JSON.parse(fs.readFileSync(path.join(PKG_ROOT, 'package.json'), 'utf8'));

const STATE_DIR = path.join(os.homedir(), '.planorama');
const MANIFEST_PATH = path.join(STATE_DIR, 'installs.json');
const BACKUP_ROOT = path.join(STATE_DIR, 'backups');
const BACKUP_KEEP = 5;

// ---------------------------------------------------------------------------
// Environment and payload checks
// ---------------------------------------------------------------------------

export function checkNodeVersion(version = process.version) {
  const [maj, min] = version.replace(/^v/, '').split('.').map(Number);
  const [reqMaj, reqMin] = MIN_NODE.split('.').map(Number);
  if (maj > reqMaj || (maj === reqMaj && min >= reqMin)) return null;
  return (
    `Planorama requires Node.js >= ${MIN_NODE} (the Vercel skills installer ` +
    `requires it); you are running ${version}. Please upgrade Node.js.`
  );
}

// Required payload files; visual-brief.md is referenced by SKILL.md
// ($SKILL/visual-brief.md), so a missing asset breaks the installed skill and
// must fail install/prepack.
const PAYLOAD_REQUIRED = ['SKILL.md', 'visual-brief.md', 'server.mjs', path.join('build', 'handler.js')];

export function checkPayload(dir = PAYLOAD_DIR) {
  const errors = [];
  for (const rel of PAYLOAD_REQUIRED) {
    if (!fs.existsSync(path.join(dir, rel))) {
      errors.push(`payload is missing required file: ${path.join(dir, rel)}`);
    }
  }
  return { errors };
}

// The skill name declared by the payload's SKILL.md frontmatter. The Vercel
// installer renames it to SKILL_NAME on install so a Planorama install never
// collides with a pre-existing "grill-with-ui" skill folder.
export function payloadSkillName(dir = PAYLOAD_DIR) {
  const text = fs.readFileSync(path.join(dir, 'SKILL.md'), 'utf8');
  const frontmatter = text.match(/^---\n([\s\S]*?)\n---/);
  const name = frontmatter?.[1].match(/^name:\s*(\S+)\s*$/m)?.[1];
  if (!name) throw new Error(`could not read a "name" from ${path.join(dir, 'SKILL.md')}`);
  return name;
}

async function skillsApi() {
  return import('skills');
}

// ---------------------------------------------------------------------------
// Manifest (~/.planorama/installs.json)
// ---------------------------------------------------------------------------

function entryKey(scope, cwd) {
  return `${scope}:${scope === 'project' ? path.resolve(cwd) : ''}`;
}

export async function loadManifest() {
  try {
    const data = JSON.parse(await fsp.readFile(MANIFEST_PATH, 'utf8'));
    if (Array.isArray(data.installs)) return data;
  } catch {
    // missing or unreadable manifest -> treated as empty
  }
  return { version: 1, installs: [] };
}

async function saveManifest(manifest) {
  await fsp.mkdir(STATE_DIR, { recursive: true });
  const tmp = `${MANIFEST_PATH}.${process.pid}.tmp`;
  await fsp.writeFile(tmp, JSON.stringify(manifest, null, 2) + '\n');
  await fsp.rename(tmp, MANIFEST_PATH);
}

async function recordInstall({ scope, cwd, agents, paths }) {
  const manifest = await loadManifest();
  const key = entryKey(scope, cwd);
  manifest.installs = manifest.installs.filter((e) => entryKey(e.scope, e.cwd) !== key);
  manifest.installs.push({
    scope,
    cwd: scope === 'project' ? path.resolve(cwd) : null,
    agents: [...agents].sort(),
    packageVersion: PKG.version,
    installedAt: new Date().toISOString(),
    paths: [...paths].sort(),
  });
  await saveManifest(manifest);
}

async function dropInstall({ scope, cwd }) {
  const manifest = await loadManifest();
  const key = entryKey(scope, cwd);
  const kept = manifest.installs.filter((e) => entryKey(e.scope, e.cwd) !== key);
  const removed = kept.length !== manifest.installs.length;
  manifest.installs = kept;
  await saveManifest(manifest);
  return removed;
}

// ---------------------------------------------------------------------------
// On-disk state (delegated to the skills API; no bespoke path mapping)
// ---------------------------------------------------------------------------

// Every on-disk "planorama" install the official installer can see, in the
// requested scope. Each entry: { scope, path, agents, targets: [{agent, path}] }.
export async function findInstalled({ scope, cwd }) {
  const { listSkills } = await skillsApi();
  const { skills } = await listSkills({ cwd });
  return skills.filter((s) => {
    if (s.name !== SKILL_NAME || s.scope !== scope) return false;
    if (scope === 'project') {
      const rel = path.relative(path.resolve(cwd), s.path);
      if (rel.startsWith('..') || path.isAbsolute(rel)) return false;
    }
    return true;
  });
}

// Unique absolute paths that make up an install (canonical folder plus every
// per-agent copy), as reported by the skills API.
function installPaths(entries) {
  const paths = new Set();
  for (const entry of entries) {
    paths.add(entry.path);
    for (const target of entry.targets ?? []) paths.add(target.path);
  }
  return [...paths];
}

// Target directories the installer would write, computed from the official
// agent registry (used for dry-run output only).
async function plannedTargetDirs({ scope, agents, cwd }) {
  const { getSupportedAgents } = await skillsApi();
  const supported = getSupportedAgents();
  const dirs = new Map();
  for (const id of agents) {
    const agent = supported.find((a) => a.id === id);
    if (!agent) throw new Error(`unknown agent "${id}" (see the Vercel skills supported-agents list)`);
    const base =
      scope === 'global'
        ? agent.globalSkillsDir
        : path.join(path.resolve(cwd), agent.projectSkillsDir);
    dirs.set(id, path.join(base, SKILL_NAME));
  }
  return dirs;
}

// ---------------------------------------------------------------------------
// Backups
// ---------------------------------------------------------------------------

// Copy every existing install path aside before a mutation. Returns the
// backup directory, or null when nothing existed.
async function backupPaths(paths, reason) {
  const existing = [];
  for (const p of paths) {
    if (fs.existsSync(p)) existing.push(p);
  }
  if (existing.length === 0) return null;
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dir = path.join(BACKUP_ROOT, stamp);
  await fsp.mkdir(dir, { recursive: true });
  const entries = [];
  for (const [i, original] of existing.entries()) {
    const folder = `${i}-${path.basename(path.dirname(original))}-${path.basename(original)}`;
    await fsp.cp(original, path.join(dir, folder), { recursive: true });
    entries.push({ original, folder });
  }
  await fsp.writeFile(
    path.join(dir, 'backup.json'),
    JSON.stringify({ reason, createdAt: new Date().toISOString(), entries }, null, 2) + '\n'
  );
  await pruneBackups();
  return dir;
}

async function restoreBackup(dir) {
  if (!dir) return;
  const { entries } = JSON.parse(await fsp.readFile(path.join(dir, 'backup.json'), 'utf8'));
  for (const { original, folder } of entries) {
    await fsp.rm(original, { recursive: true, force: true });
    await fsp.cp(path.join(dir, folder), original, { recursive: true });
  }
}

async function pruneBackups() {
  let dirs;
  try {
    dirs = (await fsp.readdir(BACKUP_ROOT, { withFileTypes: true }))
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort()
      .reverse();
  } catch {
    return;
  }
  for (const old of dirs.slice(BACKUP_KEEP)) {
    await fsp.rm(path.join(BACKUP_ROOT, old), { recursive: true, force: true });
  }
}

// ---------------------------------------------------------------------------
// Install / update
// ---------------------------------------------------------------------------

// Installs (or reinstalls) the bundled payload for one scope. Returns a
// summary object. Throws after rolling back when the install fails part-way.
export async function installSkill({ scope, agents, cwd, dryRun = false, log = console.log }) {
  const payload = checkPayload();
  if (payload.errors.length > 0) {
    throw new Error(`payload check failed:\n  ${payload.errors.join('\n  ')}`);
  }

  const sourceName = payloadSkillName();
  const rename = sourceName === SKILL_NAME ? undefined : { [sourceName]: SKILL_NAME };

  const existing = await findInstalled({ scope, cwd });
  const existingPaths = installPaths(existing);
  const planned = await plannedTargetDirs({ scope, agents, cwd });

  if (dryRun) {
    return {
      dryRun: true,
      scope,
      agents,
      targets: [...planned.values()],
      backups: existingPaths,
      existing,
    };
  }

  const backupDir = await backupPaths(existingPaths, `install (${scope})`);
  if (backupDir) log(`backed up existing installation to ${backupDir}`);

  const { installSkills } = await skillsApi();
  const warnings = [];
  let result;
  try {
    result = await installSkills(PAYLOAD_DIR, {
      cwd,
      scope,
      agents,
      mode: 'copy',
      lockfile: false,
      rename,
      duplicates: 'error',
      symlinks: 'reject',
      telemetry: false,
      onWarning: (w) => warnings.push(w),
    });
  } catch (error) {
    await rollback(backupDir, []).catch((rollbackError) => {
      throw new Error(
        `install failed: ${error.message}\nrollback also failed: ${rollbackError.message}\n` +
          (backupDir ? `your previous install is safe in ${backupDir}` : ''),
      );
    });
    throw new Error(`install failed and was rolled back: ${error.message}`);
  }

  if (result.failed.length > 0) {
    const installedPaths = result.installed.map((i) => i.path);
    await rollback(backupDir, installedPaths, existingPaths).catch((rollbackError) => {
      throw new Error(
        `install failed for ${result.failed.length} target(s); rollback also failed: ${rollbackError.message}\n` +
          (backupDir ? `your previous install is safe in ${backupDir}` : ''),
      );
    });
    const details = result.failed.map((f) => `  ${f.agent ?? ''}: ${f.message}`).join('\n');
    throw new Error(`install failed for ${result.failed.length} target(s) and was rolled back:\n${details}`);
  }

  for (const w of warnings) log(`warning: ${w.code}: ${w.message}`);
  const paths = result.installed.map((i) => i.path);
  await recordInstall({ scope, cwd, agents, paths });
  return { dryRun: false, scope, agents, installed: result.installed, backupDir };
}

// Restore backups and remove folders the failed install created from scratch.
async function rollback(backupDir, installedPaths, previousPaths = []) {
  const previous = new Set(previousPaths);
  for (const p of installedPaths) {
    if (!previous.has(p)) await fsp.rm(p, { recursive: true, force: true });
  }
  if (backupDir) await restoreBackup(backupDir);
}

// ---------------------------------------------------------------------------
// Uninstall
// ---------------------------------------------------------------------------

// Removes only the Planorama skill from the requested scope. Never touches
// session data (GRILL_HOME) or any other skill.
export async function uninstallSkill({ scope, agents, cwd, dryRun = false, log = console.log }) {
  const existing = await findInstalled({ scope, cwd });
  if (existing.length === 0) {
    return { dryRun, scope, removed: [], note: 'no Planorama installation found' };
  }
  const paths = installPaths(existing);

  if (dryRun) {
    return { dryRun: true, scope, agents, removes: paths, existing };
  }

  const backupDir = await backupPaths(paths, `uninstall (${scope})`);
  if (backupDir) log(`backed up existing installation to ${backupDir}`);

  const { removeSkills } = await skillsApi();
  const options = { cwd, scope, lockfile: false, telemetry: false };
  if (agents?.length) options.agents = agents;
  const result = await removeSkills([SKILL_NAME], options);

  if (result.failed.length > 0) {
    if (backupDir) {
      await restoreBackup(backupDir).catch((rollbackError) => {
        throw new Error(
          `uninstall failed: ${result.failed.map((f) => f.message).join('; ')}; ` +
            `rollback also failed: ${rollbackError.message}\nyour previous install is safe in ${backupDir}`,
        );
      });
    }
    const details = result.failed.map((f) => `  ${f.agent ?? ''}: ${f.message}`).join('\n');
    throw new Error(`uninstall failed and was rolled back:\n${details}`);
  }

  // Drop the manifest entry only when nothing remains on disk for this scope
  // (a partial --agent uninstall keeps the entry, minus nothing — the next
  // status run reports the truth from disk).
  const remaining = await findInstalled({ scope, cwd });
  if (remaining.length === 0) await dropInstall({ scope, cwd });

  return { dryRun: false, scope, removed: result.removed, notFound: result.notFound, backupDir };
}

// ---------------------------------------------------------------------------
// Status
// ---------------------------------------------------------------------------

export async function collectStatus({ cwd }) {
  const manifest = await loadManifest();
  const report = { packageVersion: PKG.version, payloadDir: PAYLOAD_DIR, scopes: [] };
  for (const scope of ['global', 'project']) {
    const entries = await findInstalled({ scope, cwd });
    const record = manifest.installs.find((e) => entryKey(e.scope, e.cwd) === entryKey(scope, cwd));
    report.scopes.push({
      scope,
      cwd: scope === 'project' ? path.resolve(cwd) : null,
      onDisk: entries.map((e) => ({
        path: e.path,
        agents: e.agents,
        targets: (e.targets ?? []).map((t) => ({ agent: t.agent, path: t.path })),
        status: e.status,
      })),
      manifest: record ?? null,
      updateAvailable: Boolean(record && record.packageVersion !== PKG.version),
    });
  }
  return report;
}
