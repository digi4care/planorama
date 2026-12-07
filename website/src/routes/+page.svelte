<script>
  import { onMount } from "svelte";
  import { md } from "#lib/markdown.js";

  // The page is a local client of the grill server, never a state-file writer.
  //
  // Banner, header (topic, intent, terms/levels popovers, Visualize/subagent control, status,
  // theme), question navigation, the main question card, the visual pane, the discussion and
  // visual-feedback asides and the footer (staged list, send, finish) are declarative Svelte:
  // they render from the runes and deriveds below, and their events are template bindings.
  // A $effect toggles the body class for the visualize view, so Svelte and the pipeline never
  // write the same element. All browser globals are touched only inside functions
  // that run client-side (event handlers, effects, onMount), never during SSR.
  //
  // State lives at component scope as runes. The server snapshot S is replaced
  // wholesale on every poll, so it needs assignment reactivity only ($state.raw);
  // local is deep-mutated all over the pipeline ($state); the client flags follow
  // the same rule. raw/lastOk/storeKey/pollTimer stay plain scratch: nothing renders from them.
  let S = $state.raw(null);
  function fresh() { return { staged: {}, pending: [], drafts: {}, view: "questions", vfeedback: [], subagent: true }; }
  let local = $state(fresh());
  let selected = $state(null), gone = $state(false), confirmFinish = $state(false), intentOpen = $state(false);
  // Send failure text for #send-why: post() writes it on a failed send; the next poll tick
  // clears it, exactly as renderSend used to overwrite the element with the gating why.
  let sendError = $state("");
  // Terms and levels popovers: mutually exclusive, closed by an outside click (see onMount).
  let termsOpen = $state(false), levelsOpen = $state(false);
  // GET /listener: has an agent shown a sign of life lately? null until known, and an unknown
  // listener counts as listening, so the page never warns on a guess.
  let listener = $state(null);
  // now drives the working timer in the status line. It is re-stamped only on the poll
  // branches that used to call tick(); the former render() branches leave it alone.
  let now = $state(Date.now());
  // Theme starts at the SSR default and is synced from the server-rendered data-theme on mount,
  // so hydration matches the static markup; setTheme writes both the rune and <html data-theme>.
  let theme = $state("system");
  // Clamp state of the one-line intent: measured after render, like the old renderHeader did.
  let intentClamped = $state(false);
  let intentEl, navEl;

  const WORKING_GRACE_MS = 5 * 60 * 1000;
  const DRAW_GRACE_MS = 10 * 60 * 1000; // a background draw older than this is treated as stuck: Regenerate comes back
  const DRAW_STUCK_NOTE = "The draw has run over 10 minutes; regenerate to try again.";
  const GONE_AFTER_MS = 3000;
  const CHECK = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="10" fill="currentColor"/><path d="M6 10.4l2.6 2.6L14 7.4" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  // LAN mode mints a per-serve token and puts it in the page URL (?t=...). The
  // page carries it on every fetch so a LAN socket that requires it keeps working;
  // on loopback there is no token and the paths stay exactly as before. Read once at
  // component init; during SSR there is no location and no fetch ever happens.
  const LAN_TOKEN = typeof location === "undefined" ? "" : new URLSearchParams(location.search).get("t") || "";
  const withToken = (p) => LAN_TOKEN ? p + (p.includes("?") ? "&" : "?") + "t=" + encodeURIComponent(LAN_TOKEN) : p;

  // Imperative scratch for the poll loop: last fetched text, last good poll time,
  // localStorage key, timer handle. Nothing renders from these, so they stay plain.
  let raw = null, storeKey = null, lastOk = Date.now(), pollTimer = 0;
  function load() { local = fresh(); try { const v = localStorage.getItem(storeKey); if (v) local = Object.assign(fresh(), JSON.parse(v)); } catch {} }
  function save() { try { localStorage.setItem(storeKey, JSON.stringify(local)); } catch {} }

  // ---- data helpers ----
  const qs = () => (S && Array.isArray(S.questions) ? S.questions : []);
  const byId = (id) => qs().find((q) => q.id === id);
  const isOpen = (q) => q.status === "open" || q.status === "reopened";
  const curRound = () => qs().reduce((m, q) => Math.max(m, Number(q.round) || 0), 0);
  const rounds = () => { const m = new Map(); for (const q of qs()) { const r = Number(q.round) || 0; if (!m.has(r)) m.set(r, []); m.get(r).push(q); } return [...m.entries()].sort((a, b) => a[0] - b[0]).map(([r, list]) => [r, byLevel(list)]); };
  const firstOpen = () => {
    const all = rounds();
    return all.find(([r]) => r === curRound())?.[1].find(isOpen) || all.flatMap(([, list]) => list).find(isOpen) || qs()[qs().length - 1] || null;
  };
  // Importance levels: how much attention a question deserves. Within a round the list sorts where
  // your judgment matters first; a question with no level sorts with Check, and a round with no
  // levels at all keeps its order, so an older session looks exactly as it did.
  const LEVEL_NAMES = { careful: "Decide carefully", yours: "Your call", check: "Check", skim: "Skim" };
  const LEVEL_RANK = { careful: 0, yours: 1, check: 2, skim: 3 };
  const levelOf = (q) => (q && typeof q.level === "string" && Object.hasOwn(LEVEL_NAMES, q.level) ? q.level : null);
  const byLevel = (list) => (!list.some(levelOf) ? list
    : list.slice().sort((a, b) => LEVEL_RANK[levelOf(a) || "check"] - LEVEL_RANK[levelOf(b) || "check"] || String(a.id).localeCompare(String(b.id), undefined, { numeric: true })));
  // Ratings: each option scored good|mixed|poor|na on the grill's axes (these four unless the agent
  // replaced them at the start). One chip per rated axis, in axis order; "na" and unrated axes show none.
  const DEFAULT_AXES = [{ key: "ux", name: "User experience" }, { key: "correct", name: "Technical correctness" }, { key: "risk", name: "Risk" }, { key: "cost", name: "Cost" }];
  const axes = () => (S && Array.isArray(S.axes) && S.axes.length ? S.axes.filter((a) => a && typeof a.key === "string") : DEFAULT_AXES);
  const RATING_CLASS = { good: "g", mixed: "x", poor: "p" };
  // One chip per rated axis, in axis order; "na" and unrated axes show none. The template
  // renders the chips and their .chips wrapper from this data.
  function ratingChips(o) {
    const r = o && o.ratings && typeof o.ratings === "object" ? o.ratings : null;
    if (!r) return [];
    return axes().filter((a) => typeof r[a.key] === "string" && Object.hasOwn(RATING_CLASS, r[a.key]))
      .map((a) => ({ cls: RATING_CLASS[r[a.key]], name: a.name, rating: r[a.key] }));
  }
  const locked = () => !!(S && S.finished);
  const visual = () => (S && S.visual && typeof S.visual === "object" ? S.visual : null);
  const hasVisual = () => { const v = visual(); return !!v && (Number(v.version) || 0) >= 1; }; // version 0 = first draw still running, nothing to show
  const visualKind = (v) => (v.kind === "diagram" ? "Diagram" : "Prototype");
  const drawing = () => { const v = visual(); return v && v.drawing && typeof v.drawing === "object" ? v.drawing : null; };
  const drawStuck = () => { const d = drawing(); return !!d && Date.now() - Date.parse(d.since || 0) > DRAW_GRACE_MS; };
  const activeView = () => (local.view === "visualize" && hasVisual() ? "visualize" : "questions");
  // A multi question takes a set of options: rec.options and answer.options. A single one
  // takes rec.option and answer.option. keysOf reads either shape, so callers need not care.
  const isMulti = (q) => !!(q && q.multi);
  const keysOf = (x) => (x && Array.isArray(x.options) ? x.options : x && x.option ? [x.option] : []);
  const recKeys = (q) => keysOf(q && q.rec);
  const sameKeys = (a, b) => a.length === b.length && a.every((k) => b.includes(k));
  const keyLabel = (x) => keysOf(x).join(" + ");
  const listOf = (x) => (Array.isArray(x) ? x : []);
  const timeOf = (iso) => { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); };
  const fmtMs = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`; };

  // ---- polling ----
  async function poll() {
    try {
      const r = await fetch(withToken("/state"), { cache: "no-store" });
      if (!r.ok) throw new Error(String(r.status));
      const text = await r.text();
      lastOk = Date.now();
      if (gone) gone = false;
      const was = unheard();
      listener = await fetch(withToken("/listener"), { cache: "no-store" }).then((x) => (x.ok ? x.json() : null)).catch(() => null);
      // Every branch below is a former render() or tick() call, and both cleared the send
      // failure text, so sendError clears on all of them. Only the tick() branches re-stamp
      // now: unchanged state+unheard on a good poll, or an error before the gone threshold.
      if (text !== raw) { raw = text; S = JSON.parse(text); onState(); sendError = ""; }
      else if (unheard() !== was) sendError = "";
      else { now = Date.now(); sendError = ""; }
    } catch {
      if (!gone && Date.now() - lastOk > GONE_AFTER_MS) { gone = true; sendError = ""; }
      else { now = Date.now(); sendError = ""; }
    }
    pollTimer = setTimeout(poll, 1000);
  }
  function onState() {
    const key = "grill:" + (S.project || "") + ":" + (S.created || "");
    if (key !== storeKey) { storeKey = key; load(); }
    const handled = Number((S.agent || {}).handled) || 0;
    const still = local.pending.filter((p) => p.seq > handled);
    if (still.length !== local.pending.length) {
      local.pending = still; save();
      if (!still.length) { const cur = byId(selected); if (!cur || !isOpen(cur)) selected = (firstOpen() || {}).id || selected; }
    }
    if (!selected || !byId(selected)) selected = (firstOpen() || {}).id || null;
  }

  // ---- staging ----
  const st = (id) => (local.staged[id] = local.staged[id] || {});
  const prune = (id) => { const s = local.staged[id]; if (s && !s.answer && !s.defer && !s.reopen && !(s.thread && s.thread.length)) delete local.staged[id]; };
  function stageAnswer(id, answer) { const s = st(id); s.answer = answer; delete s.defer; delete s.reopen; commit(); }
  // Clicking an option of a multi question toggles it in the staged set. The set starts from
  // what is staged, else from the recorded answer, so changing an answer edits it instead of
  // starting over. An emptied set unstages the answer.
  function toggleOption(q, k) {
    const s = local.staged[q.id];
    const base = s && s.answer && s.answer.kind !== "text" ? keysOf(s.answer) : q.status === "answered" && !(s && s.answer) ? keysOf(q.answer) : [];
    const next = base.includes(k) ? base.filter((x) => x !== k) : base.concat(k);
    if (!next.length) return clearStaged(q.id);
    stageKeys(q, next);
  }
  function stageKeys(q, keys) {
    const order = (q.options || []).map((o) => o.k);
    const sorted = keys.slice().sort((a, b) => order.indexOf(a) - order.indexOf(b));
    stageAnswer(q.id, { kind: sameKeys(sorted, recKeys(q)) ? "accept" : "option", options: sorted });
  }
  function stageThread(id, text) { const s = st(id); s.thread = s.thread || []; s.thread.push(text); if (local.drafts[id]) delete local.drafts[id].thread; commit(); }
  function stageDefer(id) { const s = st(id); s.defer = true; delete s.answer; delete s.reopen; commit(); }
  function stageReopen(id) { const s = st(id); s.reopen = true; delete s.answer; delete s.defer; commit(); }
  function clearStaged(id) { const s = local.staged[id]; if (s) { delete s.answer; delete s.defer; delete s.reopen; prune(id); } commit(); }
  function removeThread(id, i) { const s = local.staged[id]; if (s && s.thread) { s.thread.splice(i, 1); prune(id); } commit(); }
  function commit() { save(); }
  // ---- pending: sent, not yet recorded by the agent (agent.handled < seq) ----
  const pendingActions = (id) => local.pending.flatMap((p) => p.actions.filter((a) => a.q === id));
  const lastPending = () => local.pending[local.pending.length - 1] || null;
  const isExploring = (id) => pendingActions(id).some((a) => a.type === "explore");
  const pendingOfType = (t) => local.pending.flatMap((p) => p.actions.filter((a) => a.type === t));
  const isVisualizing = () => pendingOfType("visualize").length > 0 || (!!drawing() && !drawStuck());
  // Every draw request says whether the agent should hand the drawing to a subagent (the default,
  // which keeps the markup out of the interview's context) or draw it inline, which is faster once
  // the grilling is done.
  const useSubagent = () => local.subagent !== false;
  const isFinishing = () => pendingOfType("finish").length > 0;
  const allSettled = () => qs().length > 0 && !qs().some(isOpen);
  // No agent is listening: sends are still accepted, but only queue until one resumes. Not shown
  // while the agent works, since it is busy with a send then rather than waiting for the next.
  const unheard = () => !!S && !S.finished && !gone && !!listener && listener.listening === false && (S.agent || {}).status !== "working";
  function stagedCount() {
    let n = local.vfeedback.length + typedNotes().length;
    for (const s of Object.values(local.staged)) n += (s.answer ? 1 : 0) + (s.defer ? 1 : 0) + (s.reopen ? 1 : 0) + (s.thread ? s.thread.length : 0);
    return n;
  }
  // Text typed in a discussion or feedback box but never added used to be left behind by Send
  // without a word (#32). A note commits you to nothing, so it now goes with the send as if
  // added: typedNotes lists every such box, on any question, and carryTyped stages them. A typed
  // free-text answer is different: it would answer the question, so it is never carried;
  // typedAnswers names those so the footer can say they will not be sent.
  const typed = (d, k) => (d && typeof d[k] === "string" ? d[k].trim() : "");
  const typedNotes = () => Object.entries(local.drafts).filter(([id, d]) => typed(d, "thread") && (id === "__visual" ? hasVisual() : !!byId(id))).map(([id, d]) => ({ id, text: typed(d, "thread") }));
  const typedAnswers = () => Object.entries(local.drafts).filter(([id, d]) => id !== "__visual" && typed(d, "free") && byId(id)).map(([id]) => id);
  function carryTyped() {
    for (const { id, text } of typedNotes()) {
      if (id === "__visual") local.vfeedback.push(text); else { const s = st(id); s.thread = s.thread || []; s.thread.push(text); }
      delete local.drafts[id].thread;
    }
    commit();
  }
  function stageFeedback(text) { local.vfeedback.push(text); if (local.drafts.__visual) delete local.drafts.__visual.thread; commit(); }
  function removeFeedback(i) { local.vfeedback.splice(i, 1); commit(); }
  function stagedQuestionActions(q, s) {
    const out = [];
    if (s.reopen) out.push({ q, type: "reopen" });
    if (s.defer) out.push({ q, type: "defer" });
    if (s.answer) { const a = { q, type: "answer", kind: s.answer.kind }; if (s.answer.option) a.option = s.answer.option; if (s.answer.options) a.options = s.answer.options; if (s.answer.text) a.text = s.answer.text; out.push(a); }
    for (const t of s.thread || []) out.push({ q, type: "thread", text: t });
    return out;
  }
  function buildActions() {
    const out = [];
    for (const [q, s] of Object.entries(local.staged)) out.push(...stagedQuestionActions(q, s));
    for (const t of local.vfeedback) out.push({ type: "visual-feedback", text: t, subagent: useSubagent() });
    return out;
  }
  function sendState(needStaged = true) {
    const a = (S && S.agent) || {};
    if (locked()) return { disabled: true, why: "" };
    if (gone) return { disabled: true, why: "server gone" };
    if (needStaged && !stagedCount()) return { disabled: true, why: "" };
    if (a.status === "working") {
      const ms = Date.now() - Date.parse(a.since || 0);
      if (!(ms > WORKING_GRACE_MS)) return { disabled: true, why: "" };
      return { disabled: false, why: `The agent has been working for ${fmtMs(ms)}; it may not be listening.` };
    }
    const lp = lastPending();
    if (lp) { // sent, but the agent has not even picked it up yet: one event in flight at a time
      const ms = Date.now() - Date.parse(lp.at || 0);
      if (!(ms > WORKING_GRACE_MS)) return { disabled: true, why: "" };
      return { disabled: false, why: `Send #${lp.seq} has waited ${fmtMs(ms)} for the agent; it may not be listening.` };
    }
    return { disabled: false, why: "" };
  }
  async function post(actions) {
    let r, j = {};
    try { r = await fetch(withToken("/send"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ actions }) }); j = await r.json().catch(() => ({})); } catch { r = null; }
    if (!j.ok) sendError = "Send failed: " + (j.error || (r && r.status) || "no server");
    return j.ok ? j : null;
  }
  async function send() {
    const { disabled } = sendState(); if (disabled) return;
    carryTyped();
    const actions = buildActions();
    const j = await post(actions);
    if (j) { local.pending.push({ seq: j.seq, at: new Date().toISOString(), actions }); local.staged = {}; local.vfeedback = []; confirmFinish = false; commit(); }
  }
  // Finish is not staged: confirming ships everything staged plus the finish action in one event, right away.
  async function finishNow() {
    if (sendState(false).disabled || isFinishing()) return;
    carryTyped();
    const actions = buildActions().concat([visual() ? { type: "finish", subagent: useSubagent() } : { type: "finish" }]);
    const j = await post(actions);
    if (j) { local.pending.push({ seq: j.seq, at: new Date().toISOString(), actions }); local.staged = {}; local.vfeedback = []; confirmFinish = false; commit(); }
  }
  // Visualize is not staged either: the first click (and Regenerate) is a generate request, like Explore deeper.
  async function visualize() {
    if (sendState(false).disabled || isVisualizing()) return;
    const actions = [{ type: "visualize", subagent: useSubagent() }];
    const j = await post(actions);
    if (j) { local.pending.push({ seq: j.seq, at: new Date().toISOString(), actions }); local.view = "visualize"; commit(); }
  }
  // Explore deeper skips staging: one click, one event, so the table is on its way at once.
  async function explore(id) {
    if (sendState(false).disabled || isExploring(id)) return;
    const actions = [{ q: id, type: "explore" }];
    const j = await post(actions);
    if (j) { local.pending.push({ seq: j.seq, at: new Date().toISOString(), actions }); commit(); }
  }

  // ---- header / banner / nav view state (rendered declaratively in the template) ----
  const intentText = $derived(S && typeof S.intent === "string" ? S.intent.trim() : "");
  const terms = $derived(S && Array.isArray(S.terms) ? S.terms : []);
  const levelled = $derived(qs().some(levelOf));
  const pageTitle = $derived(!S ? "grill" : intentText ? "grill · " + (S.topic || "") + " — " + intentText.slice(0, 80) : "grill · " + (S.topic || ""));
  const banner = $derived.by(() => {
    if (S && S.finished) return { cls: "show done", text: `Finished · the design doc was written to ${S.finished.doc || S.doc || "the doc path"}${S.finished.visual ? ", the visual to " + S.finished.visual : ""}${S.finished.at ? " at " + timeOf(S.finished.at) : ""}.` };
    if (gone) return { cls: "show", text: "Server gone. Resume the grill from the terminal; this tab reconnects by itself." };
    return { cls: "", text: "" };
  });
  // working is deliberately independent of gone: the old renderStatus returned early on a lost
  // server without clearing the header's working class, and the dot/text handle gone themselves.
  const agentWorking = $derived(!!S && !S.finished && (S.agent || {}).status === "working");
  const agentDotClass = $derived(gone ? "dot gone" : agentWorking ? "dot working" : !S || S.finished ? "dot" : unheard() ? "dot unheard" : "dot");
  const agentStatusText = $derived.by(() => {
    if (gone) return "server gone";
    if (!S) return "connecting…";
    if (S.finished) return "finished";
    if (agentWorking) return ""; // the template renders the spinner + ticking timer instead
    if (unheard()) return "No agent is listening · sends will queue until it resumes";
    const a = S.agent || {};
    return `Agent waiting for you${a.since ? " · since " + timeOf(a.since) : ""}${a.handled ? " · handled #" + a.handled : ""}`;
  });
  // The Visualize button before the first state stays hidden, as the static placeholder had it.
  const viz = $derived.by(() => {
    if (!S) return { hidden: true, disabled: false, title: "", label: "Visualize", spin: false };
    const v = visual();
    if (hasVisual()) return { hidden: false, disabled: false, title: "", label: activeView() === "visualize" ? "Questions" : `Visual · v${v.version}`, spin: false };
    if (locked()) return { hidden: true, disabled: false, title: "", label: "Visualize", spin: false };
    if (isVisualizing()) return { hidden: false, disabled: true, title: "", label: "Visualizing…", spin: true };
    const gate = sendState(false);
    return { hidden: false, disabled: gate.disabled, title: gate.disabled && gate.why ? gate.why : drawStuck() ? DRAW_STUCK_NOTE : "Draw a prototype or diagram of the design so far", label: "Visualize", spin: false };
  });
  const navItemTitle = (q, lv) => LEVEL_NAMES[lv] + (q.levelReason ? " · " + q.levelReason : "");

  // Re-measure the intent clamp whenever its text or open state changes, as renderHeader did on
  // every render. The base style is already nowrap+hidden, so an unclamped overflow still measures.
  $effect(() => {
    const text = intentText, open = intentOpen;
    intentClamped = !!text && !!intentEl && !open && intentEl.scrollWidth > intentEl.clientWidth;
  });
  // The old renderHeader dropped the open flag when the intent (or the levels) disappeared.
  $effect(() => { if (!intentText) intentOpen = false; });
  $effect(() => { if (!levelled) levelsOpen = false; });
  // Keep the selected nav item in view when the selection or the round list changes, as
  // renderNav did after every render with scrollIntoView({ block: "nearest" }).
  $effect(() => {
    if (!selected || !S) return;
    navEl?.querySelector(".item.selected")?.scrollIntoView({ block: "nearest" });
  });

  // ---- theme: data-theme forces light/dark; "system" follows the OS via light-dark() ----
  const THEMES = ["system", "light", "dark"];
  const THEME_LABELS = { system: "System", light: "Light", dark: "Dark" };
  function setTheme(t) { theme = t; document.documentElement.dataset.theme = t; }
  function cycleTheme() {
    setTheme(THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length]);
    fetch(withToken("/theme"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ theme }) }).catch(() => {});
  }
  // The Visualize button doubles as the view toggle once a visual exists.
  function onVisualize() { if (hasVisual()) { local.view = activeView() === "visualize" ? "questions" : "visualize"; commit(); } else visualize(); }

  // ---- body class for the visualize view, and thread-panel scroll ----
  // body.visualize drives the visualize layout in CSS; the effect runs client-side only.
  $effect(() => { document.body.classList.toggle("visualize", activeView() === "visualize"); });
  // A discussion or feedback panel that could scroll and sat at the bottom stays at the bottom
  // so new messages arrive in view; one now showing another question, the visual's feedback, or
  // a pros and cons table it did not have before starts at the top, as something you have not
  // read yet should. The declarative panel keeps its element (and its scroll position) across
  // unrelated updates, so $effect.pre captures the position before Svelte touches the DOM and
  // the plain $effect restores it after: bottom-follow within BOTTOM_SLACK, mid-thread positions
  // kept, and a threadKey change (question, view, or explore timestamp) resets to the top.
  const BOTTOM_SLACK = 32; // px from the bottom that still counts as following the thread
  const threadKey = () => {
    if (activeView() === "visualize") return "visual";
    const q = byId(selected);
    return "q:" + (selected || "") + (q && q.explore ? "|x" + (q.explore.at || "") : "");
  };
  let msgsEl = $state(null);
  let shownThread = null, preScroll = null;
  $effect.pre(() => {
    // Subscribe to everything the panel renders from, so this runs before each of its updates.
    void S; void selected; void $state.snapshot(local);
    preScroll = msgsEl && { key: shownThread, top: msgsEl.scrollTop, bottom: msgsEl.scrollHeight > msgsEl.clientHeight + BOTTOM_SLACK && msgsEl.scrollHeight - msgsEl.scrollTop - msgsEl.clientHeight <= BOTTOM_SLACK };
  });
  $effect(() => {
    void S; void $state.snapshot(local);
    const el = msgsEl; const key = threadKey();
    shownThread = key;
    if (!el) return;
    if (preScroll && preScroll.key === key) el.scrollTop = preScroll.bottom ? el.scrollHeight : preScroll.top;
    else el.scrollTop = 0;
  });
  // The iframe reloads only on a version bump, exactly as the old dataset.v check did: a
  // background redraw keeps the current frame, and version 0 (first draw still running) never
  // requests a file.
  let frameEl = $state(null), loadedVisual = null;
  $effect(() => {
    const v = visual();
    const ver = v && hasVisual() ? String(v.version) : null;
    if (!frameEl || ver === loadedVisual) return;
    loadedVisual = ver;
    if (ver === null) frameEl.removeAttribute("src"); else frameEl.setAttribute("src", withToken(`/visual?v=${encodeURIComponent(v.version)}`));
  });
  const regenTitle = () => { const gate = sendState(false); return gate.disabled ? (gate.why || "the agent is busy") : drawStuck() ? DRAW_STUCK_NOTE : ""; };
  // ---- main question card: view model for the declarative template ----
  const selectedQ = $derived(byId(selected));
  const stagedOf = (id) => local.staged[id] || {};
  const draftOf = (id) => local.drafts[id] || {};
  const isAnswerAction = (a) => a.type === "answer";
  const isDeferOrReopen = (a) => a.type === "defer" || a.type === "reopen";
  // A recorded free-text answer renders as an extra row under the options, as does one in flight.
  const answeredText = (q) => q.status === "answered" && q.answer && q.answer.kind === "text" && q.answer.text;
  const isTextAnswer = (a) => !!a && a.kind === "text" && !!a.text;
  // The old optsHtml string was truthy when there was any option or a recorded or in-flight
  // text answer; the multi hint and the opts list both keyed off that.
  const hasOptsView = (q, pendAnswer) => (q.options || []).length > 0 || !!answeredText(q) || isTextAnswer(pendAnswer);
  function mainViewModel(q) {
    const pend = pendingActions(q.id);
    const lv = levelOf(q);
    const s = stagedOf(q.id);
    const pendAnswer = pend.filter(isAnswerAction).pop() || null;
    return {
      s,
      d: draftOf(q.id),
      rec: q.rec || {},
      lk: locked(),
      lv,
      // Your call: the agent only has a lean, and the axes do not separate the options, so no chips.
      yours: lv === "yours",
      pend,
      pendAnswer,
      pendBits: pend.filter(isDeferOrReopen).map((a) => a.type),
      exploring: isExploring(q.id),
      gate: sendState(false),
      hasOpts: hasOptsView(q, pendAnswer),
      picked: !!((q.status === "answered" && q.answer) || s.answer || pendAnswer),
    };
  }
  // Discussion aside view state: the thread lists, the explore-table flags and the empty state
  // computed once per render, so the template stays a flat list of renders.
  function discussionVM(q) {
    const s = stagedOf(q.id);
    const thread = Array.isArray(q.thread) ? q.thread : [];
    const pendThread = pendingActions(q.id).filter((a) => a.type === "thread");
    const stagedThread = s.thread || [];
    const hasExplore = !!(q.explore && Array.isArray(q.explore.rows) && q.explore.rows.length);
    const exploring = isExploring(q.id);
    return {
      d: draftOf(q.id),
      thread,
      pendThread,
      stagedThread,
      hasExplore,
      exploring,
      lk: locked(),
      countText: `${thread.length} message${thread.length === 1 ? "" : "s"}`,
      empty: !hasExplore && !exploring && !thread.length && !pendThread.length && !stagedThread.length,
    };
  }
  // Per-option view state for the template. A multi question shows one set at a time: the staged
  // set, else the one in flight, else the recorded one.
  function optionState(o, q, s, pendAnswer) {
    const shadow = isMulti(q) && (s.answer || pendAnswer);
    const staged = keysOf(s.answer).includes(o.k);
    return {
      isRec: recKeys(q).includes(o.k),
      chosen: !shadow && keysOf(q.answer).includes(o.k),
      staged,
      pending: !staged && !(isMulti(q) && s.answer) && keysOf(pendAnswer).includes(o.k),
    };
  }
  // Option clicks stage the answer; a link inside the option text keeps its own click, and a
  // locked (finished) grill stages nothing, exactly as when wireMain attached no handlers.
  function onOptionClick(e, q, k) {
    if (e.target.closest("a") || locked()) return;
    if (isMulti(q)) toggleOption(q, k); else stageAnswer(q.id, { kind: k === (q.rec || {}).option ? "accept" : "option", option: k });
  }
  function stagedLineText(s) {
    if (s.defer) return "Staged: defer this question";
    if (s.reopen) return "Staged: reopen this question";
    if (!s.answer) return "";
    if (s.answer.kind === "accept") return `Staged: accept ${keyLabel(s.answer)}`;
    const keys = keysOf(s.answer);
    return keys.length > 1 ? `Staged: options ${keyLabel(s.answer)}` : keys.length ? `Staged: option ${keyLabel(s.answer)}` : `Staged text: “${s.answer.text}”`;
  }
  function stagedEntryPart(id, s) {
    const bits = [];
    if (s.reopen) bits.push("reopen");
    if (s.defer) bits.push("defer");
    if (s.answer) bits.push(keysOf(s.answer).length ? "→ " + keyLabel(s.answer) : "→ text");
    if (s.thread && s.thread.length) bits.push(`+${s.thread.length} msg`);
    return `${id.toUpperCase()} ${bits.join(" ")}`;
  }
  function stagedParts() {
    const parts = Object.entries(local.staged).map(([id, s]) => stagedEntryPart(id, s));
    if (local.vfeedback.length) parts.push(`visual +${local.vfeedback.length} msg`);
    for (const { id } of typedNotes()) parts.push(`${id === "__visual" ? "visual" : id.toUpperCase()} +1 msg typed`);
    return parts;
  }
  // ---- footer view state (rendered declaratively in the template) ----
  // stagedParts and unstagedIds produce plain text; the template escapes it, so no esc() here.
  // sendGate re-derives on every tick (via now) so the working/pending grace transitions and the
  // ticking why text update exactly as renderSend's per-tick recompute did; the finish area only
  // ever re-rendered on renders, so its gate stays on state changes alone.
  const sendGate = $derived.by(() => { void now; return sendState(); });
  const sendCount = $derived(stagedCount());
  const sendLabel = $derived(sendCount ? `Send ${sendCount} to Agent` : "Send to Agent");
  const sendWhy = $derived(sendError || sendGate.why);
  const finishGate = $derived(sendState(false));
  const finishReady = $derived(allSettled() && ((S && S.agent) || {}).status !== "working" && !lastPending() && !gone);
  const finishTitle = $derived(finishReady ? "Every question is settled. Finish writes the design doc." : finishGate.disabled && finishGate.why ? finishGate.why : undefined);
  const unstagedIds = $derived(typedAnswers().map((id) => id.toUpperCase()));
  // The "typed but not staged" footer warning as one string, so the template stays flat.
  function unstagedText() {
    const many = unstagedIds.length > 1;
    const head = many ? "Typed answers on " + unstagedIds.join(", ") + " are" : "Typed answer on " + unstagedIds[0] + " is";
    return `${head} not staged and will not be sent; press Stage text to include ${many ? "them" : "it"}.`;
  }

  // First ⌘↩ in a compose box stages the draft so a second press can send it. Returns whether
  // the press was consumed by a compose box; otherwise the keydown falls through to a plain send.
  function stageActiveDraft(act, e) {
    const t = act && typeof act.value === "string" ? act.value.trim() : "";
    if (!t) return false;
    if (act.id === "thread-in") { const q = byId(selected); if (q) { e.preventDefault(); stageThread(q.id, t); return true; } }
    if (act.id === "free") { const q = byId(selected); if (q) { e.preventDefault(); (local.drafts[q.id] = local.drafts[q.id] || {}).free = ""; stageAnswer(q.id, { kind: "text", text: t }); return true; } }
    if (act.id === "feedback-in") { e.preventDefault(); stageFeedback(t); return true; }
    return false;
  }
  const onDocKeydown = (e) => {
    if (!((e.metaKey || e.ctrlKey) && e.key === "Enter")) return;
    if (!locked() && stageActiveDraft(document.activeElement, e)) return;
    send();
  };

  onMount(() => {
    // Sync the toggle with the theme the server stamped into <html data-theme>; setTheme writes
    // the same value back, so this never changes what the OS-level CSS sees.
    setTheme(document.documentElement.dataset.theme || "system");
    const onDocClick = (e) => {
      if (!e.target.closest("#terms") && !e.target.closest("#terms-toggle")) termsOpen = false;
      if (!e.target.closest("#levels") && !e.target.closest("#levels-toggle")) levelsOpen = false;
    };
    document.addEventListener("click", onDocClick);
    document.addEventListener("keydown", onDocKeydown);
    poll();

    return () => {
      clearTimeout(pollTimer);
      document.removeEventListener("click", onDocClick);
      document.removeEventListener("keydown", onDocKeydown);
    };
  });
