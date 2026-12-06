#!/usr/bin/env node
// Maintainer packaging seam: stage a fresh adapter-node build of the website
// into the shipped skill payload, and gate pack/publish on payload freshness.
//
//   node scripts/stage-skill-build.mjs            stage website/build -> skill/build (atomic swap)
//   node scripts/stage-skill-build.mjs --verify   exit 1 unless skill/build exactly matches website/build
//
// Repo-only script (not published). `prepack` runs the --verify mode before
// scripts/check-payload.mjs, so a stale, missing, or hand-edited skill/build
// fails `npm pack`/`npm publish` instead of shipping silently.

import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WEBSITE_BUILD = path.join(REPO_ROOT, 'website', 'build');
const PAYLOAD_BUILD = path.join(REPO_ROOT, 'skill', 'build');
const STAMP_FILE = 'build-stamp.json';

// Entries an adapter-node build must produce. A partial build or partial copy
// fails here instead of shipping a broken payload.
const REQUIRED_ENTRIES = ['adapter-node.js', 'client', 'handler.js', 'index.js', 'server'];

function fail(message) {
  console.error(`error: ${message}`);
  process.exit(1);
}

async function isDir(dir) {
  try {
    return (await stat(dir)).isDirectory();
  } catch {
    return false;
  }
}

async function assertComplete(dir, label) {
  if (!(await isDir(dir))) {
    fail(`${label} is missing (${dir}) — run \`pnpm build\` first`);
  }
  for (const entry of REQUIRED_ENTRIES) {
    try {
      await stat(path.join(dir, entry));
    } catch {
      fail(`${label} is incomplete: missing ${entry} — run \`pnpm build\` first`);
    }
  }
}

// Content hash over every file in dir (sorted relative paths + bytes), so any
// added, removed, or modified file changes the fingerprint.
async function hashDirectory(root, { exclude = new Set() } = {}) {
  const files = [];
  async function walk(rel) {
    const names = (await readdir(path.join(root, rel))).sort();
    for (const name of names) {
      const childRel = rel ? `${rel}/${name}` : name;
      if (exclude.has(childRel)) continue;
      if ((await stat(path.join(root, childRel))).isDirectory()) {
        await walk(childRel);
      } else {
        files.push(childRel);
      }
    }
  }
  await walk('');
  const hash = createHash('sha256');
  for (const rel of files) {
    hash.update(rel);
    hash.update('\0');
    hash.update(await readFile(path.join(root, rel)));
    hash.update('\0');
  }
  return hash.digest('hex');
}

async function stage() {
  await assertComplete(WEBSITE_BUILD, 'website adapter-node build (website/build)');
  const fingerprint = await hashDirectory(WEBSITE_BUILD);

  const staging = path.join(REPO_ROOT, 'skill', `.build-staging-${process.pid}`);
  const previous = path.join(REPO_ROOT, 'skill', `.build-old-${process.pid}`);
  await rm(staging, { recursive: true, force: true });
  await mkdir(staging, { recursive: true });

  try {
    await cp(WEBSITE_BUILD, staging, { recursive: true });
    const stamp = {
      source: 'website/build',
      fingerprint,
      stagedAt: new Date().toISOString(),
    };
    await writeFile(path.join(staging, STAMP_FILE), `${JSON.stringify(stamp, null, 2)}\n`);

    // Atomic swap on the same filesystem: move the old payload aside, move the
    // staged one in, then drop the old one. Roll back if the swap fails.
    const hadPayload = await isDir(PAYLOAD_BUILD);
    if (hadPayload) await rename(PAYLOAD_BUILD, previous);
    try {
      await rename(staging, PAYLOAD_BUILD);
    } catch (error) {
      if (hadPayload) await rename(previous, PAYLOAD_BUILD);
      throw error;
    }
    await rm(previous, { recursive: true, force: true });
  } finally {
    await rm(staging, { recursive: true, force: true });
  }

  console.log(`staged payload: website/build -> skill/build (${fingerprint.slice(0, 12)})`);
}

async function verify() {
  await assertComplete(PAYLOAD_BUILD, 'skill payload build (skill/build)');

  let stamp;
  try {
    stamp = JSON.parse(await readFile(path.join(PAYLOAD_BUILD, STAMP_FILE), 'utf8'));
  } catch {
    fail(`skill/build has no valid ${STAMP_FILE} — run \`pnpm build\` to stage a fresh payload`);
  }
  if (typeof stamp.fingerprint !== 'string') {
    fail(`skill/build/${STAMP_FILE} is malformed — run \`pnpm build\` to stage a fresh payload`);
  }

  if (!(await isDir(WEBSITE_BUILD))) {
    fail('website/build is missing, so payload freshness cannot be verified — run `pnpm build`');
  }
  const websiteFingerprint = await hashDirectory(WEBSITE_BUILD);
  if (websiteFingerprint !== stamp.fingerprint) {
    fail('website/build changed since skill/build was staged — run `pnpm build` to restage the payload');
  }

  const payloadFingerprint = await hashDirectory(PAYLOAD_BUILD, { exclude: new Set([STAMP_FILE]) });
  if (payloadFingerprint !== stamp.fingerprint) {
    fail(`skill/build does not match its ${STAMP_FILE} (modified after staging) — run \`pnpm build\` to restage the payload`);
  }

  console.log(`payload fresh: skill/build matches website/build (${stamp.fingerprint.slice(0, 12)})`);
}

if (process.argv.includes('--help')) {
  console.log('usage: node scripts/stage-skill-build.mjs [--verify]');
} else if (process.argv.includes('--verify')) {
  await verify();
} else {
  await stage();
}
