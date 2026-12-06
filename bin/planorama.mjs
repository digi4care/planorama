#!/usr/bin/env node
// Planorama installer CLI.
//
//   npx @digi4care/planorama            interactive install (harness + scope choice)
//   planorama install [options]         same, scriptable via flags
//   planorama status                    show recorded and on-disk installs
//   planorama update | reinstall        reinstall from this package's payload
//   planorama uninstall | remove        remove only the Planorama skill
//
// Harness directory mapping, copying, and removal are delegated to the
// official Vercel `skills` installer (see bin/lib/installer.mjs).

import { createInterface } from 'node:readline/promises';
import {
  SKILL_NAME,
  PKG,
  GRILL_HOME_NOTE,
  checkNodeVersion,
  checkPayload,
  findInstalled,
  installSkill,
  uninstallSkill,
  collectStatus,
  loadManifest,
} from './lib/installer.mjs';

const COMMANDS = new Set(['install', 'status', 'update', 'reinstall', 'uninstall', 'remove', 'help']);
const cwd = process.cwd();

function usage() {
  console.log(`Planorama ${PKG.version} — install the Planorama skill into your agent harnesses

Usage
  planorama [install] [options]     Install (default command). With no flags on a
                                    terminal, asks for harnesses and scope.
  planorama status                  Show installed copies and update availability.
  planorama update [--agent <id>]   Reinstall from this package's payload
                    [--global|--project]
  planorama uninstall               Remove only the Planorama skill.
                    [--agent <id>] [--global|--project]

Options
  -a, --agent <id>   Harness to install for (repeatable or comma-separated).
                     Ids come from the official Vercel skills installer.
  -g, --global       Install for all projects (user-level skills directories).
  -p, --project      Install into the current project only.
  -y, --yes          Skip prompts; use detected harnesses and global scope
                     when not specified.
      --dry-run      Show what would change without changing anything.
  -h, --help         Show this help.
  -v, --version      Show the package version.

Notes
  ${GRILL_HOME_NOTE}
  A pre-existing "grill-with-ui" skill is left untouched; Planorama installs
  as "${SKILL_NAME}" alongside it.
`);
}

function parseArgs(argv) {
  const opts = {
    command: 'install',
    agents: [],
    scope: null,
    yes: false,
    dryRun: false,
    help: false,
    version: false,
  };
  let commandSeen = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith('-')) {
      i = applyFlag(opts, arg, argv, i);
    } else {
      if (commandSeen) throw new UsageError(`unexpected argument: ${arg}`);
      if (!COMMANDS.has(arg)) throw new UsageError(`unknown command: ${arg}`);
      opts.command = arg;
      commandSeen = true;
    }
  }
  if (opts.scope && argv.includes('--global') && argv.includes('--project')) {
    throw new UsageError('choose either --global or --project, not both');
  }
  if (opts.command === 'reinstall') opts.command = 'update';
  if (opts.command === 'remove') opts.command = 'uninstall';
  return opts;
}

// Flags that consume a value token (or an inline `--flag=value`) instead of
// flipping a boolean or scope.
const VALUE_FLAGS = new Set(['--agent', '-a']);

const FLAG_SETTERS = {
  '--global': (opts) => { opts.scope = 'global'; },
  '-g': (opts) => { opts.scope = 'global'; },
  '--project': (opts) => { opts.scope = 'project'; },
  '-p': (opts) => { opts.scope = 'project'; },
  '--yes': (opts) => { opts.yes = true; },
  '-y': (opts) => { opts.yes = true; },
  '--dry-run': (opts) => { opts.dryRun = true; },
  '--help': (opts) => { opts.help = true; },
  '-h': (opts) => { opts.help = true; },
  '--version': (opts) => { opts.version = true; },
  '-v': (opts) => { opts.version = true; },
};

