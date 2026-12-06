import { a as head, c as html, d as clsx, i as ensure_array_like, n as attributes, p as escape_html, r as derived, s as stringify, t as attr_class, u as attr } from "../../chunks/server2.js";
import "../../chunks/index-server.js";
// src/lib/markdown.js
function esc(s) {
	return String(s ?? "").replace(/[&<>"']/g, (c) => ({
		"&": "&amp;",
		"<": "&lt;",
		">": "&gt;",
		"\"": "&quot;",
		"'": "&#39;"
	})[c]);
}
function formatInline(text) {
	return text.replace(/\*\*(?!\s)([^*]+?)(?<!\s)\*\*/g, (_, b) => `<strong>${b}</strong>`).replace(/(?<!\*)\*(?!\s)([^*]+?)(?<!\s)\*(?!\*)/g, (_, i) => `<em>${i}</em>`).replace(/(^|\W)_([^_]+?)_(\W|$)/g, (_, pre, i, post) => `${pre}<em>${i}</em>${post}`);
}
function md(text) {
	const escaped = esc(text);
	const codes = [];
	const noCode = escaped.replace(/`([^`\n]+?)`/g, (_, code) => {
		codes.push(`<code>${code}</code>`);
		return `\0CODE${codes.length - 1}\0`;
	});
	const links = [];
	return formatInline(noCode.replace(/\[([^\]]+?)\]\(([^)\s]+?)\)/g, (m, label, url) => isSafeUrl(url) ? (() => {
		links.push(`<a href="${url}" target="_blank" rel="noopener noreferrer">${formatInline(label)}</a>`);
		return `\0LINK${links.length - 1}\0`;
	})() : m)).replace(/\0LINK(\d+)\0/g, (m, n) => links[Number(n)] ?? m).replace(/\0CODE(\d+)\0/g, (m, n) => codes[Number(n)] ?? m);
}
function isSafeUrl(url) {
	return /^https?:\/\/[^\s"'<>]+$/.test(url);
}
// src/routes/+page.svelte
function pendMsgRow($$renderer, a) {
	$$renderer.push(`<div class="msg user pending"><div class="who"><span class="spin"></span>you · sending</div><div class="text">${html(md(a.text))}</div></div>`);
}
function _page($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let S = null;
		function fresh() {
			return {
				staged: {},
				pending: [],
				drafts: {},
				view: "questions",
				vfeedback: [],
				subagent: true
			};
		}
		let local = fresh();
		let selected = null;
		let intentOpen = false;
		let termsOpen = false;
		let levelsOpen = false;
		let now = Date.now();
		let theme = "system";
		let intentClamped = false;
		const WORKING_GRACE_MS = 3e5;
		const DRAW_GRACE_MS = 6e5;
		const DRAW_STUCK_NOTE = "The draw has run over 10 minutes; regenerate to try again.";
		const CHECK = "<svg viewBox=\"0 0 20 20\" aria-hidden=\"true\"><circle cx=\"10\" cy=\"10\" r=\"10\" fill=\"currentColor\"/><path d=\"M6 10.4l2.6 2.6L14 7.4\" stroke=\"#fff\" stroke-width=\"2.2\" fill=\"none\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>";
		typeof location === "undefined" || new URLSearchParams(location.search).get("t");
		let storeKey = null;
		function save() {
			try {
				localStorage.setItem(storeKey, JSON.stringify(local));
			} catch {}
		}
		const qs = () => [];
		const byId = (id) => qs().find((q) => q.id === id);
		const isOpen = (q) => q.status === "open" || q.status === "reopened";
		const LEVEL_NAMES = {
			careful: "Decide carefully",
			yours: "Your call",
			check: "Check",
			skim: "Skim"
		};
		const levelOf = (q) => q && typeof q.level === "string" && Object.hasOwn(LEVEL_NAMES, q.level) ? q.level : null;
		const DEFAULT_AXES = [
			{
				key: "ux",
				name: "User experience"
			},
			{
				key: "correct",
				name: "Technical correctness"
			},
			{
				key: "risk",
				name: "Risk"
			},
			{
				key: "cost",
				name: "Cost"
			}
		];
		const axes = () => DEFAULT_AXES;
		const RATING_CLASS = {
			good: "g",
			mixed: "x",
			poor: "p"
		};
		function ratingChips(o) {
			const r = o && o.ratings && typeof o.ratings === "object" ? o.ratings : null;
			if (!r) return [];
			return axes().filter((a) => typeof r[a.key] === "string" && Object.hasOwn(RATING_CLASS, r[a.key])).map((a) => ({
				cls: RATING_CLASS[r[a.key]],
				name: a.name,
				rating: r[a.key]
			}));
		}
		const locked = () => false;
		const visual = () => null;
		const hasVisual = () => {
			const v = visual();
			return !!v && (Number(v.version) || 0) >= 1;
		};
		const visualKind = (v) => v.kind === "diagram" ? "Diagram" : "Prototype";
		const drawing = () => {
			const v = visual();
			return v && v.drawing && typeof v.drawing === "object" ? v.drawing : null;
		};
		const drawStuck = () => {
			const d = drawing();
			return !!d && Date.now() - Date.parse(d.since || 0) > DRAW_GRACE_MS;
		};
		const activeView = () => local.view === "visualize" && hasVisual() ? "visualize" : "questions";
		const isMulti = (q) => !!(q && q.multi);
		const keysOf = (x) => x && Array.isArray(x.options) ? x.options : x && x.option ? [x.option] : [];
		const recKeys = (q) => keysOf(q && q.rec);
		const keyLabel = (x) => keysOf(x).join(" + ");
		const listOf = (x) => Array.isArray(x) ? x : [];
		const timeOf = (iso) => {
			const d = new Date(iso);
			return isNaN(d) ? "" : d.toLocaleTimeString([], {
				hour: "2-digit",
				minute: "2-digit"
			});
		};
		const fmtMs = (ms) => {
			const s = Math.max(0, Math.floor(ms / 1e3));
			return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`;
		};
		const prune = (id) => {
			const s = local.staged[id];
			if (s && !s.answer && !s.defer && !s.reopen && !(s.thread && s.thread.length)) delete local.staged[id];
		};
		function removeThread(id, i) {
			const s = local.staged[id];
			if (s && s.thread) {
				s.thread.splice(i, 1);
				prune(id);
			}
			commit();
		}
		function commit() {
			save();
		}
		const pendingActions = (id) => local.pending.flatMap((p) => p.actions.filter((a) => a.q === id));
		const lastPending = () => local.pending[local.pending.length - 1] || null;
		const isExploring = (id) => pendingActions(id).some((a) => a.type === "explore");
		const pendingOfType = (t) => local.pending.flatMap((p) => p.actions.filter((a) => a.type === t));
		const isVisualizing = () => pendingOfType("visualize").length > 0 || !!drawing() && !drawStuck();
		const useSubagent = () => local.subagent !== false;
		const isFinishing = () => pendingOfType("finish").length > 0;
		const allSettled = () => qs().length > 0 && !qs().some(isOpen);
		const unheard = () => false;
		function stagedCount() {
			let n = local.vfeedback.length + typedNotes().length;
			for (const s of Object.values(local.staged)) n += (s.answer ? 1 : 0) + (s.defer ? 1 : 0) + (s.reopen ? 1 : 0) + (s.thread ? s.thread.length : 0);
			return n;
		}
		const typed = (d, k) => d && typeof d[k] === "string" ? d[k].trim() : "";
		const typedNotes = () => Object.entries(local.drafts).filter(([id, d]) => typed(d, "thread") && (id === "__visual" ? hasVisual() : !!byId(id))).map(([id, d]) => ({
			id,
			text: typed(d, "thread")
		}));
		const typedAnswers = () => Object.entries(local.drafts).filter(([id, d]) => id !== "__visual" && typed(d, "free") && byId(id)).map(([id]) => id);
		function removeFeedback(i) {
			local.vfeedback.splice(i, 1);
			commit();
		}
		function sendState(needStaged = true) {
			const a = {};
			if (locked()) return {
				disabled: true,
				why: ""
			};
			if (needStaged && !stagedCount()) return {
				disabled: true,
				why: ""
			};
			if (a.status === "working") {
				const ms = Date.now() - Date.parse(a.since || 0);
				if (!(ms > WORKING_GRACE_MS)) return {
					disabled: true,
					why: ""
				};
				return {
					disabled: false,
					why: `The agent has been working for ${fmtMs(ms)}; it may not be listening.`
				};
			}
			const lp = lastPending();
			if (lp) {
				const ms = Date.now() - Date.parse(lp.at || 0);
				if (!(ms > WORKING_GRACE_MS)) return {
					disabled: true,
					why: ""
				};
				return {
					disabled: false,
					why: `Send #${lp.seq} has waited ${fmtMs(ms)} for the agent; it may not be listening.`
				};
			}
			return {
				disabled: false,
				why: ""
			};
		}
		const intentText = derived(() => "");
		const terms = derived(() => []);
		const levelled = derived(() => qs().some(levelOf));
		const pageTitle = derived(() => "grill");
		const banner = derived(() => {
			return {
				cls: "",
				text: ""
			};
		});
		const agentWorking = derived(() => false);
		const agentDotClass = derived(() => agentWorking() ? "dot working" : "dot");
		const agentStatusText = derived(() => {
			return "connecting…";
		});
		const viz = derived(() => {
			return {
				hidden: true,
				disabled: false,
				title: "",
				label: "Visualize",
				spin: false
			};
		});
		const THEME_LABELS = {
			system: "System",
			light: "Light",
			dark: "Dark"
		};
		const regenTitle = () => {
			const gate = sendState(false);
			return gate.disabled ? gate.why || "the agent is busy" : drawStuck() ? DRAW_STUCK_NOTE : "";
		};
		const selectedQ = derived(() => byId(selected));
		const stagedOf = (id) => local.staged[id] || {};
		const draftOf = (id) => local.drafts[id] || {};
		const isAnswerAction = (a) => a.type === "answer";
		const isDeferOrReopen = (a) => a.type === "defer" || a.type === "reopen";
		const answeredText = (q) => q.status === "answered" && q.answer && q.answer.kind === "text" && q.answer.text;
		const isTextAnswer = (a) => !!a && a.kind === "text" && !!a.text;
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
				yours: lv === "yours",
				pend,
				pendAnswer,
				pendBits: pend.filter(isDeferOrReopen).map((a) => a.type),
				exploring: isExploring(q.id),
				gate: sendState(false),
				hasOpts: hasOptsView(q, pendAnswer),
				picked: !!(q.status === "answered" && q.answer || s.answer || pendAnswer)
			};
		}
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
				empty: !hasExplore && !exploring && !thread.length && !pendThread.length && !stagedThread.length
			};
		}
		function optionState(o, q, s, pendAnswer) {
			const shadow = isMulti(q) && (s.answer || pendAnswer);
			const staged = keysOf(s.answer).includes(o.k);
			return {
				isRec: recKeys(q).includes(o.k),
				chosen: !shadow && keysOf(q.answer).includes(o.k),
				staged,
				pending: !staged && !(isMulti(q) && s.answer) && keysOf(pendAnswer).includes(o.k)
			};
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
		const sendGate = derived(() => {
			return sendState();
		});
		const sendCount = derived(stagedCount);
		const sendLabel = derived(() => sendCount() ? `Send ${sendCount()} to Agent` : "Send to Agent");
		const sendWhy = derived(() => sendGate().why);
		const finishGate = derived(() => sendState(false));
		const finishReady = derived(() => allSettled() && {}.status !== "working" && !lastPending() && true);
		const finishTitle = derived(() => finishReady() ? "Every question is settled. Finish writes the design doc." : finishGate().disabled && finishGate().why ? finishGate().why : void 0);
		const unstagedIds = derived(() => typedAnswers().map((id) => id.toUpperCase()));
		function unstagedText() {
			const many = unstagedIds().length > 1;
			return `${many ? "Typed answers on " + unstagedIds().join(", ") + " are" : "Typed answer on " + unstagedIds()[0] + " is"} not staged and will not be sent; press Stage text to include ${many ? "them" : "it"}.`;
		}
		function topicBlock($$renderer) {
			$$renderer.push(`<h1 id="topic">${escape_html("grill")}</h1> <span class="path" id="doc-path">${escape_html("")}</span>`);
		}
		function intentLine($$renderer) {
			$$renderer.push(`<span id="intent" role="button"${attr("tabindex", intentText() ? 0 : -1)}${attr("title", intentText())}${attr_class("", void 0, {
				"show": !!intentText(),
				"open": intentOpen,
				"clamped": intentClamped
			})}>${escape_html(intentText())}</span>`);
		}
		function mainContent($$renderer) {
			if (selectedQ()) {
				$$renderer.push("<!--[0-->");
				questionCard($$renderer, selectedQ());
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]-->`);
		}
		function visualSection($$renderer) {
			$$renderer.push(`<section id="visual"><div id="visual-strip">`);
			if (visual()) {
				$$renderer.push("<!--[0-->");
				visualStrip($$renderer, visual());
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></div> <div id="visual-wait"${attr("hidden", !visual() || hasVisual())}><span class="spin"></span>Drawing the first version…</div> <iframe id="visual-frame" title="Visual" sandbox="allow-scripts"${attr("hidden", !!visual() && !hasVisual())}></iframe></section>`);
		}
		function asideContent($$renderer) {
			if (activeView() === "visualize") {
				$$renderer.push("<!--[0-->");
				feedbackAside($$renderer);
			} else if (selectedQ()) {
				$$renderer.push("<!--[1-->");
				discussionAside($$renderer, selectedQ());
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]-->`);
		}
		function levelsPopover($$renderer) {
			$$renderer.push(`<div id="levels"${attr_class("", void 0, { "show": levelsOpen })}><h4>Importance levels</h4> <div class="lv-row"><span class="sdot careful lvc-careful"></span><b>Decide carefully</b><span class="d">High stakes and a close call: your judgement changes the outcome.</span></div> <div class="lv-row"><span class="sdot yours lvc-yours"></span><b>Your call</b><span class="d">Taste or preference; the agent only has a lean.</span></div> <div class="lv-row"><span class="sdot check lvc-check"></span><b>Check</b><span class="d">Stakes are real but the answer is clear: read the why and confirm.</span></div> <div class="lv-row"><span class="sdot skim lvc-skim"></span><b>Skim</b><span class="d">Low stakes: accept unless something jumps out.</span></div></div>`);
		}
		function termsPopover($$renderer) {
			$$renderer.push(`<div id="terms"${attr_class("", void 0, { "show": termsOpen })}>`);
			$$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></div>`);
		}
		function visualizeButton($$renderer) {
			$$renderer.push(`<button id="visualize" type="button"${attr("hidden", viz().hidden)}${attr("disabled", viz().disabled, true)}${attr("title", viz().title)}>`);
			if (viz().spin) $$renderer.push(`<!--[0--><span class="spin"></span>Visualizing…`);
			else $$renderer.push(`<!--[-1-->${escape_html(viz().label)}`);
			$$renderer.push(`<!--]--></button>`);
		}
		function subagentOpt($$renderer) {
			$$renderer.push(`<span id="subagent-opt"${attr("hidden", true)}><input type="checkbox" id="use-subagent"${attr("checked", useSubagent(), true)}/><label for="use-subagent">Use subagent</label><button type="button" id="subagent-info" class="info" aria-label="Using subagents frees up your main context for grilling. You can switch this off once you are done grilling to make the visualization build faster." data-tip="Using subagents frees up your main context for grilling. You can switch this off once you are done grilling to make the visualization build faster.">i</button></span>`);
		}
		function agentStatus($$renderer) {
			$$renderer.push(`<span class="status"${attr("title", unheard() ? "Sends are saved. The agent picks them up when it listens again (on resume, it replays them in order)." : "")}><span${attr_class(clsx(agentDotClass()))} id="agent-dot"></span><span id="agent-status">`);
			if (agentWorking() && true) $$renderer.push(`<!--[0--><span class="spin"></span> Agent working · ${escape_html(fmtMs(now - Date.parse((S.agent || {}).since || 0)))}`);
			else $$renderer.push(`<!--[-1-->${escape_html(agentStatusText())}`);
			$$renderer.push(`<!--]--></span></span>`);
		}
		function themeToggle($$renderer) {
			$$renderer.push(`<button id="theme-toggle" type="button"${attr("data-mode", theme)}${attr("title", `Theme: ${stringify(theme)} — click to change`)}${attr("aria-label", `Theme: ${stringify(theme)} — click to change`)}><svg class="i-system" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.3" fill="none" stroke="currentColor" stroke-width="1.5"></circle><path d="M8 1.7a6.3 6.3 0 0 1 0 12.6z" fill="currentColor"></path></svg> <svg class="i-light" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="3.2" fill="none" stroke="currentColor" stroke-width="1.5"></circle><g stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M8 1v1.8M8 13.2V15M1 8h1.8M13.2 8H15M3 3l1.3 1.3M11.7 11.7L13 13M13 3l-1.3 1.3M4.3 11.7L3 13"></path></g></svg> <svg class="i-dark" viewBox="0 0 16 16" aria-hidden="true"><path d="M13.5 9.5A6 6 0 0 1 6.5 2.5a5.5 5.5 0 1 0 7 7z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"></path></svg> <span class="mode-label">${escape_html(THEME_LABELS[theme])}</span></button>`);
		}
		function navContent($$renderer) {
			$$renderer.push(`<!--[0--><div class="empty">Connecting…</div>`);
			$$renderer.push(`<!--]-->`);
		}
		function questionCard($$renderer, q) {
			const vm = mainViewModel(q);
			const stagedLine = stagedLineText(vm.s);
			$$renderer.push(`<article${attr_class("card", void 0, {
				"locked": vm.lk,
				"picked": vm.picked
			})}>`);
			crumb($$renderer, q);
			$$renderer.push(`<!----> `);
			if (vm.lv) {
				$$renderer.push(`<!--[0--><div${attr_class(`imp ${stringify(vm.lv)}`)}><b>${escape_html(LEVEL_NAMES[vm.lv])}</b>`);
				if (q.levelReason) $$renderer.push(`<!--[0--><span class="why-l">${escape_html(q.levelReason)}</span>`);
				else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--></div>`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			titleRow($$renderer, q, vm);
			$$renderer.push(`<!----> <p class="body">${html(md(q.body))}</p> `);
			if (vm.hasOpts && isMulti(q)) $$renderer.push(`<!--[0--><p class="multi-hint">Pick one or more</p>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			optsList($$renderer, q, vm);
			$$renderer.push(`<!----> `);
			whyBlock($$renderer, q, vm);
			$$renderer.push(`<!----> `);
			if (stagedLine) $$renderer.push(`<!--[0--><div class="staged-line">${escape_html(stagedLine)}<button type="button" id="clear-staged">clear</button></div>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			if (vm.pendBits.length) $$renderer.push(`<!--[0--><div class="pending-line"><span class="spin"></span>Sent: ${escape_html(vm.pendBits.join(", "))} this question · waiting for the agent</div>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			if (!vm.lk) {
				$$renderer.push("<!--[0-->");
				answerControls($$renderer, q, vm);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></article>`);
		}
		function crumb($$renderer, q) {
			$$renderer.push(`<div class="crumb">${escape_html(q.id.toUpperCase())} · round ${escape_html(q.round)}`);
			if (q.deps && q.deps.length) {
				$$renderer.push(`<!--[0--><span>after <!--[-->`);
				const each_array_3 = ensure_array_like(q.deps);
				for (let i = 0, $$length = each_array_3.length; i < $$length; i++) {
					let dep = each_array_3[i];
					$$renderer.push(`<!---->${escape_html(i > 0 ? ", " : "")}<button type="button"${attr("data-go", dep)}>${escape_html(dep.toUpperCase())}</button>`);
				}
				$$renderer.push(`<!--]--></span>`);
			} else $$renderer.push(`<!--[-1--><span>root</span>`);
			$$renderer.push(`<!--]-->`);
			if (q.updated) $$renderer.push(`<!--[0--><span class="upd">recommendation updated</span>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]-->`);
			if (q.status === "deferred") $$renderer.push(`<!--[0--><span>deferred</span>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]-->`);
			if (q.status === "reopened") $$renderer.push(`<!--[0--><span>reopened</span>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></div>`);
		}
		function titleRow($$renderer, q, vm) {
			$$renderer.push(`<div class="title-row"><h2>${escape_html(q.title)}</h2>`);
			if ((q.options || []).length && !vm.lk) {
				$$renderer.push(`<!--[0--><button id="explore" type="button"${attr("disabled", vm.exploring || vm.gate.disabled, true)}${attr("title", vm.gate.disabled && vm.gate.why ? vm.gate.why : void 0)}>`);
				if (vm.exploring) $$renderer.push(`<!--[0--><span class="spin"></span> Exploring…`);
				else $$renderer.push(`<!--[-1-->${escape_html(q.explore ? "Explore again" : "Explore deeper")}`);
				$$renderer.push(`<!--]--></button>`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></div>`);
		}
		function optsList($$renderer, q, vm) {
			if (vm.hasOpts) {
				$$renderer.push(`<!--[0--><ul class="opts"><!--[-->`);
				const each_array_4 = ensure_array_like(q.options || []);
				for (let $$index_4 = 0, $$length = each_array_4.length; $$index_4 < $$length; $$index_4++) optionRow($$renderer, each_array_4[$$index_4], q, vm);
				$$renderer.push(`<!--]--> `);
				if (answeredText(q)) $$renderer.push(`<!--[0--><li class="opt chosen text-answer"><span class="k"></span><span><div class="tag">Your answer</div>${html(md(q.answer.text))}</span><span class="check">${html(CHECK)}</span></li>`);
				else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--> `);
				if (isTextAnswer(vm.pendAnswer)) $$renderer.push(`<!--[0--><li class="opt pending text-answer"><span class="k"></span><span><div class="tag">Your answer · sending</div>${html(md(vm.pendAnswer.text))}</span><span class="check pending"><span class="spin"></span></span></li>`);
				else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--></ul>`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]-->`);
		}
		function optionRow($$renderer, o, q, vm) {
			const os = optionState(o, q, vm.s, vm.pendAnswer);
			$$renderer.push(`<li${attr_class("opt", void 0, {
				"rec": os.isRec && !vm.yours,
				"lean": os.isRec && vm.yours,
				"chosen": os.chosen,
				"staged": os.staged,
				"pending": os.pending
			})}${attr("data-opt", o.k)}><span class="k">${escape_html(o.k)}</span><span>`);
			if (os.isRec) $$renderer.push(`<!--[0--><div class="tag">${escape_html(vm.yours ? "My lean" : "Recommended")}</div>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]-->${html(md(o.text))}`);
			if (!vm.yours) {
				$$renderer.push("<!--[0-->");
				const chips = ratingChips(o);
				if (chips.length) {
					$$renderer.push(`<!--[0--><div class="chips"><!--[-->`);
					const each_array_5 = ensure_array_like(chips);
					for (let $$index_5 = 0, $$length = each_array_5.length; $$index_5 < $$length; $$index_5++) {
						let c = each_array_5[$$index_5];
						$$renderer.push(`<span${attr_class(`chip ${stringify(c.cls)}`)}${attr("title", `${stringify(c.name)}: ${stringify(c.rating)}`)}>${escape_html(c.name)}</span>`);
					}
					$$renderer.push(`<!--]--></div>`);
				} else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]-->`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></span>`);
			if (os.pending) $$renderer.push(`<!--[0--><span class="check pending"><span class="spin"></span></span>`);
			else $$renderer.push(`<!--[-1--><span class="check">${html(CHECK)}</span>`);
			$$renderer.push(`<!--]--></li>`);
		}
		function whyBlock($$renderer, q, vm) {
			if (recKeys(q).length && vm.yours) $$renderer.push(`<!--[0--><p class="why lean"><b>Leaning ${escape_html(keyLabel(vm.rec))}.</b> ${html(md(vm.rec.why))}</p><p class="note-taste">This one is yours: the axes do not separate these options, so there are no ratings.</p>`);
			else if (recKeys(q).length) $$renderer.push(`<!--[1--><p class="why"><b>Why ${escape_html(keyLabel(vm.rec))}.</b> ${html(md(vm.rec.why))}</p>`);
			else if (vm.rec.text) {
				$$renderer.push(`<!--[2--><p class="why"><b>Suggested.</b> ${html(md(vm.rec.text))}`);
				if (vm.rec.why) $$renderer.push(`<!--[0-->— ${html(md(vm.rec.why))}`);
				else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--></p>`);
			} else if (vm.rec.why) $$renderer.push(`<!--[3--><p class="why">${html(md(vm.rec.why))}</p>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]-->`);
		}
		function answerControls($$renderer, q, vm) {
			$$renderer.push(`<div class="answer-row"><textarea id="free"${attr("placeholder", q.status === "answered" ? "Change your answer, or add nuance…" : (q.options || []).length ? "Free-text answer, if none of the options fit…" : "Your answer…")}>`);
			const $$body = escape_html(vm.d.free || "");
			if ($$body) $$renderer.push(`${$$body}`);
			$$renderer.push(`</textarea> <button id="stage-text" type="button" title="Stage text (⌘↩)">Stage text</button></div> <div class="links">`);
			if (isMulti(q) && recKeys(q).length > 1) $$renderer.push(`<!--[0--><button type="button" id="accept-rec">Accept the recommended ${escape_html(keyLabel(vm.rec))}</button>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]-->`);
			if (isOpen(q)) $$renderer.push(`<!--[0--><button type="button" id="defer">Defer this question</button>`);
			else $$renderer.push(`<!--[-1--><button type="button" id="reopen">Reopen this question</button>`);
			$$renderer.push(`<!--]--></div>`);
		}
		function visualStrip($$renderer, v) {
			if (hasVisual()) {
				$$renderer.push("<!--[0-->");
				visualReady($$renderer, v);
			} else $$renderer.push(`<!--[-1--><span class="kind">${escape_html(visualKind(v))}</span><span class="ver">first version on its way</span>`);
			$$renderer.push(`<!--]-->`);
		}
		function visualReady($$renderer, v) {
			$$renderer.push(`<span class="kind">${escape_html(visualKind(v))}</span> <span class="ver"><b>v${escape_html(v.version)}</b>${escape_html(v.note ? " · " + v.note : "")}${escape_html(v.at ? " · " + timeOf(v.at) : "")}</span> `);
			if (v.stale) $$renderer.push(`<!--[0--><span id="visual-stale" role="status">Out of date · regenerate to include the latest decisions</span>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> <span class="right">`);
			if (isVisualizing()) $$renderer.push(`<!--[0--><span class="spin"></span> regenerating…`);
			else if (!locked()) $$renderer.push(`<!--[1--><button type="button" id="regen"${attr("title", regenTitle() || void 0)}>Regenerate</button>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></span>`);
		}
		function msgRow($$renderer, m) {
			$$renderer.push(`<div${attr_class("msg", void 0, {
				"agent": m.who === "agent",
				"user": m.who !== "agent"
			})}><div class="who">${escape_html(m.who)}${escape_html(m.at ? " · " + timeOf(m.at) : "")}</div><div class="text">${html(md(m.text))}</div></div>`);
		}
		function stagedMsgRow($$renderer, t, i, rmAttr, onRemove) {
			$$renderer.push(`<div class="msg user staged"><div class="who">you · staged</div><div class="text">${html(md(t))}</div>`);
			if (!locked()) $$renderer.push(`<!--[0--><button${attributes({
				type: "button",
				class: "rm",
				[rmAttr]: i,
				title: "Remove"
			})}>×</button>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></div>`);
		}
		function feedbackAside($$renderer) {
			const v = visual();
			const thread = Array.isArray(v.thread) ? v.thread : [];
			const pendFeedback = pendingOfType("visual-feedback");
			$$renderer.push(`<div class="head"><h3>Visual feedback</h3><div class="sub">${escape_html(v.kind === "diagram" ? "Diagram" : "Prototype")} · v${escape_html(v.version)}<span class="count">${escape_html(thread.length)} message${escape_html(thread.length === 1 ? "" : "s")}</span></div></div> <div class="msgs"><!--[-->`);
			const each_array_6 = ensure_array_like(thread);
			for (let $$index_6 = 0, $$length = each_array_6.length; $$index_6 < $$length; $$index_6++) msgRow($$renderer, each_array_6[$$index_6]);
			$$renderer.push(`<!--]--> <!--[-->`);
			const each_array_7 = ensure_array_like(pendFeedback);
			for (let $$index_7 = 0, $$length = each_array_7.length; $$index_7 < $$length; $$index_7++) pendMsgRow($$renderer, each_array_7[$$index_7]);
			$$renderer.push(`<!--]--> <!--[-->`);
			const each_array_8 = ensure_array_like(local.vfeedback);
			for (let i = 0, $$length = each_array_8.length; i < $$length; i++) stagedMsgRow($$renderer, each_array_8[i], i, "data-rmf", removeFeedback);
			$$renderer.push(`<!--]--> `);
			if (!thread.length && !pendFeedback.length && !local.vfeedback.length) $$renderer.push(`<!--[0--><div class="empty-thread">Nothing yet. Say what is wrong or missing in the visual; the agent redraws it on the next send. If a note contradicts an answered question, that question is reopened for you.</div>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></div> `);
			if (!locked()) {
				$$renderer.push("<!--[0-->");
				const d = local.drafts.__visual || {};
				$$renderer.push(`<div class="compose"><textarea id="feedback-in" placeholder="Feedback on the visual…">`);
				const $$body_1 = escape_html(d.thread || "");
				if ($$body_1) $$renderer.push(`${$$body_1}`);
				$$renderer.push(`</textarea><button id="stage-feedback" type="button" title="Stage feedback (⌘↩)">Add feedback</button></div>`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]-->`);
		}
		function discussionAside($$renderer, q) {
			const vm = discussionVM(q);
			$$renderer.push(`<div class="head"><h3>Discussion</h3><div class="sub">${escape_html(q.id.toUpperCase())} · ${escape_html(q.title)}<span class="count">${escape_html(vm.countText)}</span></div></div> <div class="msgs">`);
			if (vm.hasExplore) {
				$$renderer.push("<!--[0-->");
				exploreTable($$renderer, q);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			if (vm.exploring) $$renderer.push(`<!--[0--><div class="explore-wait"><span class="spin"></span> Exploring: the agent is writing a pros and cons table for this question.</div>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> <!--[-->`);
			const each_array_9 = ensure_array_like(vm.thread);
			for (let $$index_9 = 0, $$length = each_array_9.length; $$index_9 < $$length; $$index_9++) msgRow($$renderer, each_array_9[$$index_9]);
			$$renderer.push(`<!--]--> <!--[-->`);
			const each_array_10 = ensure_array_like(vm.pendThread);
			for (let $$index_10 = 0, $$length = each_array_10.length; $$index_10 < $$length; $$index_10++) pendMsgRow($$renderer, each_array_10[$$index_10]);
			$$renderer.push(`<!--]--> <!--[-->`);
			const each_array_11 = ensure_array_like(vm.stagedThread);
			for (let i = 0, $$length = each_array_11.length; i < $$length; i++) stagedMsgRow($$renderer, each_array_11[i], i, "data-rm", (idx) => removeThread(q.id, idx));
			$$renderer.push(`<!--]--> `);
			if (vm.empty) $$renderer.push(`<!--[0--><div class="empty-thread">Nothing yet. Ask anything about this question; the agent answers here on the next send.</div>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></div> `);
			if (!vm.lk) {
				$$renderer.push("<!--[0-->");
				discussionCompose($$renderer, q, vm.d);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]-->`);
		}
		function exploreTable($$renderer, q) {
			$$renderer.push(`<div class="explore-head">Pros and cons${escape_html(q.explore.at ? " · " + timeOf(q.explore.at) : "")}</div> <table class="procon"><thead><tr><th></th><th>Pros</th><th>Cons</th></tr></thead><tbody><!--[-->`);
			const each_array_12 = ensure_array_like(q.explore.rows);
			for (let $$index_12 = 0, $$length = each_array_12.length; $$index_12 < $$length; $$index_12++) exploreRow($$renderer, q, each_array_12[$$index_12]);
			$$renderer.push(`<!--]--></tbody></table>`);
		}
		function exploreRow($$renderer, q, r) {
			$$renderer.push(`<tr><td${attr_class("k", void 0, { "rec": recKeys(q).includes(r.option) })}>${escape_html(r.option)}</td><td class="pro"><ul><!--[-->`);
			const each_array_13 = ensure_array_like(listOf(r.pros));
			for (let $$index_13 = 0, $$length = each_array_13.length; $$index_13 < $$length; $$index_13++) {
				let x = each_array_13[$$index_13];
				$$renderer.push(`<li>${html(md(x))}</li>`);
			}
			$$renderer.push(`<!--]--></ul></td><td class="con"><ul><!--[-->`);
			const each_array_14 = ensure_array_like(listOf(r.cons));
			for (let $$index_14 = 0, $$length = each_array_14.length; $$index_14 < $$length; $$index_14++) {
				let x = each_array_14[$$index_14];
				$$renderer.push(`<li>${html(md(x))}</li>`);
			}
			$$renderer.push(`<!--]--></ul></td></tr>`);
		}
		function discussionCompose($$renderer, q, d) {
			$$renderer.push(`<div class="compose"><textarea id="thread-in"${attr("placeholder", `Dig deeper on ${stringify(q.id.toUpperCase())}…`)}>`);
			const $$body_2 = escape_html(d.thread || "");
			if ($$body_2) $$renderer.push(`${$$body_2}`);
			$$renderer.push(`</textarea><button id="stage-thread" type="button" title="Stage message (⌘↩)">Add to discussion</button></div>`);
		}
		function stagedSummary($$renderer) {
			if (locked()) $$renderer.push(`<!--[0-->This grill is finished.`);
			else {
				$$renderer.push("<!--[-1-->");
				stagedLine($$renderer);
				$$renderer.push(`<!---->`);
				unstagedNote($$renderer);
				$$renderer.push(`<!---->`);
			}
			$$renderer.push(`<!--]-->`);
		}
		function stagedLine($$renderer) {
			const lp = lastPending();
			if (sendCount()) {
				$$renderer.push(`<!--[0--><b>${escape_html(sendCount())} staged</b> · ${escape_html(stagedParts().join(" · "))}`);
				if (lp) $$renderer.push(`<!--[0--> · `);
				else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]-->`);
			} else if (!lp) $$renderer.push(`<!--[1-->Nothing staged. Pick an option or write in the discussion.`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]-->`);
			if (lp) {
				$$renderer.push(`<!--[0--><span class="sent">`);
				if (unheard()) $$renderer.push(`<!--[0-->Sent #${escape_html(lp.seq)} · queued until an agent listens`);
				else $$renderer.push(`<!--[-1--><span class="spin"></span>Sent #${escape_html(lp.seq)} · waiting for the agent`);
				$$renderer.push(`<!--]--></span>`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]-->`);
		}
		function unstagedNote($$renderer) {
			if (unstagedIds().length) $$renderer.push(`<!--[0--> <span class="warn" id="unstaged-note">${escape_html(unstagedText())}</span>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]-->`);
		}
		function finishArea($$renderer) {
			if (!locked()) {
				$$renderer.push("<!--[0-->");
				if (isFinishing()) $$renderer.push(`<!--[0--><button id="finish" type="button" disabled=""><span class="spin"></span>Finishing…</button>`);
				else $$renderer.push(`<!--[-1--><button id="finish" type="button"${attr("disabled", finishGate().disabled, true)}${attr("title", finishTitle())}${attr_class("", void 0, { "ready": finishReady() })}>Finish grill</button>`);
				$$renderer.push(`<!--]-->`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]-->`);
		}
		head("1uha8ag", $$renderer, ($$renderer) => {
			$$renderer.title(($$renderer) => {
				$$renderer.push(`<title>${escape_html(pageTitle())}</title>`);
			});
		});
		$$renderer.push(`<div id="banner"${attr_class(clsx(banner().cls))}>${escape_html(banner().text)}</div> <header${attr_class("", void 0, { "working": agentWorking() })}>`);
		topicBlock($$renderer);
		$$renderer.push(`<!----> `);
		intentLine($$renderer);
		$$renderer.push(`<!----> <button id="levels-toggle" type="button"${attr("hidden", !levelled())}>Levels</button> `);
		levelsPopover($$renderer);
		$$renderer.push(`<!----> <button id="terms-toggle" type="button">Terms${escape_html(terms().length ? " · " + terms().length : "")}</button> `);
		termsPopover($$renderer);
		$$renderer.push(`<!----> `);
		visualizeButton($$renderer);
		$$renderer.push(`<!----> `);
		subagentOpt($$renderer);
		$$renderer.push(`<!----> `);
		agentStatus($$renderer);
		$$renderer.push(`<!----> `);
		themeToggle($$renderer);
		$$renderer.push(`<!----> <div id="progress"></div></header> <nav id="nav">`);
		navContent($$renderer);
		$$renderer.push(`<!----></nav> <main id="main">`);
		mainContent($$renderer);
		$$renderer.push(`<!----></main> `);
		visualSection($$renderer);
		$$renderer.push(`<!----> <aside id="aside">`);
		asideContent($$renderer);
		$$renderer.push(`<!----></aside> <footer><span class="staged-list" id="staged-list">`);
		stagedSummary($$renderer);
		$$renderer.push(`<!----></span> <span class="warn" id="send-why">${escape_html(sendWhy())}</span> <span class="hint">⌘↩ send</span> <span id="finish-area">`);
		finishArea($$renderer);
		$$renderer.push(`<!----></span> <button class="primary" id="send" type="button"${attr("disabled", sendGate().disabled, true)}>${escape_html(sendLabel())}</button></footer>`);
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map