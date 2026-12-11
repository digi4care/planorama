#!/usr/bin/env node
// grill-with-ui server. The CLI itself is plain Node with no dependencies; `serve` delegates
// the page and the HTTP routes to the SvelteKit build (build/handler.js), so `serve` needs a
// built checkout — the six other subcommands run anywhere, build or no build.
//
//   new      --topic T [--intent I] [--doc P]         create a session folder under GRILL_HOME, print {session,key,project,id,doc,intent}
//   serve    --session DIR [--port N] [--host ADDR | --lan] [--open | --open-command P] [--detach]
//                                                   serve the page; append each Send to events.jsonl AND print the same
//                                                   line to stdout (this process is the agent's Monitor command).
//                                                   Without --port it retries the port it used last time, then falls
//                                                   back to an ephemeral one, so an open tab survives a restart.
//                                                   Loopback is the default: --lan listens on all interfaces and
//                                                   prints a LAN URL next to the localhost one; --host ADDR is the
//                                                   escape hatch. --open attempts to open the live page in a browser
//                                                   (best effort, never fails setup); --open-command P runs P with
//                                                   the URL as its argument instead of the OS opener.
//                                                   For --detach startup and reuse, see SKILL.md (Wait mode).
//   sessions [--all]                                list this project's sessions (newest first; --all adds finished ones)
//   pending  --session DIR                          print every Send past agent.handled (replay on resume)
//   wait     --session DIR [--after N] [--timeout S] block until a Send newer than seq N lands, print it, exit 0
//                                                   (exit 3 on timeout) — for agents without a Monitor tool
//   url      --session DIR [--timeout S] [--all]    print the running server's url (from server.json);
//                                                   --all also prints the LAN URL when the server exposes one
//   patch    --session DIR [--file P]               apply a JSON patch (stdin, or the file P) to state.json: merge,
//                                                   validate, write atomically, print one short summary line
//
// Session and global file inventory: README.md (Files).
import http from "node:http";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import tty from "node:tty";
import { execFileSync, spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const SELF = fileURLToPath(import.meta.url);
const HERE = path.dirname(SELF);
const HOME = process.env.GRILL_HOME || path.join(os.homedir(), ".grill-with-ui");
// ui.json is global, not per session: the theme must survive a new grill on a new port.
const uiFile = path.join(HOME, "ui.json");

function parseArgs(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) { o._.push(a); continue; }
    const k = a.slice(2), v = argv[i + 1];
    if (v === undefined || v.startsWith("--")) o[k] = true; else { o[k] = v; i++; }
  }
  return o;
}
const print = (obj) => process.stdout.write(JSON.stringify(obj) + "\n");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const die = (msg, code = 2) => { process.stderr.write(`grill: ${msg}\n`); process.exit(code); };
// Atomic: a temp file in the same folder, then rename, so a reader never sees half a file.
function writeJson(file, obj) {
  const text = JSON.stringify(obj, null, 2) + "\n";
  const tmp = `${file}.${process.pid}.tmp`;
  try { fs.writeFileSync(tmp, text); fs.renameSync(tmp, file); } catch (e) { fs.rmSync(tmp, { force: true }); throw e; }
  return Buffer.byteLength(text);
}
function mustSession(o) {
  if (!o.session || o.session === true) die("--session <dir> is required");
  const dir = path.resolve(o.session);
  if (!fs.existsSync(dir)) die(`no such session folder: ${dir}`);
  return dir;
}

