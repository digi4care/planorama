<script lang="ts">
  import { onMount } from "svelte";
  import { withToken } from "#lib/token.js";
  import { axesOf, fmtMs, hasOptsView, isMulti, isOpen, keyLabel, keysOf, levelOf, recKeys, sameKeys, timeOf } from "#lib/grill-view.js";
  import PageHeader from "#lib/components/PageHeader.svelte";
  import QuestionNav from "#lib/components/QuestionNav.svelte";
  import QuestionCard from "#lib/components/QuestionCard.svelte";
  import VisualPane from "#lib/components/VisualPane.svelte";
  import DiscussionPanel from "#lib/components/DiscussionPanel.svelte";
  import FeedbackPanel from "#lib/components/FeedbackPanel.svelte";
  import PageFooter from "#lib/components/PageFooter.svelte";
  import type {
    AgentState,
    Answer,
    AnswerAction,
    Axis,
    Banner,
    DeferAction,
    DiscussionViewModel,
    Draft,
    FinishAction,
    ListenerState,
    LocalState,
    MainViewModel,
    PendingSend,
    Question,
    QuestionAction,
    ReopenAction,
    Round,
    SendAction,
    SendGate,
    SendResponse,
    SendSuccess,
    StagedEntry,
    StateSnapshot,
    Term,
    Theme,
    ThreadAction,
    ThreadMessage,
    ViewMode,
    VisualDrawing,
    VisualState,
    VisualizeControl,
  } from "#lib/grill-types.js";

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
  let S = $state.raw<StateSnapshot | null>(null);
  function fresh(): LocalState {
    return { staged: {}, pending: [], drafts: {}, view: "questions", vfeedback: [], subagent: true };
  }
  let local = $state(fresh());
  let selected = $state<string | null>(null), gone = $state(false), confirmFinish = $state(false);
  // Send failure text for #send-why: post() writes it on a failed send; the next poll tick
  // clears it, exactly as renderSend used to overwrite the element with the gating why.
  let sendError = $state("");
  // GET /listener: has an agent shown a sign of life lately? null until known, and an unknown
  // listener counts as listening, so the page never warns on a guess.
  let listener = $state<ListenerState | null>(null);
  // now drives the working timer in the status line. It is re-stamped only on the poll
  // branches that used to call tick(); the former render() branches leave it alone.
  let now = $state(Date.now());
  // Theme starts at the SSR default and is synced from the server-rendered data-theme on mount,
  // so hydration matches the static markup; setTheme writes both the rune and <html data-theme>.
  let theme = $state<Theme>("system");

  const WORKING_GRACE_MS = 5 * 60 * 1000;
  const DRAW_GRACE_MS = 10 * 60 * 1000; // a background draw older than this is treated as stuck: Regenerate comes back
  const DRAW_STUCK_NOTE = "The draw has run over 10 minutes; regenerate to try again.";
  const GONE_AFTER_MS = 3000;

  // Imperative scratch for the poll loop: last fetched text, last good poll time,
  // localStorage key, timer handle. Nothing renders from these, so they stay plain.
  let raw: string | null = null;
  let storeKey: string | null = null;
  let lastOk = Date.now();
  let pollTimer: ReturnType<typeof setTimeout> | null = null;
  function load(): void {
    if (!storeKey) return;
    local = fresh();
    try {
      const value = localStorage.getItem(storeKey);
      if (value) local = Object.assign(fresh(), JSON.parse(value) as Partial<LocalState>);
    } catch {}
  }
  function save(): void {
    try {
      if (storeKey) localStorage.setItem(storeKey, JSON.stringify(local));
    } catch {}
  }

  // ---- data helpers ----
  const qs = (): Question[] => (S && Array.isArray(S.questions) ? S.questions : []);
  const byId = (id: string | null | undefined): Question | undefined => qs().find((q) => q.id === id);
  const curRound = (): number => qs().reduce((max, q) => Math.max(max, Number(q.round) || 0), 0);
  const rounds = (): Round[] => {
    const groups = new Map<number, Question[]>();
    for (const q of qs()) {
      const round = Number(q.round) || 0;
      const group = groups.get(round);
      if (group) group.push(q);
      else groups.set(round, [q]);
    }
    return [...groups.entries()]
      .sort(([left], [right]) => left - right)
      .map(([round, list]): Round => [round, list]);
  };
  const firstOpen = (): Question | null => {
    const all = rounds();
    return (
      all.find(([round]) => round === curRound())?.[1].find(isOpen) ||
      all.flatMap(([, list]) => list).find(isOpen) ||
      qs()[qs().length - 1] ||
      null
    );
  };
  const axes = (): Axis[] => axesOf(S);
  const locked = (): boolean => !!(S && S.finished);
  const visual = (): VisualState | null =>
    S && S.visual && typeof S.visual === "object" ? S.visual : null;
  const hasVisual = (): boolean => {
    const v = visual();
    return !!v && (Number(v.version) || 0) >= 1;
  }; // version 0 = first draw still running, nothing to show
  const drawing = (): VisualDrawing | null => {
    const v = visual();
    return v && v.drawing && typeof v.drawing === "object" ? v.drawing : null;
  };
  const drawStuck = (): boolean => {
    const d = drawing();
    return !!d && Date.now() - Date.parse(String(d.since || 0)) > DRAW_GRACE_MS;
  };
  const visualViewAvailable = (): boolean => hasVisual();
  const activeView = (): ViewMode =>
    local.view === "visualize" && visualViewAvailable() ? "visualize" : "questions";

  // ---- polling ----
  async function poll(): Promise<void> {
    try {
      const r = await fetch(withToken("/state"), { cache: "no-store" });
      if (!r.ok) throw new Error(String(r.status));
      const text = await r.text();
      lastOk = Date.now();
      if (gone) gone = false;
      const was = unheard();
      listener = await fetch(withToken("/listener"), { cache: "no-store" })
        .then(async (response): Promise<ListenerState | null> =>
          response.ok ? ((await response.json()) as ListenerState) : null,
        )
        .catch(() => null);
      // Every branch below is a former render() or tick() call, and both cleared the send
      // failure text, so sendError clears on all of them. Only the tick() branches re-stamp
      // now: unchanged state+unheard on a good poll, or an error before the gone threshold.
      if (text !== raw) {
        raw = text;
        const next = JSON.parse(text) as StateSnapshot;
        S = next;
        onState(next);
      } else if (unheard() === was) now = Date.now();
      sendError = "";
    } catch {
      if (!gone && Date.now() - lastOk > GONE_AFTER_MS) gone = true;
      else now = Date.now();
      sendError = "";
    }
    pollTimer = setTimeout(poll, 1000);
  }
  function onState(state: StateSnapshot): void {
    const key = "grill:" + (state.project || "") + ":" + (state.created || "");
    if (key !== storeKey) {
      storeKey = key;
      load();
    }
    const handled = Number((state.agent || {}).handled) || 0;
    const still = local.pending.filter((pending) => pending.seq > handled);
    if (still.length !== local.pending.length) {
      local.pending = still;
      save();
      if (!still.length) {
        const current = byId(selected);
        if (!current || !isOpen(current)) selected = (firstOpen() || {}).id || selected;
      }
    }
    if (!selected || !byId(selected)) selected = (firstOpen() || {}).id || null;
  }

  // ---- staging ----
  const st = (id: string): StagedEntry => (local.staged[id] = local.staged[id] || {});
  const prune = (id: string): void => { const s = local.staged[id]; if (s && !s.answer && !s.defer && !s.reopen && !(s.thread && s.thread.length)) delete local.staged[id]; };
  function stageAnswer(id: string, answer: Answer): void { const s = st(id); s.answer = answer; delete s.defer; delete s.reopen; commit(); }
  // Clicking an option of a multi question toggles it in the staged set. The set starts from
  // what is staged, else from the recorded answer, so changing an answer edits it instead of
  // starting over. An emptied set unstages the answer.
  function toggleOption(q: Question, k: string): void {
    const s = local.staged[q.id];
    const base = s && s.answer && s.answer.kind !== "text" ? keysOf(s.answer) : q.status === "answered" && !(s && s.answer) ? keysOf(q.answer) : [];
    const next = base.includes(k) ? base.filter((x) => x !== k) : base.concat(k);
    if (!next.length) return clearStaged(q.id);
    stageKeys(q, next);
  }
  function stageKeys(q: Question, keys: string[]): void {
    const order = (q.options || []).map((o) => o.k);
    const sorted = keys.slice().sort((a, b) => order.indexOf(a) - order.indexOf(b));
    stageAnswer(q.id, { kind: sameKeys(sorted, recKeys(q)) ? "accept" : "option", options: sorted });
  }
  function stageThread(id: string, text: string): void { const s = st(id); s.thread = s.thread || []; s.thread.push(text); if (local.drafts[id]) delete local.drafts[id].thread; commit(); }
  function stageDefer(id: string): void { const s = st(id); s.defer = true; delete s.answer; delete s.reopen; commit(); }
  function stageReopen(id: string): void { const s = st(id); s.reopen = true; delete s.answer; delete s.defer; commit(); }
  function clearStaged(id: string): void { const s = local.staged[id]; if (s) { delete s.answer; delete s.defer; delete s.reopen; prune(id); } commit(); }
  function removeThread(id: string, i: number): void { const s = local.staged[id]; if (s && s.thread) { s.thread.splice(i, 1); prune(id); } commit(); }
  function commit(): void { save(); }
  // ---- pending: sent, not yet recorded by the agent (agent.handled < seq) ----
  const pendingActions = (id: string): QuestionAction[] =>
    local.pending.flatMap((pending) =>
      pending.actions.filter((action): action is QuestionAction => "q" in action && action.q === id),
    );
  const lastPending = (): PendingSend | null => local.pending[local.pending.length - 1] || null;
  const isExploring = (id: string): boolean => pendingActions(id).some((action) => action.type === "explore");
  function pendingOfType<Type extends SendAction["type"]>(
    type: Type,
  ): Array<Extract<SendAction, { type: Type }>> {
    return local.pending.flatMap((pending) =>
      pending.actions.filter(
        (action): action is Extract<SendAction, { type: Type }> => action.type === type,
      ),
    );
  }
  const isVisualizing = (): boolean => pendingOfType("visualize").length > 0 || (!!drawing() && !drawStuck());
  // Every draw request says whether the agent should hand the drawing to a subagent (the default,
  // which keeps the markup out of the interview's context) or draw it inline, which is faster once
  // the grilling is done.
  const useSubagent = (): boolean => local.subagent !== false;
  const isFinishing = (): boolean => pendingOfType("finish").length > 0;
  const allSettled = (): boolean => qs().length > 0 && !qs().some(isOpen);
  // No agent is listening: sends are still accepted, but only queue until one resumes. Not shown
  // while the agent works, since it is busy with a send then rather than waiting for the next.
  const unheard = (): boolean =>
    !!S && !S.finished && !gone && !!listener && listener.listening === false && (S.agent || {}).status !== "working";
  function explicitStagedCount(): number {
    let n = local.vfeedback.length;
    for (const s of Object.values(local.staged)) n += (s.answer ? 1 : 0) + (s.defer ? 1 : 0) + (s.reopen ? 1 : 0) + (s.thread ? s.thread.length : 0);
    return n;
  }
  function stagedCount(): number {
    return explicitStagedCount() + typedNotes().length;
  }
  // Text typed in a discussion or feedback box but never added used to be left behind by Send
  // without a word (#32). A note commits you to nothing, so it now goes with the send as if
  // added: typedNotes lists every such box, on any question, and carryTyped stages them. A typed
  // free-text answer is different: it would answer the question, so it is never carried;
  // typedAnswers names those so the footer can say they will not be sent.
  const typed = (draft: Draft | undefined, key: "thread" | "free"): string =>
    draft && typeof draft[key] === "string" ? draft[key].trim() : "";
  const typedNotes = (): Array<{ id: string; text: string }> =>
    Object.entries(local.drafts)
      .filter(([id, draft]) => typed(draft, "thread") && (id === "__visual" ? hasVisual() : !!byId(id)))
      .map(([id, draft]) => ({ id, text: typed(draft, "thread") }));
  const typedAnswers = (): string[] =>
    Object.entries(local.drafts)
      .filter(([id, draft]) => id !== "__visual" && typed(draft, "free") && byId(id))
      .map(([id]) => id);
  function carryTyped(): void {
    for (const { id, text } of typedNotes()) {
      if (id === "__visual") local.vfeedback.push(text); else { const s = st(id); s.thread = s.thread || []; s.thread.push(text); }
      delete local.drafts[id].thread;
    }
    commit();
  }
  function stageFeedback(text: string): void { local.vfeedback.push(text); if (local.drafts.__visual) delete local.drafts.__visual.thread; commit(); }
  function removeFeedback(i: number): void { local.vfeedback.splice(i, 1); commit(); }
  function stagedQuestionActions(q: string, staged: StagedEntry): QuestionAction[] {
    const actions: QuestionAction[] = [];
    if (staged.reopen) actions.push({ q, type: "reopen" });
    if (staged.defer) actions.push({ q, type: "defer" });
    if (staged.answer) {
      const action: AnswerAction = { q, type: "answer", kind: staged.answer.kind };
      if (staged.answer.option) action.option = staged.answer.option;
      if (staged.answer.options) action.options = staged.answer.options;
      if (staged.answer.text) action.text = staged.answer.text;
      actions.push(action);
    }
    for (const text of staged.thread || []) actions.push({ q, type: "thread", text });
    return actions;
  }
  function buildActions(): SendAction[] {
    const actions: SendAction[] = [];
    for (const [id, staged] of Object.entries(local.staged)) actions.push(...stagedQuestionActions(id, staged));
    for (const text of local.vfeedback) actions.push({ type: "visual-feedback", text, subagent: useSubagent() });
    return actions;
  }
  // Send is blocked while the agent works on a send, except past the grace period,
  // when it comes back with an explanation instead of a bare block.
  function workingGate(agent: AgentState): SendGate | null {
    if (agent.status !== "working") return null;
    const ms = Date.now() - Date.parse(String(agent.since || 0));
    return ms > WORKING_GRACE_MS
      ? { disabled: false, why: `The agent has been working for ${fmtMs(ms)}; it may not be listening.` }
      : { disabled: true, why: "" };
  }
  // The same grace for a send the agent has not even picked up yet: one event in flight at a time.
  function inFlightGate(): SendGate | null {
    const lp = lastPending();
    if (!lp) return null;
    const ms = Date.now() - Date.parse(String(lp.at || 0));
    return ms > WORKING_GRACE_MS
      ? { disabled: false, why: `Send #${lp.seq} has waited ${fmtMs(ms)} for the agent; it may not be listening.` }
      : { disabled: true, why: "" };
  }
  function sendState(needStaged = true): SendGate {
    const agent = (S && S.agent) || {};
    if (locked()) return { disabled: true, why: "" };
    if (gone) return { disabled: true, why: "server gone" };
    if (needStaged && !stagedCount()) return { disabled: true, why: "" };
    return workingGate(agent) || inFlightGate() || { disabled: false, why: "" };
  }
  async function post(actions: SendAction[]): Promise<SendSuccess | null> {
    let response: Response | null = null;
    let result: SendResponse = { ok: false };
    try {
      response = await fetch(withToken("/send"), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ actions }),
      });
      result = (await response.json().catch(() => ({ ok: false }))) as SendResponse;
    } catch {
      response = null;
    }
    if (!result.ok) sendError = "Send failed. Your staged items are still here.";
    return result.ok ? result : null;
  }
  async function send(): Promise<void> {
    const { disabled } = sendState(); if (disabled) return;
    carryTyped();
    const actions = buildActions();
    const result = await post(actions);
    if (result) { local.pending.push({ seq: result.seq, at: new Date().toISOString(), actions }); local.staged = {}; local.vfeedback = []; confirmFinish = false; commit(); }
  }
  // Finish is not staged: confirming ships everything staged plus the finish action in one event, right away.
  async function finishNow(): Promise<void> {
    if (sendState(false).disabled || isFinishing()) return;
    carryTyped();
    const finishAction: FinishAction = visual()
      ? { type: "finish", subagent: useSubagent() }
      : { type: "finish" };
    const actions = [...buildActions(), finishAction];
    const result = await post(actions);
    if (result) { local.pending.push({ seq: result.seq, at: new Date().toISOString(), actions }); local.staged = {}; local.vfeedback = []; confirmFinish = false; commit(); }
  }
  // Visualize is not staged either: the first click (and Regenerate) is a generate request, like Explore deeper.
  async function visualize(): Promise<void> {
    if (sendState(false).disabled || isVisualizing()) return;
    const actions: SendAction[] = [{ type: "visualize", subagent: useSubagent() }];
    const result = await post(actions);
    if (result) { local.pending.push({ seq: result.seq, at: new Date().toISOString(), actions }); local.view = "visualize"; commit(); }
  }
  // Explore deeper skips staging: one click, one event, so the table is on its way at once.
  async function explore(id: string): Promise<void> {
    if (sendState(false).disabled || isExploring(id)) return;
    const actions: SendAction[] = [{ q: id, type: "explore" }];
    const result = await post(actions);
    if (result) { local.pending.push({ seq: result.seq, at: new Date().toISOString(), actions }); commit(); }
  }

  // ---- header / banner / nav / footer view state (rendered declaratively in the template) ----
  const intentText: string = $derived(S && typeof S.intent === "string" ? S.intent.trim() : "");
  const terms: Term[] = $derived(S && Array.isArray(S.terms) ? S.terms : []);
  const levelled: boolean = $derived(qs().some(levelOf));
  const projectLabel: string = $derived.by((): string => {
    const segments = String(S?.project || "").split(/[\\/]/).filter(Boolean);
    if (segments.length >= 2) return `${segments[segments.length - 1]} — ${segments[segments.length - 2]}`;
    return segments[0] || "";
  });
  const pageTitle: string = $derived.by((): string => {
    const baseTitle = !S ? "grill" : intentText ? "grill · " + (S.topic || "") + " — " + intentText.slice(0, 80) : "grill · " + (S.topic || "");
    return projectLabel ? `${projectLabel} — ${baseTitle}` : baseTitle;
  });
  const banner: Banner = $derived.by((): Banner => {
    if (S && S.finished) return { cls: "show done", text: `Finished · the design doc was written to ${S.finished.doc || S.doc || "the doc path"}${S.finished.visual ? ", the visual to " + S.finished.visual : ""}${S.finished.at ? " at " + timeOf(S.finished.at) : ""}.` };
    if (gone) return { cls: "show", text: "Server gone. Resume the grill from the terminal; this tab reconnects by itself." };
    return { cls: "", text: "" };
  });
  // working is deliberately independent of gone: the old renderStatus returned early on a lost
  // server without clearing the header's working class, and the dot/text handle gone themselves.
  const agentWorking: boolean = $derived(!!S && !S.finished && (S.agent || {}).status === "working");
  const agentDotClass: string = $derived(gone ? "dot gone" : agentWorking ? "dot working" : !S || S.finished ? "dot" : unheard() ? "dot unheard" : "dot");
  const agentStatusText: string = $derived.by((): string => {
    if (gone) return "server gone";
    if (!S) return "connecting…";
    if (S.finished) return "finished";
    if (agentWorking) return ""; // the header renders the spinner + ticking timer instead
    if (unheard()) return "No agent is listening · sends will queue until it resumes";
    const agent: AgentState = S.agent || {};
    return `Agent waiting for you${agent.since ? " · since " + timeOf(agent.since) : ""}${agent.handled ? " · handled #" + agent.handled : ""}`;
  });
  // The Visualize button before the first state stays hidden, as the static placeholder had it.
  const viz: VisualizeControl = $derived.by((): VisualizeControl => {
    if (!S) return { hidden: true, disabled: false, title: "", label: "Visualize", spin: false };
    if (hasVisual()) return { hidden: false, disabled: false, title: activeView() === "visualize" ? "Show questions" : "Show visual", label: "Visualize", spin: false };
    if (locked()) return { hidden: true, disabled: false, title: "", label: "Visualize", spin: false };
    if (isVisualizing()) return { hidden: false, disabled: true, title: "", label: "Visualizing…", spin: true };
    const gate = sendState(false);
    return { hidden: false, disabled: gate.disabled, title: gate.disabled && gate.why ? gate.why : drawStuck() ? DRAW_STUCK_NOTE : "Draw a prototype or diagram of the design so far", label: "Visualize", spin: false };
  });

  // ---- theme: data-theme forces light/dark; "system" follows the OS via light-dark() ----
  const THEMES: Theme[] = ["system", "light", "dark"];
  function setTheme(value: Theme): void { theme = value; document.documentElement.dataset.theme = value; }
  function cycleTheme(): void {
    setTheme(THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length]);
    fetch(withToken("/theme"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ theme }) }).catch(() => {});
  }
  // The Visualize segment starts the first draw, then keeps the existing view-toggle semantics.
  function onVisualize(): void { if (hasVisual()) { local.view = activeView() === "visualize" ? "questions" : "visualize"; commit(); } else void visualize(); }
  function onQuestions(): void { if (local.view !== "questions") { local.view = "questions"; commit(); } }

  // ---- body class for the visualize view ----
  // body.visualize drives the visualize layout in CSS; the effect runs client-side only.
  $effect(() => { document.body.classList.toggle("visualize", activeView() === "visualize"); });

  const regenTitle = (): string => { const gate = sendState(false); return gate.disabled ? (gate.why || "the agent is busy") : drawStuck() ? DRAW_STUCK_NOTE : ""; };
  // ---- main question card: view model for the QuestionCard component ----
  const selectedQ = $derived(byId(selected));
  const stagedOf = (id: string): StagedEntry => local.staged[id] || {};
  const draftOf = (id: string): Draft => local.drafts[id] || {};
  const isAnswerAction = (action: QuestionAction): action is AnswerAction => action.type === "answer";
  const isDeferOrReopen = (action: QuestionAction): action is DeferAction | ReopenAction => action.type === "defer" || action.type === "reopen";
  function mainViewModel(q: Question): MainViewModel {
    const pend = pendingActions(q.id);
    const lv = levelOf(q);
    const staged = stagedOf(q.id);
    const pendAnswer = pend.filter(isAnswerAction).pop() || null;
    return {
      s: staged,
      d: draftOf(q.id),
      rec: q.rec || {},
      lk: locked(),
      lv,
      // Your call: the agent only has a lean, and the axes do not separate the options, so no chips.
      yours: lv === "yours",
      pend,
      pendAnswer,
      pendBits: pend.filter(isDeferOrReopen).map((action) => action.type),
      exploring: isExploring(q.id),
      gate: sendState(false),
      hasOpts: hasOptsView(q, pendAnswer),
      picked: !!((q.status === "answered" && q.answer) || staged.answer || pendAnswer),
    };
  }
  // Discussion panel view state: the thread lists, the explore-table flags and the empty state
  // computed once per render, so the DiscussionPanel template stays a flat list of renders.
  function discussionVM(q: Question): DiscussionViewModel {
    const staged = stagedOf(q.id);
    const thread: ThreadMessage[] = Array.isArray(q.thread) ? q.thread : [];
    const pendThread = pendingActions(q.id).filter((action): action is ThreadAction => action.type === "thread");
    const stagedThread = staged.thread || [];
    const explore = q.explore && Array.isArray(q.explore.rows) && q.explore.rows.length ? q.explore : null;
    const hasExplore = explore !== null;
    const exploring = isExploring(q.id);
    return {
      d: draftOf(q.id),
      thread,
      pendThread,
      stagedThread,
      explore,
      hasExplore,
      exploring,
      lk: locked(),
      countText: `${thread.length} message${thread.length === 1 ? "" : "s"}`,
      empty: !hasExplore && !exploring && !thread.length && !pendThread.length && !stagedThread.length,
    };
  }
  // Option clicks stage the answer; a link inside the option text keeps its own click, and a
  // locked (finished) grill stages nothing, exactly as when wireMain attached no handlers.
  function onOptionClick(event: MouseEvent, q: Question, key: string): void {
    const target = event.target;
    if ((target instanceof Element && target.closest("a")) || locked()) return;
    if (isMulti(q)) toggleOption(q, key); else stageAnswer(q.id, { kind: key === (q.rec || {}).option ? "accept" : "option", option: key });
  }
  function stagedEntryPart(id: string, staged: StagedEntry): string {
    const bits: string[] = [];
    if (staged.reopen) bits.push("reopen");
    if (staged.defer) bits.push("defer");
    if (staged.answer) bits.push(keysOf(staged.answer).length ? "→ " + keyLabel(staged.answer) : "→ text");
    if (staged.thread && staged.thread.length) bits.push(`+${staged.thread.length} msg`);
    return `${id.toUpperCase()} ${bits.join(" ")}`;
  }
  function stagedParts(): string[] {
    const parts = Object.entries(local.staged).map(([id, staged]) => stagedEntryPart(id, staged));
    if (local.vfeedback.length) parts.push(`visual +${local.vfeedback.length} msg`);
    return parts;
  }
  // ---- footer view state (rendered declaratively in the PageFooter component) ----
  // stagedParts produces plain text; the template escapes it, so no esc() here.
  // sendGate re-derives on every tick (via now) so the working/pending grace transitions and the
  // ticking why text update exactly as renderSend's per-tick recompute did; the finish area only
  // ever re-rendered on renders, so its gate stays on state changes alone.
  const sendGate: SendGate = $derived.by(() => { void now; return sendState(); });
  const sendCount: number = $derived(stagedCount());
  const stagedItemCount: number = $derived(explicitStagedCount());
  const hasTypedNote: boolean = $derived(typedNotes().length > 0);
  const hasUnstagedAnswer: boolean = $derived(typedAnswers().length > 0);
  const sendLabel: string = $derived(sendCount ? `Send ${sendCount} to Agent` : "Send to Agent");
  const finishGate: SendGate = $derived(sendState(false));
  const finishReady: boolean = $derived(allSettled() && ((S && S.agent) || {}).status !== "working" && !lastPending() && !gone);
  const finishTitle: string | undefined = $derived(finishReady ? "Every question is settled. Finish writes the design doc." : finishGate.disabled && finishGate.why ? finishGate.why : undefined);
  const sendWhy: string = $derived.by(() => {
    if (locked()) return "Grill finished. Actions are locked.";
    if (gone) return "Server unavailable. Send and Finish are unavailable.";
    if (sendError) return sendError;
    if (finishGate.why) return finishGate.why;
    if (finishGate.disabled) {
      const reason = agentWorking
        ? "Send and Finish are unavailable while the agent is working."
        : lastPending()
          ? "Send and Finish are unavailable while a previous send is pending."
          : "Send and Finish are unavailable right now.";
      return sendCount ? reason : `${reason} Nothing staged. Stage an item to enable Send.`;
    }
    if (sendGate.why) return sendGate.why;
    if (sendGate.disabled && !sendCount) return "Nothing staged. Stage an item to enable Send.";
    return "";
  });
  // Flat prop values for the template, so the route markup stays declarative:
  // each conditional lives here once instead of inside component attributes.
  const pageTopic: string = $derived((S && S.topic) || "grill");
  const docPath: string = $derived((S && S.doc) || "");
  const subagentHidden: boolean = $derived(!S || locked());
  const showFinish: boolean = $derived(!!S && !locked());
  const statusWorking: boolean = $derived(agentWorking && !gone);
  const headerTimer: string = $derived(fmtMs(now - Date.parse(String(((S && S.agent) || {}).since || 0))));
  const visualDraft: Draft = $derived(local.drafts.__visual || {});
  const feedbackVisual: VisualState | null = $derived(visual());
  const inVisualView: boolean = $derived(activeView() === "visualize");
  const emptyText: string = $derived(S && qs().length ? "Pick a question on the left." : "No questions yet.");

  // First ⌘↩ in a compose box stages the draft so a second press can send it. Returns whether
  // the press was consumed by a compose box; otherwise the keydown falls through to a plain send.
  function stageActiveDraft(act: Element | null, event: KeyboardEvent): boolean {
    if (!(act instanceof HTMLTextAreaElement)) return false;
    const text = act.value.trim();
    if (!text) return false;
    if (act.id === "thread-in") { const q = byId(selected); if (q) { event.preventDefault(); stageThread(q.id, text); return true; } }
    if (act.id === "free") { const q = byId(selected); if (q) { event.preventDefault(); (local.drafts[q.id] = local.drafts[q.id] || {}).free = ""; stageAnswer(q.id, { kind: "text", text }); return true; } }
    if (act.id === "feedback-in") { event.preventDefault(); stageFeedback(text); return true; }
    return false;
  }
  // Named handlers keep the template declarative; each only forwards to the
  // staging/selection actions above, so state ownership stays on this page.
  const isStaged = (id: string): boolean => !!local.staged[id];
  const hasPendingNonExplore = (id: string): boolean => pendingActions(id).some((action) => action.type !== "explore");
  function onSubagentChange(value: boolean): void { local.subagent = value; commit(); }
  function onSelect(id: string): void { selected = id; }
  function onStageText(id: string, text: string): void { (local.drafts[id] = local.drafts[id] || {}).free = ""; stageAnswer(id, { kind: "text", text }); }
  function onFreeInput(id: string, value: string): void { (local.drafts[id] = local.drafts[id] || {}).free = value; save(); }
  function onGo(dependency: string): void { if (byId(dependency)) selected = dependency; }
  function onFeedbackInput(value: string): void { (local.drafts.__visual = local.drafts.__visual || {}).thread = value; save(); }
  function onThreadInput(id: string, value: string): void { (local.drafts[id] = local.drafts[id] || {}).thread = value; save(); }
  function onFinishAsk(): void { confirmFinish = true; }
  function onFinishCancel(): void { confirmFinish = false; }
  const onDocKeydown = (event: KeyboardEvent): void => {
    if (!((event.metaKey || event.ctrlKey) && event.key === "Enter")) return;
    if (!locked() && stageActiveDraft(document.activeElement, event)) return;
    void send();
  };

  onMount(() => {
    // Sync the toggle with the theme the server stamped into <html data-theme>; setTheme writes
    // the same value back, so this never changes what the OS-level CSS sees.
    setTheme((document.documentElement.dataset.theme || "system") as Theme);
    document.addEventListener("keydown", onDocKeydown);
    poll();

    return () => {
      if (pollTimer !== null) clearTimeout(pollTimer);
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
  projectLabel={projectLabel}
  intentText={intentText}
  levelled={levelled}
  terms={terms}
  sPresent={!!S}
  view={activeView()}
  hasVisual={hasVisual()}
  visualVersion={hasVisual() ? Number(visual()?.version) : null}
  stale={!!visual()?.stale}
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
  onQuestions={onQuestions}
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
  drawStuck={drawStuck()}
  stuckNote={drawStuck() ? DRAW_STUCK_NOTE : ""}
  regenDisabled={sendState(false).disabled}
  locked={locked()}
  regenTitle={regenTitle()}
  onRegenerate={visualize}
/>
<aside id="aside">
  {#if inVisualView}
    {#if feedbackVisual}
      <FeedbackPanel
        v={feedbackVisual}
        draft={visualDraft}
        vfeedback={local.vfeedback}
        pendFeedback={pendingOfType("visual-feedback")}
        locked={locked()}
        onRemoveFeedback={removeFeedback}
        onFeedbackInput={onFeedbackInput}
        onStageFeedback={stageFeedback}
      />
    {/if}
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
  stagedCount={stagedItemCount}
  stagedParts={stagedParts()}
  hasTypedNote={hasTypedNote}
  pending={lastPending()}
  pendingQueued={unheard()}
  hasUnstagedAnswer={hasUnstagedAnswer}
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