// Applies one flag token; returns the (possibly advanced) argv index so a
// value flag can consume its separate value token.
function applyFlag(opts, arg, argv, i) {
  const [flag, inline] = arg.split('=', 2);
  if (VALUE_FLAGS.has(flag)) {
    const value = inline ?? argv[(i += 1)];
    if (value === undefined) throw new UsageError(`missing value for ${flag}`);
    opts.agents.push(...value.split(',').map((s) => s.trim()).filter(Boolean));
    return i;
  }
  const set = FLAG_SETTERS[flag];
  if (!set) throw new UsageError(`unknown option: ${arg}`);
  set(opts);
  return i;
}

class UsageError extends Error {}

// One shared readline session with a line queue: readline drops lines that
// arrive while no question is pending, which loses piped/burst input between
// prompts. Queue lines ourselves and hand them out one question at a time.
class InputClosedError extends Error {
  constructor() {
    super('input closed before all questions were answered');
  }
}
let rl = null;
const lineQueue = [];
let waiter = null;
function rlSession() {
  if (!rl) {
    rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl.on('line', (line) => {
      if (waiter) {
        const resolve = waiter;
        waiter = null;
        resolve(line.trim());
      } else {
        lineQueue.push(line.trim());
      }
    });
    rl.on('close', () => {
      if (waiter) {
        const resolve = waiter;
        waiter = null;
        resolve(null);
      }
    });
  }
  return rl;
}
async function ask(question) {
  rlSession();
  process.stdout.write(question);
  if (lineQueue.length > 0) return lineQueue.shift();
  const answer = await new Promise((resolve) => {
    waiter = resolve;
  });
  if (answer === null) throw new InputClosedError();
  return answer;
}

const interactive = () => process.stdin.isTTY && process.stdout.isTTY;

async function promptScope() {
  console.log('\nInstall scope:');
  console.log('  1) Global — available in all your projects (recommended)');
  console.log('  2) This project only');
  const answer = await ask('Choice [1]: ');
  if (answer === '' || answer === '1') return 'global';
  if (answer === '2') return 'project';
  console.log('Please enter 1 or 2.');
  return promptScope();
}

async function promptAgents() {
  const { getSupportedAgents, detectAgents } = await import('skills');
  const supported = getSupportedAgents();
  const { agents: detected } = await detectAgents({ cwd });
  const detectedIds = new Set(detected.map((a) => a.id));
  const ordered = [
    ...supported.filter((a) => detectedIds.has(a.id)),
    ...supported.filter((a) => !detectedIds.has(a.id)),
  ];
  console.log('\nHarnesses (detected ones are pre-selected):');
  ordered.forEach((agent, index) => {
    const mark = detectedIds.has(agent.id) ? 'x' : ' ';
    console.log(`  ${String(index + 1).padStart(2)}) [${mark}] ${agent.name} (${agent.id})`);
  });
  const fallback = detectedIds.size > 0 ? 'detected' : 'none detected';
  const answer = await ask(`Numbers to install for, "all", or Enter for ${fallback}: `);
  if (answer === '') {
    if (detectedIds.size === 0) {
      console.log('No harnesses were detected; please choose at least one.');
      return promptAgents();
    }
    return [...detectedIds];
  }
  if (answer.toLowerCase() === 'all') return supported.map((a) => a.id);
  const picked = new Set();
  for (const token of answer.split(/[\s,]+/).filter(Boolean)) {
    const index = Number(token);
    if (!Number.isInteger(index) || index < 1 || index > ordered.length) {
      console.log(`"${token}" is not a number between 1 and ${ordered.length}.`);
      return promptAgents();
    }
    picked.add(ordered[index - 1].id);
  }
  if (picked.size === 0) {
    console.log('Please choose at least one harness.');
    return promptAgents();
  }
  return [...picked];
}