// ---- session key: git common root (all worktrees share it), cwd outside git ----
function projectRoot(cwd) {
  try {
    const common = execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"],
      { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    return fs.realpathSync(path.dirname(common));
  } catch { return fs.realpathSync(cwd); }
}
const keyOf = (root) => root.replace(/^[\\/]+/, "").replace(/[\\/:]+/g, "-");
function stamp(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function cmdNew(o) {
  const project = projectRoot(process.cwd());
  const key = keyOf(project);
  const dir = path.join(HOME, "sessions", key);
  fs.mkdirSync(dir, { recursive: true });
  const id = stamp();
  let session = path.join(dir, id);
  for (let n = 2; fs.existsSync(session); n++) session = path.join(dir, `${id}-${n}`);
  fs.mkdirSync(session);
  const now = new Date().toISOString();
  writeJson(path.join(session, "state.json"), {
    topic: typeof o.topic === "string" ? o.topic : "",
    intent: typeof o.intent === "string" ? o.intent : "",
    doc: typeof o.doc === "string" ? o.doc : "",
    project, created: now, agent: { status: "working", since: now }, terms: [], questions: [],
  });
  fs.writeFileSync(path.join(session, "events.jsonl"), "");
  print({ session, key, project, id: path.basename(session), doc: typeof o.doc === "string" ? o.doc : "", intent: typeof o.intent === "string" ? o.intent : "" });
}

// ---- events.jsonl helpers ----
function readEvents(file) {
  if (!fs.existsSync(file)) return [];
  const out = [];
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    if (!line.trim()) continue;
    try { out.push({ line, ev: JSON.parse(line) }); } catch { /* partial or corrupt line: skip */ }
  }
  return out;
}
const lastSeq = (file) => readEvents(file).reduce((m, { ev }) => Math.max(m, Number(ev.seq) || 0), 0);
function readState(session) {
  try { return JSON.parse(fs.readFileSync(path.join(session, "state.json"), "utf8")); } catch { return null; }
}
const isOpen = (q) => q.status === "open" || q.status === "reopened";

// ---- sessions (for resume) ----
// One session's summary row: what `sessions` prints per line, unfinished or not.
function sessionRow(session, id, st) {
  const qs = Array.isArray(st.questions) ? st.questions : [];
  return {
    session, id, topic: st.topic || "", intent: st.intent || "", doc: st.doc || "", created: st.created || "", finished: st.finished || null,
    open: qs.filter(isOpen).length, answered: qs.filter((q) => q.status === "answered").length,
    handled: Number(st.agent && st.agent.handled) || 0, lastSeq: lastSeq(path.join(session, "events.jsonl")),
  };
}
// Newest first; ties break by id, so sessions stamped in the same second still sort stably.
function listSessions(dir) {
  const rows = [];
  for (const id of fs.readdirSync(dir)) {
    const st = readState(path.join(dir, id));
    if (st) rows.push(sessionRow(path.join(dir, id), id, st));
  }
  rows.sort((a, b) => (b.created < a.created ? -1 : b.created > a.created ? 1 : b.id.localeCompare(a.id)));
  return rows;
}
function cmdSessions(o) {
  const dir = path.join(HOME, "sessions", keyOf(projectRoot(process.cwd())));
  if (!fs.existsSync(dir)) return;
  for (const r of listSessions(dir)) if (o.all || !r.finished) print(r);
}

// ---- pending (replay on resume) ----
function cmdPending(o) {
  const session = mustSession(o);
  const st = readState(session);
  const handled = Number(st && st.agent && st.agent.handled) || 0;
  for (const { line, ev } of readEvents(path.join(session, "events.jsonl"))) {
    if ((Number(ev.seq) || 0) > handled) process.stdout.write(line + "\n");
  }
}

// ---- listener: is an agent listening for sends? ----
// The page warns when no agent is listening, because sends then only queue. A serve process
// answers GET /listener itself (see src/routes/listener/+server.js); a `wait` heartbeat is
// written here (HEARTBEAT_MS) and read there. A `serve` whose output a Monitor reads is itself
// the listener (see stdoutIsRead).
const HEARTBEAT_MS = 2000;
// Does anything read what this process prints? Under a Monitor stdout is a pipe the harness
// reads. Detached (stdout is serve.log), sent to /dev/null or NUL, or left on a terminal, nobody
// is. If stdout cannot be inspected, assume a pipe: a false "nobody listening" is the worse error.
function stdoutIsRead() {
  if (tty.isatty(1)) return false;
  try { const s = fs.fstatSync(1); return !(s.isFile() || s.isCharacterDevice()); } catch { return true; }
}

// ---- serve ----
// A printed URL is a promise the server keeps: the LAN URL is printed only
// when the server actually listens beyond loopback (--lan or an --host that
// binds all interfaces). The default stays loopback-only.
function lanIPv4All() {
  const out = [];
  for (const addrs of Object.values(os.networkInterfaces())) {
    for (const a of addrs || []) {
      if (a && a.family === "IPv4" && !a.internal) out.push(a.address);
    }
  }
  return out;
}
// Prefer the Wi-Fi-style private ranges over VPN/carrier addresses: on a machine
// with Tailscale the first non-internal IPv4 can be 100.x, not the LAN one.
function isRFC1918(ip) {
  if (ip.startsWith("10.")) return true;
  if (ip.startsWith("192.168.")) return true;
  const m = ip.match(/^172\.(\d+)\./);
  if (m) { const n = Number(m[1]); return n >= 16 && n <= 31; }
  return false;
}
function lanIPv4() {
  const all = lanIPv4All();
  return all.find(isRFC1918) || all[0] || null;
}
// Loopback in the forms Node reports it: 127.0.0.1, ::1, and IPv4-mapped ::ffff:127.0.0.1.
function isLoopbackAddr(addr) {
  if (!addr) return true;
  if (addr === "::1") return true;
  const v4 = addr.startsWith("::ffff:") ? addr.slice(7) : addr;
  return v4 === "127.0.0.1";
}
function isLoopbackHost(h) {
  return h === "127.0.0.1" || h === "localhost" || h === "::1" || h === "::ffff:127.0.0.1";
}
function defaultOpener(url) {
  if (process.platform === "darwin") return ["open", url];
  if (process.platform === "win32") return ["cmd", "/c", "start", "", url];
  if (process.platform === "linux" || process.platform === "freebsd" || process.platform === "openbsd") return ["xdg-open", url];
  return null;
}
// Best effort by contract: diagnostics go to stderr, stdout keeps the
// ready-plus-sends protocol untouched, and a failed launch never fails setup.
// Exactly one stderr line, once the outcome is known: a missing opener (ENOENT)
// and one that exits non-zero (xdg-open on a headless box) both say "open it by
// hand" — the URL the agent prints is then the way in.
function openPage(url, command) {
  const argv = command ? [command, url] : defaultOpener(url);
  if (!argv) { process.stderr.write(`grill: no browser opener on this platform; open ${url} by hand\n`); return; }
  let reported = false;
  const report = (ok) => {
    if (reported) return;
    reported = true;
    process.stderr.write(ok ? `grill: opened ${url} in the browser\n` : `grill: could not open ${url} automatically; open it by hand\n`);
  };
  let child;
  try {
    child = spawn(argv[0], argv.slice(1), { detached: true, stdio: "ignore" });
  } catch {
    report(false);
    return;
  }
  child.on("error", () => report(false));
  child.on("exit", (code) => report(code === 0));
  child.unref();
}
// The listen address from --lan / --host; loopback is the default.
function resolveListenHost(o, explicitHost) {
  if (o.lan) {
    if (!lanIPv4()) die("--lan needs a LAN IPv4 interface and none was found");
    return { host: "0.0.0.0", needLanUrl: true };
  }
  if (explicitHost !== null) {
    if (!explicitHost) die("--host needs an address");
    return { host: explicitHost, needLanUrl: false };
  }
  return { host: "127.0.0.1", needLanUrl: false };
}
// Flag parsing and validation for serve. Dies on a bad combination, in this order, so a
// failing flag fails before anything listens or detaches.
function resolveServeFlags(o) {
  const explicitHost = o.host !== undefined ? (o.host !== true ? String(o.host) : "") : null;
  if (o.lan && explicitHost !== null) die("use --lan or --host <addr>, not both");
  const openCommand = o["open-command"] !== undefined && o["open-command"] !== true ? String(o["open-command"]) : null;
  if (o["open-command"] === true) die("--open-command needs a program path");
  if (o.open && openCommand) die("use --open or --open-command <program>, not both");
  return { ...resolveListenHost(o, explicitHost), openCommand };
}
// LAN exposure needs a per-serve secret: 128 bits minted fresh on every serve.
// It travels in the printed LAN URL (?t=...) and is required on every request
// whose socket is not loopback. Loopback keeps today's behavior untouched.
function mintLanToken(host, needLanUrl) {
  const anyInterface = host === "0.0.0.0" || host === "::";
  const exposed = needLanUrl || anyInterface || !isLoopbackHost(host);
  return { anyInterface, lanToken: exposed ? crypto.randomBytes(16).toString("hex") : null };
}
// SvelteKit's generated bootstrap imports its assets same-origin without the query string,
// so the root GET also mints a host-only session cookie carrying the same token; both the
// Host guard and the non-loopback token guard accept either transport. The token is hex, so
// the cookie value needs no encoding, and the compare stays timing-safe via tokenOk.
const LAN_COOKIE = "grill_lan";
function lanTokenGuard(lanToken) {
  const tokenOk = (got) => {
    if (!lanToken || typeof got !== "string" || !got) return false;
    const a = Buffer.from(got), b = Buffer.from(lanToken);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  };
  const cookieToken = (req) => {
    const raw = req.headers.cookie;
    if (typeof raw !== "string") return null;
    for (const part of raw.split(";")) {
      const eq = part.indexOf("=");
      if (eq > 0 && part.slice(0, eq).trim() === LAN_COOKIE) return part.slice(eq + 1).trim();
    }
    return null;
  };
  const tokenFrom = (req, u) => tokenOk(u.searchParams.get("t")) || tokenOk(cookieToken(req));
  return { tokenOk, cookieToken, tokenFrom };
}
// The endpoints of the SvelteKit build run in this process and read their session context
// from these variables, so they are set before build/handler.js is imported. BODY_SIZE_LIMIT
// is lifted so the adapter's own 512kb cap cannot preempt the wrapper's exact 1 MiB contract
// (enforced on the socket below, where its drain/destroy semantics are implementable).
function configureServeEnv(session, lanToken, selfListening) {
  process.env.GRILL_SESSION = session;
  process.env.GRILL_UI_FILE = uiFile;
  process.env.GRILL_LAN_TOKEN = lanToken || "";
  process.env.GRILL_SELF_LISTENING = selfListening ? "1" : "0";
  // The /send sequence starts from the maximum numeric seq found at server startup (section
  // 4.4), captured here so the endpoint never computes it lazily on the first send.
  process.env.GRILL_SEQ_BASE = String(lastSeq(path.join(session, "events.jsonl")));
  process.env.BODY_SIZE_LIMIT = "Infinity";
}
async function loadBuiltHandler() {
  const handlerPath = path.join(HERE, "build", "handler.js");
  try {
    return (await import(pathToFileURL(handlerPath).href)).handler;
  } catch (e) {
    die(`built server missing or unreadable at ${handlerPath} (${oneLine(e && e.message ? e.message : e)}); build the app first (run the package build in ${HERE})`, 1);
  }
}
const sendResponse = (res, code, body, type, headers = {}) => { res.writeHead(code, { "content-type": type, "cache-control": "no-store", ...headers }); res.end(body); };
const sendJson = (res, code, obj, headers) => sendResponse(res, code, JSON.stringify(obj), "application/json", headers);
// A Send is a few KB even with long thread messages; 1 MB is generous and keeps a runaway
// or hostile client from growing this process without bound.
const MAX_BODY = 1024 * 1024;
// The 1 MiB cap on the two body-reading POST routes lives here, in the only place that can
// keep its socket contract: a complete oversized body is drained so a keep-alive connection
// stays reusable, while an incomplete one has its socket destroyed 2 s after the response.
const readCappedBody = (req, res, ok) => {
  let refused = false;
  const refuse = () => {
    if (refused) return;
    refused = true;
    sendJson(res, 413, { error: "request body too large (limit 1 MB)" });
    // Keep reading and discard the rest: once a complete oversized request has been
    // consumed the connection is healthy again. If the request never completes, the
    // socket is destroyed 2 s after the response instead of lingering.
    const destroy = setTimeout(() => req.socket.destroy(), 2000);
    req.on("end", () => clearTimeout(destroy));
    req.on("error", () => clearTimeout(destroy));
    req.resume();
  };
  // A declared oversize is refused without reading a byte; a lying or absent header is
  // caught by counting the stream.
  if (Number(req.headers["content-length"]) > MAX_BODY) return refuse();
  const chunks = [];
  let size = 0;
  req.on("data", (chunk) => {
    if (refused) return;
    size += chunk.length;
    if (size > MAX_BODY) return refuse();
    chunks.push(chunk);
  });
  req.on("end", () => { if (!refused) ok(Buffer.concat(chunks)); });
  req.on("error", () => { refused = true; });
};
// The wrapper has already consumed the body, so the adapter gets a fresh request whose
// stream replays the buffered bytes; headers and socket stay the original ones.
const replayRequest = (req, body) => {
  const replay = new http.IncomingMessage(req.socket);
  replay.method = req.method;
  replay.url = req.url;
  replay.headers = { ...req.headers, "content-length": String(body.length) };
  replay.rawHeaders = req.rawHeaders;
  replay.httpVersion = req.httpVersion;
  replay.complete = true;
  replay.push(body);
  replay.push(null);
  return replay;
};
// DNS rebinding: a web page whose hostname the attacker re-points at 127.0.0.1 becomes
// "same-origin" with this server in the browser's eyes and could read /state, /events and
// /visual. Its requests still carry the attacker's hostname in Host, so answer only requests
// addressed to this server's own loopback names. A mode that listens beyond loopback adds
// its own host:port to self.hosts (and so to self.origins). In LAN mode a non-loopback socket
// that presents a valid token may use any Host (the page opened as http://<name>.local:<port>/?t=…):
// the token is the authentication there, and a rebinding page cannot know it. A loopback
// socket gets no such pass: a foreign Host on loopback is refused whatever the query says.
// Browsers set Origin on every POST, same-origin or not; reject a mismatch so another tab (or
// the sandboxed visual iframe, whose Origin is "null") can't forge a request. No Origin at all —
// curl, wait mode, this project's own tests — is still allowed. http://localhost:<port> is this
// same server, so that spelling passes too. In LAN mode a valid token is the authentication, so
// it skips the allowlist (the page may be opened as http://<name>.local:<port>/?t=…), except for
// the opaque "null" origin: the visual iframe's src carries the token too.
function makeRequestGuards({ lanToken, tokenOk, tokenFrom, self }) {
  const hostAllowed = (req, u) => self.hosts.includes(String(req.headers.host || "").toLowerCase())
    || (!!lanToken && !isLoopbackAddr(req.socket.remoteAddress) && tokenFrom(req, u));
  const originOk = (req, u) => {
    const o = req.headers.origin;
    if (o === undefined || self.origins.includes(o)) return true;
    return o !== "null" && tokenOk(u.searchParams.get("t"));
  };
  return { hostAllowed, originOk, tokenOk, tokenFrom };
}
const isBodyRoute = (req, u) => req.method === "POST" && (u.pathname === "/send" || u.pathname === "/theme");
// Without the token a LAN neighbor could curl a send into the agent's
// monitor (no-Origin requests are allowed on loopback, where only local
// processes can reach the port). Gate every non-loopback socket, all paths.
const lanTokenGatePasses = (req, u, lanToken, tokenFrom) =>
  !lanToken || isLoopbackAddr(req.socket.remoteAddress) || tokenFrom(req, u);
function handleBodyRoute(req, res, u, guards, handler) {
  if (!guards.originOk(req, u)) return sendJson(res, 403, { error: "cross-origin request rejected" });
  readCappedBody(req, res, (body) => handler(replayRequest(req, body), res, () => sendJson(res, 404, { error: "not found" })));
}
// A valid non-loopback GET /?t=<token> also plants the session cookie (host-only: no
// Domain attribute) before the adapter answers, so the bootstrap's subsequent same-origin
// asset requests authenticate via the cookie half of tokenFrom.
function plantLanCookie(req, res, u, lanToken, tokenOk) {
  if (req.method === "GET" && u.pathname === "/" && lanToken && !isLoopbackAddr(req.socket.remoteAddress)
    && tokenOk(u.searchParams.get("t"))) {
    res.setHeader("set-cookie", `${LAN_COOKIE}=${lanToken}; HttpOnly; SameSite=Strict; Path=/`);
  }
}
// This wrapper owns binding, the first three guards and the 1 MiB body cap; the SvelteKit
// hook owns the route table and the exact 404 fallback, and the endpoints own the rest of
// the route contracts.
function handleRequest(req, res, { lanToken, guards, handler }) {
  const u = new URL(req.url, "http://x");
  if (!guards.hostAllowed(req, u)) return sendJson(res, 403, { error: "unrecognized Host header" });
  if (!lanTokenGatePasses(req, u, lanToken, guards.tokenFrom)) return sendJson(res, 403, { error: "missing or invalid LAN token" });
  if (isBodyRoute(req, u)) return handleBodyRoute(req, res, u, guards, handler);
  plantLanCookie(req, res, u, lanToken, guards.tokenOk);
  handler(req, res, () => sendJson(res, 404, { error: "not found" }));
}
// Port choice: an explicit --port wins; otherwise retry last time's port (so an open tab
// just resumes polling after a restart) and fall back to ephemeral if it is taken.
function listenWithPortFallback(srv, o, serverFile, host) {
  const explicit = o.port !== undefined && o.port !== true;
  let attempt = explicit ? Number(o.port) : rememberedPort(serverFile);
  srv.on("error", (e) => {
    if (!srv.listening && !explicit && attempt !== 0 && e.code === "EADDRINUSE") { attempt = 0; srv.listen(0, host); return; }
    die(`server error: ${e.message}`, 1);
  });
  srv.listen(attempt, host);
}
// The printable URLs: the primary is the loopback display URL, plus a LAN URL when the
// server listens beyond loopback; an explicit non-loopback --host makes the primary the
// LAN URL instead. The LAN URL is printed only when the server actually listens beyond
// loopback (--lan or an --host that binds all interfaces).
function serveUrls({ host, anyInterface, needLanUrl, lanToken, port }) {
  const display = anyInterface ? "127.0.0.1" : host;
  const url = `http://${display}:${port}/`;
  if (lanToken && (needLanUrl || anyInterface)) {
    const lan = lanIPv4();
    return { url, lanUrl: lan ? `http://${lan}:${port}/?t=${lanToken}` : null, display };
  }
  if (lanToken) {
    // Explicit --host with a non-loopback address: the primary URL is the LAN URL.
    return { url: `http://${display}:${port}/?t=${lanToken}`, lanUrl: null, display };
  }
  return { url, lanUrl: null, display };
}
// Every URL serveUrls prints names a host this server answers to; record those hosts (and
// their origins) for the Host and Origin guards.
function selfAddresses({ port, anyInterface, display, lanUrl }) {
  const hosts = ["127.0.0.1", "localhost", "[::1]"].map((h) => `${h}:${port}`);
  if (lanUrl) hosts.push(new URL(lanUrl).host);
  if (!anyInterface && display !== "127.0.0.1" && display !== "localhost") {
    const h = display.toLowerCase();
    hosts.push(`${h.includes(":") && !h.startsWith("[") ? `[${h}]` : h}:${port}`);
  }
  return { hosts, origins: hosts.map((h) => `http://${h}`) };
}
// A grill finished by a separate `patch` process leaves this serve process behind (especially
// when detached). Poll this session's own state and exit after a short grace so the page can
// observe the finished state. A session already finished when serve starts stays up for review.
function sessionFinished(st) {
  return !!st && typeof st.finished === "object" && st.finished !== null && !Array.isArray(st.finished);
}
function stopWhenSessionFinished(session, srv, finishedAtStart) {
  if (finishedAtStart) return;
  let stopping = false;
  const poll = setInterval(() => {
    if (stopping) return;
    if (!sessionFinished(readState(session))) return;
    stopping = true;
    clearInterval(poll);
    setTimeout(() => {
      srv.close(() => process.exit(0));
      setTimeout(() => process.exit(0), 1000).unref();
    }, 1500);
  }, 250);
  poll.unref();
}

// Once listening: record the hosts and origins this server answers to, persist server.json,
// print the ready line, and open the page if asked.
function announceReady(srv, { session, serverFile, host, anyInterface, needLanUrl, lanToken, self, open, openCommand }) {
  const { port } = srv.address();
  const { url, lanUrl, display } = serveUrls({ host, anyInterface, needLanUrl, lanToken, port });
  const addresses = selfAddresses({ port, anyInterface, display, lanUrl });
  self.hosts = addresses.hosts;
  self.origins = addresses.origins;
  writeJson(serverFile, { url, port, pid: process.pid, started: new Date().toISOString(), host, ...(lanUrl ? { lanUrl } : {}) });
  print({ type: "ready", url, session, ...(lanUrl ? { lanUrl } : {}) });
  if (open || openCommand) openPage(url, openCommand);
}
async function cmdServe(o) {
  const session = mustSession(o);
  const { host, needLanUrl, openCommand } = resolveServeFlags(o);
  if (o.monitor === true && o.detach) die("--monitor cannot be combined with --detach");
  // Flags are checked here, before detaching, so a bad combination fails in the foreground. The
  // detached child gets every other flag (--lan, --host, --open ...) and does the opening itself,
  // once it listens.
  if (o.detach) return serveDetached(session);
  const { anyInterface, lanToken } = mintLanToken(host, needLanUrl);
  const tokens = lanTokenGuard(lanToken);
  const serverFile = path.join(session, "server.json");
  // The skill sets --monitor only when the harness subscribes to this foreground process's stdout.
  const selfListening = o.monitor === true || stdoutIsRead();
  configureServeEnv(session, lanToken, selfListening);
  const finishedAtStart = sessionFinished(readState(session));
  const handler = await loadBuiltHandler();
  const self = { hosts: [], origins: [] };
  const guards = makeRequestGuards({ lanToken, tokenOk: tokens.tokenOk, tokenFrom: tokens.tokenFrom, self });
  const srv = http.createServer((req, res) => handleRequest(req, res, { lanToken, guards, handler }));
  srv.on("listening", () => announceReady(srv, { session, serverFile, host, anyInterface, needLanUrl, lanToken, self, open: o.open, openCommand }));
  listenWithPortFallback(srv, o, serverFile, host);
  stopWhenSessionFinished(session, srv, finishedAtStart);
  // server.json stays on exit on purpose: it remembers the port for the next serve, and
  // `url` checks the pid before trusting it.
  const bye = () => process.exit(0);
  process.on("SIGINT", bye); process.on("SIGTERM", bye); process.on("SIGHUP", bye);
}

// ---- serve --detach (wait mode, every OS) ----
// A server started as a harness background task, or with a shell `&` that keeps the harness's
// pipes open, can hold the agent's turn so `wait` never runs (issue #33). Instead this process
// starts the same server as a detached child with its output in serve.log and no inherited pipes,
// waits until it is listening, prints its ready line, and exits.
async function runningServer(session) {
  let info;
  try { info = JSON.parse(fs.readFileSync(path.join(session, "server.json"), "utf8")); } catch { return null; }
  if (!info || !info.url || !info.pid || !alive(info.pid)) return null;
  try { // the pid may have been reused: trust it only if the server at that url answers for this session
    const probe = new URL(info.url); probe.pathname = "/listener"; // keeps a --host URL's ?t= token
    const r = await fetch(probe, { signal: AbortSignal.timeout(2000) });
    return r.ok && (await r.json()).session === session ? info : null;
  } catch { return null; }
}
// Start the same server as a detached child with its output in serve.log and no inherited
// pipes. windowsHide: no console window on Windows. detached: its own process group
// (POSIX: a new session, so a closing terminal's SIGHUP does not reach it). Returns the
// child and a probe for why it is gone (signal, "exit N", or a spawn error).
function spawnDetachedServer(log) {
  const out = fs.openSync(log, "w");
  const child = spawn(process.execPath, [SELF, ...process.argv.slice(2).filter((a) => a !== "--detach")],
    { detached: true, stdio: ["ignore", out, out], windowsHide: true });
  fs.closeSync(out);
  let exited = null;
  child.on("exit", (code, signal) => { exited = signal || `exit ${code}`; });
  child.on("error", (e) => { exited = e.message; });
  return { child, hasExited: () => exited };
}
// The server records its url in server.json once listening; trust the file only once it
// names this child. Anything unreadable or half-written means "not yet".
function readDetachedInfo(serverFile, pid) {
  try {
    const info = JSON.parse(fs.readFileSync(serverFile, "utf8"));
    return info && info.pid === pid && info.url ? info : null;
  } catch { return null; }
}
// One failure line, naming the last serve.log line so the reason is visible without a stack.
function detachFail(log) {
  return (why) => {
    let last = "";
    try { last = oneLine((fs.readFileSync(log, "utf8").trim().split("\n").pop() || "").replace(/^grill: /, "")); } catch { /* no log yet */ }
    die(`serve --detach: ${why}${last ? `: ${last}` : ""}; see ${log}`, 1);
  };
}
// Best-effort kill of the timed-out child; a child that already exited is fine.
function killQuietly(pid) { try { process.kill(pid); } catch { /* already gone */ } }
// Wait for the child to record its url in server.json: poll every 50ms for up to 10s. On
// ready, unref the child so this process can exit and return its info. If the child stops
// first or the deadline passes (kill it then), fail reports the reason and exits.
async function awaitDetachedReady(serverFile, log, child, hasExited) {
  const fail = detachFail(log);
  const deadline = Date.now() + 10_000;
  for (;;) {
    const info = readDetachedInfo(serverFile, child.pid);
    if (info) { child.unref(); return info; }
    if (hasExited()) return fail(`the server stopped before it was ready (${hasExited()})`);
    if (Date.now() > deadline) { killQuietly(child.pid); return fail("the server did not start within 10s"); }
    await sleep(50);
  }
}
async function serveDetached(session) {
  const serverFile = path.join(session, "server.json");
  const log = path.join(session, "serve.log");
  const running = await runningServer(session);
  if (running) return print({ type: "ready", url: running.url, session, ...(running.lanUrl ? { lanUrl: running.lanUrl } : {}), pid: running.pid, log, already: true });
  const { child, hasExited } = spawnDetachedServer(log);
  const info = await awaitDetachedReady(serverFile, log, child, hasExited);
  return print({ type: "ready", url: info.url, session, ...(info.lanUrl ? { lanUrl: info.lanUrl } : {}), pid: child.pid, log });
}

// ---- wait (blocking, for agents without a Monitor tool) ----
function cmdWait(o) {
  const session = mustSession(o);
  const events = path.join(session, "events.jsonl");
  // No --after: everything already on disk counts as seen, snapshotted here at startup. A send
  // that lands while this process is still booting is therefore waited past rather than
  // returned, which is why wait mode passes --after <agent.handled> explicitly.
  const after = o.after !== undefined && o.after !== true ? Number(o.after) : lastSeq(events);
  const deadline = Date.now() + Number(o.timeout !== undefined && o.timeout !== true ? o.timeout : 480) * 1000;
  // The heartbeat tells the page an agent is listening (see the /listener route). A failed
  // write only costs one beat, so it never stops the wait.
  const listenerFile = path.join(session, "listener.json");
  let beat = 0;
  const tick = () => {
    if (Date.now() - beat >= HEARTBEAT_MS) {
      beat = Date.now();
      try { writeJson(listenerFile, { via: "wait", pid: process.pid, at: new Date().toISOString() }); } catch { /* next beat */ }
    }
    for (const { line, ev } of readEvents(events)) {
      if ((Number(ev.seq) || 0) > after) { process.stdout.write(line + "\n"); process.exit(0); }
    }
    if (Date.now() >= deadline) process.exit(3);
    setTimeout(tick, 250);
  };
  tick();
}

function rememberedPort(serverFile) {
  try { const p = Number(JSON.parse(fs.readFileSync(serverFile, "utf8")).port); return Number.isInteger(p) && p > 0 ? p : 0; } catch { return 0; }
}

// ---- url ----
function alive(pid) { try { process.kill(pid, 0); return true; } catch { return false; } }
function cmdUrl(o) {
  const session = mustSession(o);
  const serverFile = path.join(session, "server.json");
  const deadline = Date.now() + Number(o.timeout !== undefined && o.timeout !== true ? o.timeout : 5) * 1000;
  const tick = () => {
    try {
      const info = JSON.parse(fs.readFileSync(serverFile, "utf8"));
      if (info.url && (!info.pid || alive(info.pid))) {
        process.stdout.write(info.url + "\n");
        if (o.all && info.lanUrl) process.stdout.write(info.lanUrl + "\n");
        process.exit(0);
      }
    } catch { /* not there yet */ }
    if (Date.now() >= deadline) die(`no running server for ${session}`, 1);
    setTimeout(tick, 100);
  };
  tick();
}

// ---- patch (the agent's only way to write state.json) ----
// The agent sends only what changed, so the whole state never passes through its context.
//   null deletes a key, at any level
//   agent, visual: merge one level (visual.thread and visual.queued append)
//   questions: keyed by id. A known id merges one level (its thread appends). An unknown id
//     with a title is a new question, appended with defaults; without a title it is an error.
//   terms: keyed by term; a known term is replaced whole, a new one appended
//   any other key: replaced whole
// Before the merge, the server stamps the times the agent leaves out (see stampTimes).
class PatchError extends Error {}
const bad = (msg) => { throw new PatchError(msg); };
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const oneLine = (s) => String(s).replace(/\s+/g, " ").trim();
const fieldsOf = (p, where) => {
  if (Object.hasOwn(p, "__proto__")) bad(`"__proto__" in ${where} is not a state.json field`);
  return Object.entries(p);
};
// A value written whole carries no null-valued keys: null means "delete" everywhere.
const clean = (v) => (Array.isArray(v) ? v.map(clean)
  : isObj(v) ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== null).map(([k, x]) => [k, clean(x)])) : v);
