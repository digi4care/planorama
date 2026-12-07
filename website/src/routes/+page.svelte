<script>
  import { onMount } from "svelte";
  import { withToken } from "#lib/token.js";
  import { axesOf, byLevel, fmtMs, hasOptsView, isMulti, isOpen, keyLabel, keysOf, levelOf, recKeys, sameKeys, timeOf } from "#lib/grill-view.js";
  import PageHeader from "#lib/components/PageHeader.svelte";
  import QuestionNav from "#lib/components/QuestionNav.svelte";
  import QuestionCard from "#lib/components/QuestionCard.svelte";
  import VisualPane from "#lib/components/VisualPane.svelte";
  import DiscussionPanel from "#lib/components/DiscussionPanel.svelte";
  import FeedbackPanel from "#lib/components/FeedbackPanel.svelte";
  import PageFooter from "#lib/components/PageFooter.svelte";

  // The page is a local client of the grill server, never a state-file writer.
  //
  // The page orchestrates: it owns the server snapshot S, the local staging state, the
  // poll loop, the send/finish/visualize/explore actions, and the keyboard shortcut, and
  // it passes view data and callbacks down to the focused region components (header, nav,
  // question card, visual pane, discussion/feedback panels, footer). Those components own
  // only their local UI state (popover open flags, intent clamp, element refs and their
  // scroll/reload effects); staging and selection state stay here. A $effect toggles the
  // body class for the visualize view, so Svelte and the pipeline never write the same
  // element. All browser globals are touched only inside functions that run client-side
  // (event handlers, effects, onMount), never during SSR.
  //
  // State lives at component scope as runes. The server snapshot S is replaced
  // wholesale on every poll, so it needs assignment reactivity only ($state.raw);
  // local is deep-mutated all over the pipeline ($state); the client flags follow
  // the same rule. raw/lastOk/storeKey/pollTimer stay plain scratch: nothing renders from them.
  let S = $state.raw(null);
  function fresh() { return { staged: {}, pending: [], drafts: {}, view: "questions", vfeedback: [], subagent: true }; }
  let local = $state(fresh());
  let selected = $state(null), gone = $state(false), confirmFinish = $state(false);
  // Send failure text for #send-why: post() writes it on a failed send; the next poll tick
  // clears it, exactly as renderSend used to overwrite the element with the gating why.
  let sendError = $state("");
  // GET /listener: has an agent shown a sign of life lately? null until known, and an unknown
  // listener counts as listening, so the page never warns on a guess.
  let listener = $state(null);
  // now drives the working timer in the status line. It is re-stamped only on the poll
  // branches that used to call tick(); the former render() branches leave it alone.
  let now = $state(Date.now());
  // Theme starts at the SSR default and is synced from the server-rendered data-theme on mount,
  // so hydration matches the static markup; setTheme writes both the rune and <html data-theme>.
  let theme = $state("system");

  const WORKING_GRACE_MS = 5 * 60 * 1000;
  const DRAW_GRACE_MS = 10 * 60 * 1000; // a background draw older than this is treated as stuck: Regenerate comes back
  const DRAW_STUCK_NOTE = "The draw has run over 10 minutes; regenerate to try again.";
  const GONE_AFTER_MS = 3000;

  // Imperative scratch for the poll loop: last fetched text, last good poll time,
  // localStorage key, timer handle. Nothing renders from these, so they stay plain.
  let raw = null, storeKey = null, lastOk = Date.now(), pollTimer = 0;
  function load() { local = fresh(); try { const v = localStorage.getItem(storeKey); if (v) local = Object.assign(fresh(), JSON.parse(v)); } catch {} }
  function save() { try { localStorage.setItem(storeKey, JSON.stringify(local)); } catch {} }

  // ---- data helpers ----
  const qs = () => (S && Array.isArray(S.questions) ? S.questions : []);
  const byId = (id) => qs().find((q) => q.id === id);
  const curRound = () => qs().reduce((m, q) => Math.max(m, Number(q.round) || 0), 0);
  const rounds = () => { const m = new Map(); for (const q of qs()) { const r = Number(q.round) || 0; if (!m.has(r)) m.set(r, []); m.get(r).push(q); } return [...m.entries()].sort((a, b) => a[0] - b[0]).map(([r, list]) => [r, byLevel(list)]); };
  const firstOpen = () => {
    const all = rounds();
    return all.find(([r]) => r === curRound())?.[1].find(isOpen) || all.flatMap(([, list]) => list).find(isOpen) || qs()[qs().length - 1] || null;
  };
  const axes = () => axesOf(S);
  const locked = () => !!(S && S.finished);
  const visual = () => (S && S.visual && typeof S.visual === "object" ? S.visual : null);
  const hasVisual = () => { const v = visual(); return !!v && (Number(v.version) || 0) >= 1; }; // version 0 = first draw still running, nothing to show
  const drawing = () => { const v = visual(); return v && v.drawing && typeof v.drawing === "object" ? v.drawing : null; };
  const drawStuck = () => { const d = drawing(); return !!d && Date.now() - Date.parse(d.since || 0) > DRAW_GRACE_MS; };
  const activeView = () => (local.view === "visualize" && hasVisual() ? "visualize" : "questions");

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
      if (text !== raw) { raw = text; S = JSON.parse(text); onState(); }
      else if (unheard() === was) now = Date.now();
      sendError = "";
    } catch {
      if (!gone && Date.now() - lastOk > GONE_AFTER_MS) gone = true;
      else now = Date.now();
      sendError = "";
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
  // Send is blocked while the agent works on a send, except past the grace period,
  // when it comes back with an explanation instead of a bare block.
  function workingGate(a) {
    if (a.status !== "working") return null;
    const ms = Date.now() - Date.parse(a.since || 0);
    return ms > WORKING_GRACE_MS
      ? { disabled: false, why: `The agent has been working for ${fmtMs(ms)}; it may not be listening.` }
      : { disabled: true, why: "" };
  }
  // The same grace for a send the agent has not even picked up yet: one event in flight at a time.
  function inFlightGate() {
    const lp = lastPending();
    if (!lp) return null;
    const ms = Date.now() - Date.parse(lp.at || 0);
    return ms > WORKING_GRACE_MS
      ? { disabled: false, why: `Send #${lp.seq} has waited ${fmtMs(ms)} for the agent; it may not be listening.` }
      : { disabled: true, why: "" };
  }
  function sendState(needStaged = true) {
    const a = (S && S.agent) || {};
    if (locked()) return { disabled: true, why: "" };
    if (gone) return { disabled: true, why: "server gone" };
    if (needStaged && !stagedCount()) return { disabled: true, why: "" };
    return workingGate(a) || inFlightGate() || { disabled: false, why: "" };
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

  // ---- header / banner / nav / footer view state (rendered declaratively in the template) ----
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
    if (agentWorking) return ""; // the header renders the spinner + ticking timer instead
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

  // ---- theme: data-theme forces light/dark; "system" follows the OS via light-dark() ----
  const THEMES = ["system", "light", "dark"];
  function setTheme(t) { theme = t; document.documentElement.dataset.theme = t; }
  function cycleTheme() {
    setTheme(THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length]);
    fetch(withToken("/theme"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ theme }) }).catch(() => {});
  }
  // The Visualize button doubles as the view toggle once a visual exists.
  function onVisualize() { if (hasVisual()) { local.view = activeView() === "visualize" ? "questions" : "visualize"; commit(); } else visualize(); }

  // ---- body class for the visualize view ----
  // body.visualize drives the visualize layout in CSS; the effect runs client-side only.
  $effect(() => { document.body.classList.toggle("visualize", activeView() === "visualize"); });

  const regenTitle = () => { const gate = sendState(false); return gate.disabled ? (gate.why || "the agent is busy") : drawStuck() ? DRAW_STUCK_NOTE : ""; };
  // ---- main question card: view model for the QuestionCard component ----
  const selectedQ = $derived(byId(selected));
  const stagedOf = (id) => local.staged[id] || {};
  const draftOf = (id) => local.drafts[id] || {};
  const isAnswerAction = (a) => a.type === "answer";
  const isDeferOrReopen = (a) => a.type === "defer" || a.type === "reopen";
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
  // Discussion panel view state: the thread lists, the explore-table flags and the empty state
  // computed once per render, so the DiscussionPanel template stays a flat list of renders.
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
  // Option clicks stage the answer; a link inside the option text keeps its own click, and a
  // locked (finished) grill stages nothing, exactly as when wireMain attached no handlers.
  function onOptionClick(e, q, k) {
    if (e.target.closest("a") || locked()) return;
    if (isMulti(q)) toggleOption(q, k); else stageAnswer(q.id, { kind: k === (q.rec || {}).option ? "accept" : "option", option: k });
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
  // ---- footer view state (rendered declaratively in the PageFooter component) ----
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
  // Flat prop values for the template, so the route markup stays declarative:
  // each conditional lives here once instead of inside component attributes.
  const pageTopic = $derived((S && S.topic) || "grill");
  const docPath = $derived((S && S.doc) || "");
  const subagentHidden = $derived(!S || locked());
  const showFinish = $derived(!!S && !locked());
  const statusWorking = $derived(agentWorking && !gone);
  const headerTimer = $derived(fmtMs(now - Date.parse(((S && S.agent) || {}).since || 0)));
  const visualDraft = $derived(local.drafts.__visual || {});
  const unstagedNote = $derived(unstagedIds.length ? unstagedText() : "");
  const inVisualView = $derived(activeView() === "visualize");
  const emptyText = $derived(S && qs().length ? "Pick a question on the left." : "No questions yet.");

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
  // Named handlers keep the template declarative; each only forwards to the
  // staging/selection actions above, so state ownership stays on this page.
  const isStaged = (id) => !!local.staged[id];
  const hasPendingNonExplore = (id) => pendingActions(id).some((a) => a.type !== "explore");
  function onSubagentChange(v) { local.subagent = v; commit(); }
  function onSelect(id) { selected = id; }
  function onStageText(id, t) { (local.drafts[id] = local.drafts[id] || {}).free = ""; stageAnswer(id, { kind: "text", text: t }); }
  function onFreeInput(id, v) { (local.drafts[id] = local.drafts[id] || {}).free = v; save(); }
  function onGo(dep) { if (byId(dep)) selected = dep; }
  function onFeedbackInput(v) { (local.drafts.__visual = local.drafts.__visual || {}).thread = v; save(); }
  function onThreadInput(id, v) { (local.drafts[id] = local.drafts[id] || {}).thread = v; save(); }
  function onFinishAsk() { confirmFinish = true; }
  function onFinishCancel() { confirmFinish = false; }
  const onDocKeydown = (e) => {
    if (!((e.metaKey || e.ctrlKey) && e.key === "Enter")) return;
    if (!locked() && stageActiveDraft(document.activeElement, e)) return;
    send();
  };

  onMount(() => {
    // Sync the toggle with the theme the server stamped into <html data-theme>; setTheme writes
    // the same value back, so this never changes what the OS-level CSS sees.
    setTheme(document.documentElement.dataset.theme || "system");
    document.addEventListener("keydown", onDocKeydown);
    poll();

    return () => {
      clearTimeout(pollTimer);
      document.removeEventListener("keydown", onDocKeydown);
    };
  });
</script>

<svelte:head><title>{pageTitle}</title></svelte:head>

<PageHeader
  banner={banner}
  working={agentWorking}
  topic={pageTopic}
  docPath={docPath}
  intentText={intentText}
  levelled={levelled}
  terms={terms}
  sPresent={!!S}
  viz={viz}
  subagentHidden={subagentHidden}
  useSubagent={useSubagent()}
  unheard={unheard()}
  agentDotClass={agentDotClass}
  statusWorking={statusWorking}
  statusTimer={headerTimer}
  agentStatusText={agentStatusText}
  theme={theme}
  onVisualize={onVisualize}
  onSubagentChange={onSubagentChange}
  onCycleTheme={cycleTheme}
/>
<QuestionNav
  S={S}
  rounds={rounds()}
  curRound={curRound()}
  {selected}
  {isStaged}
  {hasPendingNonExplore}
  onSelect={onSelect}
/>
<main id="main">
  {#if selectedQ}
    <QuestionCard
      q={selectedQ}
      vm={mainViewModel(selectedQ)}
      axes={axes()}
      onOptionClick={onOptionClick}
      onExplore={explore}
      onClearStaged={clearStaged}
      onStageText={onStageText}
      onAcceptRec={(q) => stageKeys(q, recKeys(q))}
      onDefer={stageDefer}
      onReopen={stageReopen}
      onFreeInput={onFreeInput}
      onGo={onGo}
    />
  {:else if S || gone}
    <p class="empty">{emptyText}</p>
  {/if}
</main>
<VisualPane
  v={visual()}
  hasVisual={hasVisual()}
  isVisualizing={isVisualizing()}
  locked={locked()}
  regenTitle={regenTitle()}
  onRegenerate={visualize}
/>
<aside id="aside">
  {#if inVisualView}
    <FeedbackPanel
      v={visual()}
      draft={visualDraft}
      vfeedback={local.vfeedback}
      pendFeedback={pendingOfType("visual-feedback")}
      locked={locked()}
      onRemoveFeedback={removeFeedback}
      onFeedbackInput={onFeedbackInput}
      onStageFeedback={stageFeedback}
    />
  {:else if selectedQ}
    <DiscussionPanel
      q={selectedQ}
      vm={discussionVM(selectedQ)}
      onRemoveThread={removeThread}
      onThreadInput={onThreadInput}
      onStageThread={stageThread}
    />
  {/if}
</aside>
<PageFooter
  locked={locked()}
  sendCount={sendCount}
  stagedParts={stagedParts()}
  pending={lastPending()}
  pendingQueued={unheard()}
  unstagedNote={unstagedNote}
  sendLabel={sendLabel}
  sendWhy={sendWhy}
  sendDisabled={sendGate.disabled}
  showFinish={showFinish}
  finishing={isFinishing()}
  confirming={confirmFinish}
  finishDisabled={finishGate.disabled}
  finishReady={finishReady}
  finishTitle={finishTitle}
  onSend={send}
  onFinishAsk={onFinishAsk}
  onFinishNow={finishNow}
  onFinishCancel={onFinishCancel}
/>