async function resolveAgents(opts) {
  if (opts.agents.length > 0) {
    const { getSupportedAgents } = await import('skills');
    const known = new Set(getSupportedAgents().map((a) => a.id));
    const unknown = opts.agents.filter((id) => !known.has(id));
    if (unknown.length > 0) {
      throw new UsageError(`unknown agent id(s): ${unknown.join(', ')} (ids come from the Vercel skills installer)`);
    }
    return [...new Set(opts.agents)];
  }
  if (opts.yes || !interactive()) {
    const { detectAgents } = await import('skills');
    const { agents: detected } = await detectAgents({ cwd });
    if (detected.length === 0) {
      throw new UsageError('no harnesses detected; pass --agent <id> explicitly');
    }
    return detected.map((a) => a.id);
  }
  return promptAgents();
}

async function resolveScope(opts) {
  if (opts.scope) return opts.scope;
  if (opts.yes || !interactive()) return 'global';
  return promptScope();
}

async function confirm(opts, lines) {
  if (opts.yes || !interactive()) return true;
  console.log('');
  for (const line of lines) console.log(`  ${line}`);
  const answer = await ask('Proceed? [Y/n] ');
  return answer === '' || /^y(es)?$/i.test(answer);
}

async function runInstall(opts) {
  const payload = checkPayload();
  if (payload.errors.length > 0) {
    for (const error of payload.errors) console.error(`error: ${error}`);
    process.exitCode = 1;
    return;
  }
  const scope = await resolveScope(opts);
  const agents = await resolveAgents(opts);
  const ok = await confirm(opts, [
    `Install Planorama ${PKG.version} (${SKILL_NAME})`,
    `Scope:    ${scope}${scope === 'project' ? ` (${cwd})` : ''}`,
    `Harnesses: ${agents.join(', ')}`,
    'Existing Planorama installs are backed up to ~/.planorama/backups first.',
  ]);
  if (!ok) {
    console.log('Aborted.');
    return;
  }
  const result = await installSkill({ scope, agents, cwd, dryRun: opts.dryRun });
  if (result.dryRun) {
    console.log('\nDry run — no changes made. Would install to:');
    for (const target of result.targets) console.log(`  ${target}`);
    for (const p of result.backups) console.log(`  (would back up existing: ${p})`);
    return;
  }
  console.log(`\nInstalled Planorama ${PKG.version} (${scope}):`);
  for (const item of result.installed) console.log(`  ${item.agent}: ${item.path}`);
  if (result.backupDir) console.log(`Previous install backed up to ${result.backupDir}`);
  console.log('A pre-existing "grill-with-ui" skill was left untouched.');
}

function printStatusSection(section, packageVersion) {
  const title = section.scope === 'global' ? 'Global' : `Project (${section.cwd})`;
  console.log(`\n${title}:`);
  if (section.onDisk.length === 0 && !section.manifest) {
    console.log('  not installed');
    return;
  }
  for (const entry of section.onDisk) {
    console.log(`  ${entry.path}`);
    console.log(`    harnesses: ${entry.agents.join(', ') || '(unknown)'}`);
  }
  if (section.manifest) {
    console.log(`  recorded install: package ${section.manifest.packageVersion}, ${section.manifest.installedAt}`);
    if (section.onDisk.length === 0) console.log('  warning: recorded install not found on disk — run `planorama update`');
  } else if (section.onDisk.length > 0) {
    console.log('  not recorded by the Planorama installer (installed another way)');
  }
  if (section.updateAvailable) {
    console.log(`  update available: installed ${section.manifest.packageVersion} → package ${packageVersion} (run \`planorama update\`)`);
  }
}

async function runStatus() {
  const report = await collectStatus({ cwd });
  console.log(`Planorama package: ${report.packageVersion} (${report.payloadDir})`);
  for (const section of report.scopes) printStatusSection(section, report.packageVersion);
}

function selectUpdateEntries(manifest, opts) {
  return opts.scope ? manifest.installs.filter((e) => e.scope === opts.scope) : manifest.installs;
}

function printUpdateResult(result) {
  if (result.dryRun) {
    console.log('  Dry run — would install to:');
    for (const target of result.targets) console.log(`    ${target}`);
  } else {
    for (const item of result.installed) console.log(`  ${item.agent}: ${item.path}`);
  }
}