const newQuestionDefaults = () => ({ status: "open", deps: [], options: [], thread: [], durable: false, updated: false });
const THREAD = ["thread"];
const VISUAL_APPENDS = ["thread", "queued"];

// Agents do not reliably know the current time, so the server stamps every time the patch
// leaves out (or gives as null); an explicit time in the patch always wins:
//   agent.since          when the patch gives agent.status
//   <q>.explore.at       when the patch gives a question's explore
//   visual.at            when the patch changes visual.version
//   visual.drawing.since when the patch gives visual.drawing
//   finished.at          when the patch gives finished
//   at on each appended message in a question's thread or visual.thread
// Returns a stamped copy of the patch; shapes it does not recognise are left for the merge
// and validation to reject.
function stampTimes(p, state, now) {
  const fill = (o, k) => (isObj(o) && o[k] == null ? { ...o, [k]: now } : o);
  const messages = (list) => (Array.isArray(list) ? list.map((m) => fill(m, "at")) : list);
  const out = { ...p };
  if (isObj(out.agent) && out.agent.status != null) out.agent = fill(out.agent, "since");
  if (isObj(out.finished)) out.finished = fill(out.finished, "at");
  if (Array.isArray(out.questions)) {
    out.questions = out.questions.map((q) => {
      if (!isObj(q)) return q;
      const s = { ...q };
      if (isObj(s.explore)) s.explore = fill(s.explore, "at");
      if ("thread" in s) s.thread = messages(s.thread);
      return s;
    });
  }
  if (isObj(out.visual)) {
    let v = { ...out.visual };
    const current = isObj(state) && isObj(state.visual) ? state.visual.version : undefined;
    if (v.version != null && v.version !== current) v = fill(v, "at");
    if (isObj(v.drawing)) v.drawing = fill(v.drawing, "since");
    if ("thread" in v) v.thread = messages(v.thread);
    out.visual = v;
  }
  return out;
}