</script>

<svelte:head><title>{pageTitle}</title></svelte:head>

<div id="banner" class={banner.cls}>{banner.text}</div>
<header class:working={agentWorking}>
  {@render topicBlock()}
  {@render intentLine()}
  <button id="levels-toggle" type="button" hidden={!levelled} onclick={() => { termsOpen = false; levelsOpen = !levelsOpen; }}>Levels</button>
  {@render levelsPopover()}
  <button id="terms-toggle" type="button" onclick={() => { levelsOpen = false; termsOpen = !termsOpen; }}>Terms{terms.length ? " · " + terms.length : ""}</button>
  {@render termsPopover()}
  {@render visualizeButton()}
  {@render subagentOpt()}
  {@render agentStatus()}
  {@render themeToggle()}
  <div id="progress"></div>
</header>
<nav id="nav" bind:this={navEl}>
  {@render navContent()}
</nav>
<main id="main">
  {@render mainContent()}
</main>
{@render visualSection()}
<aside id="aside">
  {@render asideContent()}
</aside>
<footer>
  <span class="staged-list" id="staged-list">{@render stagedSummary()}</span>
  <span class="warn" id="send-why">{sendWhy}</span>
  <span class="hint">⌘↩ send</span>
  <span id="finish-area">{@render finishArea()}</span>
  <button class="primary" id="send" type="button" disabled={sendGate.disabled} onclick={send}>{sendLabel}</button>