async function updateEntry(entry, opts) {
  const agents = opts.agents.length > 0 ? await resolveAgents(opts) : entry.agents;
  const entryCwd = entry.cwd ?? cwd;
  console.log(`\nUpdating ${entry.scope}${entry.cwd ? ` (${entry.cwd})` : ''} (${agents.join(', ')})…`);
  const result = await installSkill({ scope: entry.scope, agents, cwd: entryCwd, dryRun: opts.dryRun });
  printUpdateResult(result);
}

async function runUpdate(opts) {
  const manifest = await loadManifest();
  const entries = selectUpdateEntries(manifest, opts);
  if (entries.length === 0) {
    console.error('error: no recorded Planorama installs to update. Run `planorama install` first (or see `planorama status`).');
    process.exitCode = 1;
    return;
  }
  if (opts.agents.length > 0 && entries.length > 1) {
    throw new UsageError('--agent with `update` needs a single install; narrow it with --global or --project');
  }
  for (const entry of entries) await updateEntry(entry, opts);
}

// Default: every scope where Planorama is recorded or present on disk.
async function resolveUninstallScopes(opts) {
  if (opts.scope) return [opts.scope];
  const manifest = await loadManifest();
  const found = new Set(manifest.installs.map((e) => e.scope));
  for (const scope of ['global', 'project']) {
    if ((await findInstalled({ scope, cwd })).length > 0) found.add(scope);
  }
  return [...found];
}

async function confirmUninstall(opts, scopes) {
  const ok = await confirm(opts, [
    `Remove the "${SKILL_NAME}" skill (${scopes.join(' + ')} scope)`,
    'Only Planorama is removed; a pre-existing "grill-with-ui" skill stays.',
    GRILL_HOME_NOTE,
  ]);
  if (!ok) {
    console.log('Aborted.');
    return false;
  }
  return true;
}

function printUninstallResult(scope, result) {
  if (result.dryRun) {
    console.log(`Dry run (${scope}) — would remove:`);
    for (const p of result.removes ?? []) console.log(`  ${p}`);
  } else if (result.removed.length === 0) {
    console.log(`${scope}: ${result.note ?? 'nothing removed'}`);
  } else {
    console.log(`${scope}: removed ${result.removed.join(', ')}`);
    if (result.backupDir) console.log(`  previous install backed up to ${result.backupDir}`);
  }
}

async function uninstallScope(scope, opts) {
  const result = await uninstallSkill({ scope, agents: opts.agents, cwd, dryRun: opts.dryRun });
  printUninstallResult(scope, result);
}

async function runUninstall(opts) {
  const scopes = await resolveUninstallScopes(opts);
  if (scopes.length === 0) {
    console.log('Planorama is not installed — nothing to remove.');
    return;
  }
  if (!(await confirmUninstall(opts, scopes))) return;
  for (const scope of scopes) await uninstallScope(scope, opts);
  console.log(GRILL_HOME_NOTE);
}

// parseArgs rejects unknown commands and normalizes the aliases
// (reinstall → update, remove → uninstall), so every reachable command has a
// handler here.
const COMMAND_HANDLERS = {
  install: runInstall,
  status: runStatus,
  update: runUpdate,
  uninstall: runUninstall,
};

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help || opts.command === 'help') return usage();
  if (opts.version) {
    console.log(PKG.version);
    return;
  }

  const nodeError = checkNodeVersion();
  if (nodeError) {
    console.error(`error: ${nodeError}`);
    process.exitCode = 1;
    return;
  }

  await COMMAND_HANDLERS[opts.command](opts);
}

main()
  .catch((error) => {
    if (error instanceof UsageError) {
      console.error(`error: ${error.message}\n`);
      usage();
      process.exitCode = 2;
      return;
    }
    if (error instanceof InputClosedError) {
      console.error('Aborted: input closed.');
      process.exitCode = 1;
      return;
    }
    console.error(`error: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => rl?.close());