function appendTo(current, added, where) {
  if (!Array.isArray(added)) bad(`${where} in a patch must be an array of the new entries to append`);
  if (current !== undefined && !Array.isArray(current)) bad(`${where} in state.json is not an array`);
  return [...(current || []), ...added.map(clean)];
}
// One level: each key given replaces that key (null deletes it); keys in `appends` append.
function mergeOne(current, p, where, appends = []) {
  if (!isObj(p)) bad(`${where} in a patch must be an object`);
  const out = isObj(current) ? { ...current } : {};
  for (const [k, v] of fieldsOf(p, where)) {
    if (v === null) delete out[k];
    else if (appends.includes(k)) out[k] = appendTo(out[k], v, `${where}.${k}`);
    else out[k] = clean(v);
  }
  return out;
}
// A patch entry for an id state.json does not know is a new question: it needs round, title,
// and rec, and gets the defaults for everything it leaves out.
function newQuestionFromPatch(qs, p) {
  if (p.title == null) {
    const ids = qs.map((q) => q && q.id).join(", ") || "none yet";
    bad(`no question ${JSON.stringify(p.id)} in state.json (ids: ${ids}); a new question needs round, title, and rec`);
  }
  const missing = ["round", "rec"].filter((k) => p[k] == null);
  if (missing.length) bad(`new question ${p.id} needs ${missing.join(" and ")}`);
  const q = mergeOne({}, p, p.id, THREAD);
  for (const [k, d] of Object.entries(newQuestionDefaults())) if (!(k in q)) q[k] = d;
  return q;
}
function patchQuestions(current, list) {
  if (!Array.isArray(list)) bad("questions in a patch must be an array of entries, each with an id");
  if (!Array.isArray(current)) bad("questions in state.json is not an array");
  const qs = current.slice();
  for (const p of list) {
    if (!isObj(p) || typeof p.id !== "string" || !p.id) bad("every question entry in a patch needs a string id");
    const i = qs.findIndex((q) => isObj(q) && q.id === p.id);
    if (i >= 0) qs[i] = mergeOne(qs[i], p, p.id, THREAD);
    else qs.push(newQuestionFromPatch(qs, p));
  }
  return qs;
}
function patchTerms(current, list) {
  if (!Array.isArray(list)) bad("terms in a patch must be an array of entries, each with a term");
  if (current != null && !Array.isArray(current)) bad("terms in state.json is not an array");
  const ts = (current || []).slice();
  for (const t of list) {
    if (!isObj(t) || typeof t.term !== "string" || !t.term) bad("every term entry in a patch needs a string term");
    const i = ts.findIndex((x) => isObj(x) && x.term === t.term);
    if (i >= 0) ts[i] = clean(t); else ts.push(clean(t));
  }
  return ts;
}
function applyPatch(state, p, now) {
  if (!isObj(p)) bad("the patch must be a JSON object shaped like state.json");
  const out = { ...state };
  for (const [k, v] of fieldsOf(stampTimes(p, state, now), "the patch")) {
    if (v === null) delete out[k];
    else if (k === "agent") out.agent = mergeOne(out.agent, v, "agent");
    else if (k === "visual") out.visual = mergeOne(out.visual, v, "visual", VISUAL_APPENDS);
    else if (k === "questions") out.questions = patchQuestions(out.questions, v);
    else if (k === "terms") out.terms = patchTerms(out.terms, v);
    else out[k] = clean(v);
  }
  return out;
}