</footer>

<!-- Template snippets: the declarative pieces of the page, split out of the main markup so each
     stays small. They read the same component state the inline markup did, so behavior and DOM
     are unchanged. -->
{#snippet topicBlock()}
  <h1 id="topic">{S && S.topic || "grill"}</h1>
  <span class="path" id="doc-path">{S && S.doc || ""}</span>
{/snippet}

{#snippet intentLine()}
  <!-- The intent line is click-to-expand, exactly as the old delegated handler had it. -->
  <span id="intent" role="button" tabindex={intentText ? 0 : -1} bind:this={intentEl} class:show={!!intentText} class:open={intentOpen} class:clamped={intentClamped} title={intentText} onclick={() => { if (intentText) intentOpen = !intentOpen; }} onkeydown={(e) => { if (intentText && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); intentOpen = !intentOpen; } }}>{intentText}</span>
{/snippet}

{#snippet mainContent()}
  {#if selectedQ}
    {@render questionCard(selectedQ)}
  {:else if S || gone}
    <p class="empty">{S && qs().length ? "Pick a question on the left." : "No questions yet."}</p>
  {/if}
{/snippet}

{#snippet visualSection()}
  <section id="visual">
    <div id="visual-strip">
      {#if visual()}
        {@const v = visual()}
        {@render visualStrip(v)}
      {/if}
    </div>
    <div id="visual-wait" hidden={!visual() || hasVisual()}><span class="spin"></span>Drawing the first version…</div>
    <iframe id="visual-frame" title="Visual" sandbox="allow-scripts" bind:this={frameEl} hidden={!!visual() && !hasVisual()}></iframe>
  </section>
{/snippet}

{#snippet asideContent()}
  {#if activeView() === "visualize"}
    {@render feedbackAside()}
  {:else if selectedQ}
    {@render discussionAside(selectedQ)}
  {/if}
{/snippet}

{#snippet levelsPopover()}
  <div id="levels" class:show={levelsOpen}><h4>Importance levels</h4>
    <div class="lv-row"><span class="sdot careful lvc-careful"></span><b>Decide carefully</b><span class="d">High stakes and a close call: your judgement changes the outcome.</span></div>
    <div class="lv-row"><span class="sdot yours lvc-yours"></span><b>Your call</b><span class="d">Taste or preference; the agent only has a lean.</span></div>
    <div class="lv-row"><span class="sdot check lvc-check"></span><b>Check</b><span class="d">Stakes are real but the answer is clear: read the why and confirm.</span></div>
    <div class="lv-row"><span class="sdot skim lvc-skim"></span><b>Skim</b><span class="d">Low stakes: accept unless something jumps out.</span></div>
  </div>
{/snippet}

{#snippet termsPopover()}
  <div id="terms" class:show={termsOpen}>
    {#if S}
      {#if terms.length}
        {#each terms as t}
          <div class="term"><b>{t.term}</b> — {@html md(t.def)}{#if t.avoid && t.avoid.length}<div class="avoid">Avoid: {t.avoid.join(", ")}</div>{/if}</div>
        {/each}
      {:else}
        <div class="term" style="color:var(--ink-3)">No terms yet. The agent adds vocabulary here as it settles.</div>
      {/if}
    {/if}
  </div>
{/snippet}

{#snippet visualizeButton()}
  <button id="visualize" type="button" hidden={viz.hidden} disabled={viz.disabled} title={viz.title} onclick={onVisualize}>{#if viz.spin}<span class="spin"></span>Visualizing…{:else}{viz.label}{/if}</button>
{/snippet}

{#snippet subagentOpt()}
  <span id="subagent-opt" hidden={!S || locked()}><input type="checkbox" id="use-subagent" checked={useSubagent()} onchange={(e) => { local.subagent = e.target.checked; commit(); }}><label for="use-subagent">Use subagent</label><button type="button" id="subagent-info" class="info" aria-label="Using subagents frees up your main context for grilling. You can switch this off once you are done grilling to make the visualization build faster." data-tip="Using subagents frees up your main context for grilling. You can switch this off once you are done grilling to make the visualization build faster.">i</button></span>
{/snippet}

{#snippet agentStatus()}
  <span class="status" title={unheard() ? "Sends are saved. The agent picks them up when it listens again (on resume, it replays them in order)." : ""}><span class={agentDotClass} id="agent-dot"></span><span id="agent-status">{#if agentWorking && !gone}<span class="spin"></span> Agent working · {fmtMs(now - Date.parse((S.agent || {}).since || 0))}{:else}{agentStatusText}{/if}</span></span>
{/snippet}

{#snippet themeToggle()}
  <button id="theme-toggle" type="button" data-mode={theme} title="Theme: {theme} — click to change" aria-label="Theme: {theme} — click to change" onclick={cycleTheme}>
    <svg class="i-system" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.3" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 1.7a6.3 6.3 0 0 1 0 12.6z" fill="currentColor"/></svg>
    <svg class="i-light" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="3.2" fill="none" stroke="currentColor" stroke-width="1.5"/><g stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M8 1v1.8M8 13.2V15M1 8h1.8M13.2 8H15M3 3l1.3 1.3M11.7 11.7L13 13M13 3l-1.3 1.3M4.3 11.7L3 13"/></g></svg>
    <svg class="i-dark" viewBox="0 0 16 16" aria-hidden="true"><path d="M13.5 9.5A6 6 0 0 1 6.5 2.5a5.5 5.5 0 1 0 7 7z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>
    <span class="mode-label">{THEME_LABELS[theme]}</span>
  </button>
{/snippet}

{#snippet navContent()}
  {#if !S}
    <div class="empty">Connecting…</div>
  {:else}
    {#if S.note}<div class="note">{S.note}</div>{/if}
    {#if !rounds().length}
      <div class="empty">Waiting for the first round…</div>
    {:else}
      {#each rounds() as [r, list] (r)}
        {@render navRound(r, list)}
      {/each}
    {/if}
  {/if}
{/snippet}

{#snippet navRound(r, list)}
  <div class="round" class:current={r === curRound()}><span>Round {r}{r === curRound() ? " · current" : ""}</span><span>{list.length}</span></div>
  {#each list as q (q.id)}
    {@render navItem(q)}
  {/each}
{/snippet}

{#snippet navItem(q)}
  {@const lv = levelOf(q)}
  <div class="item" role="button" tabindex="0" class:selected={q.id === selected} class:updated={!!q.updated} data-q={q.id} title={lv ? navItemTitle(q, lv) : undefined} onclick={() => { selected = q.id; }} onkeydown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); selected = q.id; } }}><span class="id">{q.id.toUpperCase()}</span><span class="t">{q.title}</span>{#if local.staged[q.id]}<span class="mark staged">staged</span>{:else if pendingActions(q.id).some((a) => a.type !== "explore")}<span class="mark pending"><span class="spin"></span>sent</span>{:else}<span class="mark {q.status}">{#if q.status === "answered"}{@html CHECK}{keyLabel(q.answer) || "text"}{:else}{q.status}{/if}</span>{/if}{#if lv === "careful" || lv === "yours"}<span class="sword lvc-{lv}" class:done={q.status === "answered"}>{LEVEL_NAMES[lv]}</span>{/if}</div>
{/snippet}

{#snippet questionCard(q)}
  {@const vm = mainViewModel(q)}
  {@const stagedLine = stagedLineText(vm.s)}
  <article class="card" class:locked={vm.lk} class:picked={vm.picked}>
    {@render crumb(q)}
    {#if vm.lv}<div class="imp {vm.lv}"><b>{LEVEL_NAMES[vm.lv]}</b>{#if q.levelReason}<span class="why-l">{q.levelReason}</span>{/if}</div>{/if}
    {@render titleRow(q, vm)}
    <p class="body">{@html md(q.body)}</p>
    {#if vm.hasOpts && isMulti(q)}<p class="multi-hint">Pick one or more</p>{/if}
    {@render optsList(q, vm)}
    {@render whyBlock(q, vm)}
    {#if stagedLine}<div class="staged-line">{stagedLine}<button type="button" id="clear-staged" onclick={(e) => { e.preventDefault(); clearStaged(q.id); }}>clear</button></div>{/if}
    {#if vm.pendBits.length}<div class="pending-line"><span class="spin"></span>Sent: {vm.pendBits.join(", ")} this question · waiting for the agent</div>{/if}
    {#if !vm.lk}{@render answerControls(q, vm)}{/if}
  </article>
{/snippet}

{#snippet crumb(q)}
  <div class="crumb">{q.id.toUpperCase()} · round {q.round}{#if q.deps && q.deps.length}<span>after {#each q.deps as dep, i}{i > 0 ? ", " : ""}<button type="button" data-go={dep} onclick={(e) => { e.preventDefault(); if (byId(dep)) selected = dep; }}>{dep.toUpperCase()}</button>{/each}</span>{:else}<span>root</span>{/if}{#if q.updated}<span class="upd">recommendation updated</span>{/if}{#if q.status === "deferred"}<span>deferred</span>{/if}{#if q.status === "reopened"}<span>reopened</span>{/if}</div>
{/snippet}

{#snippet titleRow(q, vm)}
  <div class="title-row"><h2>{q.title}</h2>{#if (q.options || []).length && !vm.lk}<button id="explore" type="button" disabled={vm.exploring || vm.gate.disabled} title={vm.gate.disabled && vm.gate.why ? vm.gate.why : undefined} onclick={() => explore(q.id)}>{#if vm.exploring}<span class="spin"></span> Exploring…{:else}{q.explore ? "Explore again" : "Explore deeper"}{/if}</button>{/if}</div>
{/snippet}

{#snippet optsList(q, vm)}
  {#if vm.hasOpts}<ul class="opts">
    {#each q.options || [] as o (o.k)}
      {@render optionRow(o, q, vm)}
    {/each}
    {#if answeredText(q)}<li class="opt chosen text-answer"><span class="k"></span><span><div class="tag">Your answer</div>{@html md(q.answer.text)}</span><span class="check">{@html CHECK}</span></li>{/if}
    {#if isTextAnswer(vm.pendAnswer)}<li class="opt pending text-answer"><span class="k"></span><span><div class="tag">Your answer · sending</div>{@html md(vm.pendAnswer.text)}</span><span class="check pending"><span class="spin"></span></span></li>{/if}
  </ul>{/if}
{/snippet}

{#snippet optionRow(o, q, vm)}
  {@const os = optionState(o, q, vm.s, vm.pendAnswer)}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <li class="opt" class:rec={os.isRec && !vm.yours} class:lean={os.isRec && vm.yours} class:chosen={os.chosen} class:staged={os.staged} class:pending={os.pending} data-opt={o.k} onclick={(e) => onOptionClick(e, q, o.k)}><span class="k">{o.k}</span><span>{#if os.isRec}<div class="tag">{vm.yours ? "My lean" : "Recommended"}</div>{/if}{@html md(o.text)}{#if !vm.yours}{@const chips = ratingChips(o)}{#if chips.length}<div class="chips">{#each chips as c}<span class="chip {c.cls}" title="{c.name}: {c.rating}">{c.name}</span>{/each}</div>{/if}{/if}</span>{#if os.pending}<span class="check pending"><span class="spin"></span></span>{:else}<span class="check">{@html CHECK}</span>{/if}</li>
{/snippet}

{#snippet whyBlock(q, vm)}
  {#if recKeys(q).length && vm.yours}<p class="why lean"><b>Leaning {keyLabel(vm.rec)}.</b> {@html md(vm.rec.why)}</p><p class="note-taste">This one is yours: the axes do not separate these options, so there are no ratings.</p>{:else if recKeys(q).length}<p class="why"><b>Why {keyLabel(vm.rec)}.</b> {@html md(vm.rec.why)}</p>{:else if vm.rec.text}<p class="why"><b>Suggested.</b> {@html md(vm.rec.text)}{#if vm.rec.why} — {@html md(vm.rec.why)}{/if}</p>{:else if vm.rec.why}<p class="why">{@html md(vm.rec.why)}</p>{/if}
{/snippet}

{#snippet answerControls(q, vm)}
  <div class="answer-row">
    <textarea id="free" placeholder={q.status === "answered" ? "Change your answer, or add nuance…" : (q.options || []).length ? "Free-text answer, if none of the options fit…" : "Your answer…"} value={vm.d.free || ""} oninput={(e) => { (local.drafts[q.id] = local.drafts[q.id] || {}).free = e.target.value; save(); }}></textarea>
    <button id="stage-text" type="button" title="Stage text (⌘↩)" onclick={() => { const t = (vm.d.free || "").trim(); if (t) { (local.drafts[q.id] = local.drafts[q.id] || {}).free = ""; stageAnswer(q.id, { kind: "text", text: t }); } }}>Stage text</button>
  </div>
  <div class="links">{#if isMulti(q) && recKeys(q).length > 1}<button type="button" id="accept-rec" onclick={(e) => { e.preventDefault(); stageKeys(q, recKeys(q)); }}>Accept the recommended {keyLabel(vm.rec)}</button>{/if}{#if isOpen(q)}<button type="button" id="defer" onclick={(e) => { e.preventDefault(); stageDefer(q.id); }}>Defer this question</button>{:else}<button type="button" id="reopen" onclick={(e) => { e.preventDefault(); stageReopen(q.id); }}>Reopen this question</button>{/if}</div>
{/snippet}

{#snippet visualStrip(v)}
  {#if hasVisual()}
    {@render visualReady(v)}
  {:else}
    <span class="kind">{visualKind(v)}</span><span class="ver">first version on its way</span>
  {/if}
{/snippet}

{#snippet visualReady(v)}
  <span class="kind">{visualKind(v)}</span>
  <span class="ver"><b>v{v.version}</b>{v.note ? " · " + v.note : ""}{v.at ? " · " + timeOf(v.at) : ""}</span>
  {#if v.stale}<span id="visual-stale" role="status">Out of date · regenerate to include the latest decisions</span>{/if}
  <span class="right">{#if isVisualizing()}<span class="spin"></span> regenerating…{:else if !locked()}<button type="button" id="regen" title={regenTitle() || undefined} onclick={(e) => { e.preventDefault(); visualize(); }}>Regenerate</button>{/if}</span>
{/snippet}

{#snippet msgRow(m)}
  <div class="msg" class:agent={m.who === "agent"} class:user={m.who !== "agent"}><div class="who">{m.who}{m.at ? " · " + timeOf(m.at) : ""}</div><div class="text">{@html md(m.text)}</div></div>
{/snippet}

{#snippet pendMsgRow(a)}
  <div class="msg user pending"><div class="who"><span class="spin"></span>you · sending</div><div class="text">{@html md(a.text)}</div></div>
{/snippet}

{#snippet stagedMsgRow(t, i, rmAttr, onRemove)}
  <div class="msg user staged"><div class="who">you · staged</div><div class="text">{@html md(t)}</div>{#if !locked()}<button type="button" class="rm" {...{ [rmAttr]: i }} title="Remove" onclick={(e) => { e.preventDefault(); onRemove(i); }}>×</button>{/if}</div>
{/snippet}

{#snippet feedbackAside()}
  {@const v = visual()}
  {@const thread = Array.isArray(v.thread) ? v.thread : []}
  {@const pendFeedback = pendingOfType("visual-feedback")}
  <div class="head"><h3>Visual feedback</h3><div class="sub">{v.kind === "diagram" ? "Diagram" : "Prototype"} · v{v.version}<span class="count">{thread.length} message{thread.length === 1 ? "" : "s"}</span></div></div>
  <div class="msgs" bind:this={msgsEl}>
    {#each thread as m}
      {@render msgRow(m)}
    {/each}
    {#each pendFeedback as a}
      {@render pendMsgRow(a)}
    {/each}
    {#each local.vfeedback as t, i}
      {@render stagedMsgRow(t, i, "data-rmf", removeFeedback)}
    {/each}
    {#if !thread.length && !pendFeedback.length && !local.vfeedback.length}
      <div class="empty-thread">Nothing yet. Say what is wrong or missing in the visual; the agent redraws it on the next send. If a note contradicts an answered question, that question is reopened for you.</div>
    {/if}
  </div>
  {#if !locked()}
    {@const d = local.drafts.__visual || {}}
    <div class="compose"><textarea id="feedback-in" placeholder="Feedback on the visual…" value={d.thread || ""} oninput={(e) => { (local.drafts.__visual = local.drafts.__visual || {}).thread = e.target.value; save(); }}></textarea><button id="stage-feedback" type="button" title="Stage feedback (⌘↩)" onclick={() => { const t = (d.thread || "").trim(); if (t) stageFeedback(t); }}>Add feedback</button></div>
  {/if}
{/snippet}

{#snippet discussionAside(q)}
  {@const vm = discussionVM(q)}
  <div class="head"><h3>Discussion</h3><div class="sub">{q.id.toUpperCase()} · {q.title}<span class="count">{vm.countText}</span></div></div>
  <div class="msgs" bind:this={msgsEl}>
    {#if vm.hasExplore}
      {@render exploreTable(q)}
    {/if}
    {#if vm.exploring}<div class="explore-wait"><span class="spin"></span> Exploring: the agent is writing a pros and cons table for this question.</div>{/if}
    {#each vm.thread as m}
      {@render msgRow(m)}
    {/each}
    {#each vm.pendThread as a}
      {@render pendMsgRow(a)}
    {/each}
    {#each vm.stagedThread as t, i}
      {@render stagedMsgRow(t, i, "data-rm", (idx) => removeThread(q.id, idx))}
    {/each}
    {#if vm.empty}
      <div class="empty-thread">Nothing yet. Ask anything about this question; the agent answers here on the next send.</div>
    {/if}
  </div>
  {#if !vm.lk}
    {@render discussionCompose(q, vm.d)}
  {/if}
{/snippet}

{#snippet exploreTable(q)}
  <div class="explore-head">Pros and cons{q.explore.at ? " · " + timeOf(q.explore.at) : ""}</div>
  <table class="procon"><thead><tr><th></th><th>Pros</th><th>Cons</th></tr></thead><tbody>
    {#each q.explore.rows as r}
      {@render exploreRow(q, r)}
    {/each}
  </tbody></table>
{/snippet}

{#snippet exploreRow(q, r)}
  <tr><td class="k" class:rec={recKeys(q).includes(r.option)}>{r.option}</td><td class="pro"><ul>{#each listOf(r.pros) as x}<li>{@html md(x)}</li>{/each}</ul></td><td class="con"><ul>{#each listOf(r.cons) as x}<li>{@html md(x)}</li>{/each}</ul></td></tr>
{/snippet}

{#snippet discussionCompose(q, d)}
  <div class="compose"><textarea id="thread-in" placeholder="Dig deeper on {q.id.toUpperCase()}…" value={d.thread || ""} oninput={(e) => { (local.drafts[q.id] = local.drafts[q.id] || {}).thread = e.target.value; save(); }}></textarea><button id="stage-thread" type="button" title="Stage message (⌘↩)" onclick={() => { const t = (d.thread || "").trim(); if (t) stageThread(q.id, t); }}>Add to discussion</button></div>
{/snippet}

{#snippet stagedSummary()}
  {#if locked()}This grill is finished.{:else}{@render stagedLine()}{@render unstagedNote()}{/if}
{/snippet}

{#snippet stagedLine()}
  {@const lp = lastPending()}{#if sendCount}<b>{sendCount} staged</b>{" · "}{stagedParts().join(" · ")}{#if lp}{" · "}{/if}{:else if !lp}Nothing staged. Pick an option or write in the discussion.{/if}{#if lp}<span class="sent">{#if unheard()}Sent #{lp.seq} · queued until an agent listens{:else}<span class="spin"></span>Sent #{lp.seq} · waiting for the agent{/if}</span>{/if}
{/snippet}

{#snippet unstagedNote()}
  {#if unstagedIds.length}{" "}<span class="warn" id="unstaged-note">{unstagedText()}</span>{/if}
{/snippet}

{#snippet finishArea()}
  {#if S && !locked()}{#if isFinishing()}<button id="finish" type="button" disabled><span class="spin"></span>Finishing…</button>{:else if confirmFinish}<span class="confirm">Finish this grill? Everything staged goes with it; the agent writes the design doc and stops.{" "}<button id="finish-yes" class="ready" type="button" onclick={finishNow}>Finish grill</button><button id="finish-no" type="button" onclick={() => { confirmFinish = false; }}>Cancel</button></span>{:else}<button id="finish" type="button" class:ready={finishReady} disabled={finishGate.disabled} title={finishTitle} onclick={() => { confirmFinish = true; }}>Finish grill</button>{/if}{/if}
{/snippet}