// The shape the page and SKILL.md rely on (the schema at the end of SKILL.md). Every field the
// page reads is checked for the type the render uses it as: a list it maps is an array, and text
// it shows is a string. Text goes through String() on the page, which throws on an object whose
// own toString is not a function, so "any value" is not safe there. Optional fields stay optional.
const STATUSES = ["open", "answered", "deferred", "reopened"];
const ANSWER_KINDS = ["accept", "option", "text"];
// Importance levels and option ratings. A grill without `axes` uses these four; a question
// without `level` and an option without `ratings` render as before (no pill, no chips).
const LEVELS = ["skim", "check", "careful", "yours"];
const RATINGS = ["good", "mixed", "poor", "na"];
const DEFAULT_AXES = [{ key: "ux", name: "User experience" }, { key: "correct", name: "Technical correctness" }, { key: "risk", name: "Risk" }, { key: "cost", name: "Cost" }];
function validateState(s) {
  const need = (ok, msg) => { if (!ok) bad(msg); };
  const str = (v) => typeof v === "string";
  const strs = (v) => Array.isArray(v) && v.every(str);
  const bool = (v) => typeof v === "boolean";
  const count = (v) => Number.isInteger(v) && v >= 0;
  const check = (o, k, ok, msg) => { if (k in o) need(ok(o[k]), msg); };
  const texts = (o, keys, where) => { for (const k of keys) check(o, k, str, `${where}.${k} must be a string`); };
  const messages = (list, where) => {
    need(Array.isArray(list), `${where} must be an array`);
    list.forEach((m, i) => need(isObj(m) && (m.who === "user" || m.who === "agent") && str(m.text) && (m.at === undefined || str(m.at)),
      `${where}[${i}] must be {"who":"user"|"agent","text":"…","at":"ISO"}`));
  };
  for (const k of ["topic", "intent", "doc", "project", "created", "note"]) check(s, k, str, `${k} must be a string`);
  if ("finished" in s) {
    need(isObj(s.finished), 'finished must be an object ({"doc","visual","at"})');
    texts(s.finished, ["doc", "visual", "at"], "finished");
  }
  if ("agent" in s) {
    need(isObj(s.agent), "agent must be an object");
    check(s.agent, "status", (v) => v === "waiting" || v === "working", 'agent.status must be "waiting" or "working"');
    check(s.agent, "since", str, "agent.since must be an ISO time string");
    check(s.agent, "handled", count, "agent.handled must be a whole number (the seq of the last handled send)");
  }
  if ("terms" in s) {
    need(Array.isArray(s.terms), "terms must be an array");
    s.terms.forEach((t, i) => {
      need(isObj(t) && str(t.term), `terms[${i}] needs a string term`);
      const w = `term ${JSON.stringify(t.term)}`;
      check(t, "def", str, `${w}: def must be a string`);
      check(t, "avoid", strs, `${w}: avoid must be an array of strings`);
    });
  }
  let axisKeys = DEFAULT_AXES.map((a) => a.key);
  if ("axes" in s) {
    need(Array.isArray(s.axes) && s.axes.length > 0, 'axes must be a non-empty array of {"key","name"}; leave it out (patch null) for the default four');
    const seen = new Set();
    s.axes.forEach((a, i) => {
      need(isObj(a) && str(a.key) && a.key.trim() !== "" && str(a.name) && a.name.trim() !== "", `axes[${i}] must be {"key","name"} with a non-empty string key and name`);
      need(!seen.has(a.key), `axis key ${a.key} appears twice in axes`); seen.add(a.key);
    });
    axisKeys = s.axes.map((a) => a.key);
  }
  need(Array.isArray(s.questions), "questions must be an array");
  const ids = new Set();
  s.questions.forEach((q, i) => {
    need(isObj(q) && str(q.id) && q.id !== "", `questions[${i}] needs a string id`);
    const w = q.id;
    need(!ids.has(w), `question id ${w} appears twice`); ids.add(w);
    need(Number.isFinite(q.round), `${w}.round must be a number`);
    need(str(q.title), `${w}.title must be a string`);
    need(STATUSES.includes(q.status), `${w}.status must be one of ${STATUSES.join("|")}`);
    need(isObj(q.rec), `${w}.rec must be an object ({"option","why"}, {"options","why"} or {"text","why"})`);
    texts(q.rec, ["option", "text", "why"], `${w}.rec`);
    check(q.rec, "options", strs, `${w}.rec.options must be an array of option letters`);
    check(q, "multi", bool, `${w}.multi must be true or false`);
    check(q, "body", str, `${w}.body must be a string`);
    check(q, "deps", strs, `${w}.deps must be an array of question ids`);
    check(q, "options", (v) => Array.isArray(v) && v.every((x) => isObj(x) && str(x.k) && (!("text" in x) || str(x.text))),
      `${w}.options must be an array of {"k","text"} with string k and text`);
    check(q, "level", (v) => LEVELS.includes(v), `${w}.level must be one of ${LEVELS.join("|")}`);
    check(q, "levelReason", str, `${w}.levelReason must be a string`);
    if ("level" in q) need(str(q.levelReason) && q.levelReason.trim() !== "", `${w}.levelReason is required with a level: a short line saying what drove it ("high stakes, close call")`);
    (q.options || []).forEach((o, i) => {
      if (!("ratings" in o)) return;
      const where = `${w}.options[${i}].ratings`;
      // Your call means the axes do not separate the options, so ratings there would be noise.
      need(q.level !== "yours", `${w} is a Your-call question (level "yours"), so its options carry no ratings: drop ${where}`);
      need(isObj(o.ratings), `${where} must be an object from axis key to ${RATINGS.join("|")}`);
      for (const [k, v] of Object.entries(o.ratings)) {
        need(axisKeys.includes(k), `${where}: ${k} is not an axis of this grill (axes: ${axisKeys.join(", ")})`);
        need(RATINGS.includes(v), `${where}.${k} must be one of ${RATINGS.join("|")}`);
      }
    });
    if ("answer" in q) {
      need(isObj(q.answer) && ANSWER_KINDS.includes(q.answer.kind), `${w}.answer.kind must be one of ${ANSWER_KINDS.join("|")}`);
      texts(q.answer, ["option", "text"], `${w}.answer`);
      check(q.answer, "options", strs, `${w}.answer.options must be an array of option letters`);
    }
    if ("explore" in q) {
      const e = q.explore;
      need(isObj(e) && Array.isArray(e.rows), `${w}.explore must be {"at","rows":[…]}`);
      check(e, "at", str, `${w}.explore.at must be an ISO time string`);
      e.rows.forEach((r, i) => {
        const where = `${w}.explore.rows[${i}]`;
        need(isObj(r), `${where} must be {"option","pros":[…],"cons":[…]}`);
        check(r, "option", str, `${where}.option must be a string`);
        for (const k of ["pros", "cons"]) check(r, k, strs, `${where}.${k} must be an array of strings`);
      });
    }
    for (const k of ["durable", "updated"]) check(q, k, bool, `${w}.${k} must be true or false`);
    if ("thread" in q) messages(q.thread, `${w}.thread`);
  });
  if ("visual" in s) {
    const v = s.visual;
    need(isObj(v), "visual must be an object");
    check(v, "kind", (x) => x === "prototype" || x === "diagram", 'visual.kind must be "prototype" or "diagram"');
    check(v, "version", count, "visual.version must be a whole number");
    need("kind" in v && "version" in v, "visual needs kind and version; the first Visualize draw creates it (version 0)");
    check(v, "stale", bool, "visual.stale must be true or false");
    texts(v, ["note", "at"], "visual");
    check(v, "drawing", (x) => isObj(x) && (!("since" in x) || str(x.since)), 'visual.drawing must be {"since":"ISO","seq":N}');
    check(v, "queued", strs, "visual.queued must be an array of strings");
    if ("thread" in v) messages(v.thread, "visual.thread");
  }
}

function validateAxesChange(previous, next) {
  const hasRatings = (s) => Array.isArray(s.questions) && s.questions.some((q) => Array.isArray(q?.options)
    && q.options.some((o) => isObj(o?.ratings) && Object.keys(o.ratings).length > 0));
  if (!hasRatings(previous) || !hasRatings(next)) return;
  const axes = (s) => JSON.stringify((s.axes ?? DEFAULT_AXES).map(({ key, name }) => [key, name]));
  if (axes(previous) !== axes(next)) bad("axes cannot change while ratings remain; choose axes before rating options");
}

// Where the patch text comes from: --file, or stdin when it is piped.
function readPatchText(o) {
  if (o.file !== undefined) {
    if (o.file === true) die("--file needs a path");
    try { return fs.readFileSync(path.resolve(o.file), "utf8"); } catch (e) { die(`cannot read the patch file ${o.file}: ${e.code || oneLine(e.message)}`); }
  }
  // tty.isatty, not process.stdin.isTTY: touching process.stdin creates a stream that makes fd 0
  // non-blocking, and the read below would then fail with EAGAIN if the patch has not arrived yet.
  if (tty.isatty(0)) die("no patch: pipe a JSON patch on stdin or pass --file <path>");
  try { return fs.readFileSync(0, "utf8"); } catch (e) { die(`cannot read the patch from stdin: ${e.code || oneLine(e.message)}`); }
}
function parsePatch(text) {
  if (!text.trim()) die("empty patch: send a JSON object shaped like state.json");
  try { return JSON.parse(text); } catch (e) { die(`the patch is not valid JSON (state.json unchanged): ${oneLine(e.message)}`); }
}
function readStateForPatch(session, file) {
  if (!fs.existsSync(file)) die(`no state.json in ${session}; \`new\` creates it`);
  try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch (e) { die(`state.json in ${session} is not valid JSON, so it was not patched: ${oneLine(e.message)}`); }
}
// Merge, stamp, and validate. Every failure owes the caller one line, never a stack trace:
// an error the merge never expected (a patch nested deep enough to overflow clean, say)
// reports the same way.
function applyValidatedPatch(state, p, now) {
  try { const next = applyPatch(state, p, now); validateState(next); validateAxesChange(state, next); return next; } catch (e) {
    die(e instanceof PatchError ? `patch rejected (state.json unchanged): ${oneLine(e.message)}`
      : `could not apply the patch (state.json unchanged): ${oneLine(e.message)}`);
  }
}
function cmdPatch(o) {
  const session = mustSession(o);
  const file = path.join(session, "state.json");
  const p = parsePatch(readPatchText(o));
  const state = readStateForPatch(session, file);
  const next = applyValidatedPatch(state, p, new Date().toISOString());
  let bytes;
  try { bytes = writeJson(file, next); } catch (e) { die(`could not write state.json: ${e.code || oneLine(e.message)}`, 1); }
  // One short line, never the state itself: keeping the state out of the agent's context is the point.
  const qs = next.questions;
  print({ ok: true, questions: qs.length, open: qs.filter(isOpen).length, handled: Number(next.agent && next.agent.handled) || 0, bytes });
}

const o = parseArgs(process.argv.slice(2));
const cmds = { new: cmdNew, serve: cmdServe, sessions: cmdSessions, pending: cmdPending, wait: cmdWait, url: cmdUrl, patch: cmdPatch };
// own keys only: `toString` and friends are inherited, not subcommands
// serve and serve --detach are async; an unexpected failure still owes the caller one line, not a stack trace.
Promise.resolve((Object.hasOwn(cmds, o._[0] ?? "") ? cmds[o._[0]]
  : () => die("usage: server.mjs new|serve|sessions|pending|wait|url|patch [--session DIR] ..."))(o))
  .catch((e) => die(oneLine(e && e.message ? e.message : e), 1));
