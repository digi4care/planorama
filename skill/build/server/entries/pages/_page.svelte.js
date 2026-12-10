import { f as escape_html, i as head, l as attr, n as derived, o as stringify, r as ensure_array_like, s as html, t as attr_class, u as clsx } from "../../chunks/server2.js";
import "../../chunks/index-server.js";
// src/lib/token.js
var LAN_TOKEN = typeof location === "undefined" ? "" : new URLSearchParams(location.search).get("t") || "";
var withToken = (p) => LAN_TOKEN ? p + (p.includes("?") ? "&" : "?") + "t=" + encodeURIComponent(LAN_TOKEN) : p;
// src/lib/grill-view.js
var LEVEL_NAMES = {
	careful: "Decide carefully",
	yours: "Your call",
	check: "Check",
	skim: "Skim"
};
var levelOf = (q) => q && typeof q.level === "string" && Object.hasOwn(LEVEL_NAMES, q.level) ? q.level : null;
var navItemTitle = (q, lv) => LEVEL_NAMES[lv] + (q.levelReason ? " · " + q.levelReason : "");
var isOpen = (q) => q.status === "open" || q.status === "reopened";
var timeOf = (iso) => {
	const d = new Date(iso);
	return isNaN(d) ? "" : d.toLocaleTimeString([], {
		hour: "2-digit",
		minute: "2-digit"
	});
};
var fmtMs = (ms) => {
	const s = Math.max(0, Math.floor(ms / 1e3));
	return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`;
};
var isMulti = (q) => !!(q && q.multi);
var keysOf = (x) => x && Array.isArray(x.options) ? x.options : x && x.option ? [x.option] : [];
var recKeys = (q) => keysOf(q && q.rec);
var sameKeys = (a, b) => a.length === b.length && a.every((k) => b.includes(k));
var keyLabel = (x) => keysOf(x).join(" + ");
var listOf = (x) => Array.isArray(x) ? x : [];
var answeredText = (q) => q.status === "answered" && q.answer && q.answer.kind === "text" && q.answer.text;
var isTextAnswer = (a) => !!a && a.kind === "text" && !!a.text;
var hasOptsView = (q, pendAnswer) => (q.options || []).length > 0 || !!answeredText(q) || isTextAnswer(pendAnswer);
var CHECK = "<svg viewBox=\"0 0 20 20\" aria-hidden=\"true\"><circle cx=\"10\" cy=\"10\" r=\"10\" fill=\"currentColor\"/><path d=\"M6 10.4l2.6 2.6L14 7.4\" stroke=\"#fff\" stroke-width=\"2.2\" fill=\"none\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>";
var DEFAULT_AXES = [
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
var axesOf = (S) => S && Array.isArray(S.axes) && S.axes.length ? S.axes.filter((a) => a && typeof a.key === "string") : DEFAULT_AXES;
var RATING_CLASS = {
	good: "g",
	mixed: "x",
	poor: "p"
};
function ratingChips(o, axes) {
	const r = o && o.ratings && typeof o.ratings === "object" ? o.ratings : null;
	if (!r) return [];
	return axes.filter((a) => typeof r[a.key] === "string" && Object.hasOwn(RATING_CLASS, r[a.key])).map((a) => ({
		cls: RATING_CLASS[r[a.key]],
		name: a.name,
		rating: r[a.key]
	}));
}
function stagedLineText(s) {
	if (s.defer) return "Staged: defer this question";
	if (s.reopen) return "Staged: reopen this question";
	if (!s.answer) return "";
	if (s.answer.kind === "accept") return `Staged: accept ${keyLabel(s.answer)}`;
	const keys = keysOf(s.answer);
	return keys.length > 1 ? `Staged: options ${keyLabel(s.answer)}` : keys.length ? `Staged: option ${keyLabel(s.answer)}` : `Staged text: “${s.answer.text}”`;
}
var visualKind = (v) => v.kind === "diagram" ? "Diagram" : "Prototype";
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
// src/lib/components/HeaderPops.svelte
function HeaderPops($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { levelled, terms, sPresent } = $$props;
		$$renderer.push(`<button id="levels-toggle" type="button"${attr("hidden", !levelled)}>Levels</button> <div id="levels"${attr_class("", void 0, { "show": false })}><h4>Importance levels</h4> <div class="lv-row"><span class="sdot careful lvc-careful"></span><b>Decide carefully</b><span class="d">High stakes and a close call: your judgement changes the outcome.</span></div> <div class="lv-row"><span class="sdot yours lvc-yours"></span><b>Your call</b><span class="d">Taste or preference; the agent only has a lean.</span></div> <div class="lv-row"><span class="sdot check lvc-check"></span><b>Check</b><span class="d">Stakes are real but the answer is clear: read the why and confirm.</span></div> <div class="lv-row"><span class="sdot skim lvc-skim"></span><b>Skim</b><span class="d">Low stakes: accept unless something jumps out.</span></div></div> <button id="terms-toggle" type="button">Terms${escape_html(terms.length ? " · " + terms.length : "")}</button> <div id="terms"${attr_class("", void 0, { "show": false })}>`);
		if (sPresent) {
			$$renderer.push("<!--[0-->");
			if (terms.length) {
				$$renderer.push(`<!--[0--><!--[-->`);
				const each_array = ensure_array_like(terms);
				for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
					let t = each_array[$$index];
					$$renderer.push(`<div class="term"><b>${escape_html(t.term)}</b> — ${html(md(t.def))}`);
					if (t.avoid && t.avoid.length) $$renderer.push(`<!--[0--><div class="avoid">Avoid: ${escape_html(t.avoid.join(", "))}</div>`);
					else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]--></div>`);
				}
				$$renderer.push(`<!--]-->`);
			} else $$renderer.push(`<!--[-1--><div class="term" style="color:var(--ink-3)">No terms yet. The agent adds vocabulary here as it settles.</div>`);
			$$renderer.push(`<!--]-->`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div>`);
	});
}
// src/lib/components/IntentLine.svelte
function IntentLine($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { intentText } = $$props;
		$$renderer.push(`<span id="intent" role="button"${attr("tabindex", intentText ? 0 : -1)}${attr("title", intentText)}${attr_class("", void 0, {
			"show": !!intentText,
			"open": false,
			"clamped": false
		})}>${escape_html(intentText)}</span>`);
	});
}
// src/lib/components/ThemeButton.svelte
function ThemeButton($$renderer, $$props) {
	let { theme, onCycleTheme } = $$props;
	$$renderer.push(`<button id="theme-toggle" type="button"${attr("data-mode", theme)}${attr("title", `Theme: ${stringify(theme)} — click to change`)}${attr("aria-label", `Theme: ${stringify(theme)} — click to change`)}><svg class="i-system" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.3" fill="none" stroke="currentColor" stroke-width="1.5"></circle><path d="M8 1.7a6.3 6.3 0 0 1 0 12.6z" fill="currentColor"></path></svg> <svg class="i-light" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="3.2" fill="none" stroke="currentColor" stroke-width="1.5"></circle><g stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M8 1v1.8M8 13.2V15M1 8h1.8M13.2 8H15M3 3l1.3 1.3M11.7 11.7L13 13M13 3l-1.3 1.3M4.3 11.7L3 13"></path></g></svg> <svg class="i-dark" viewBox="0 0 16 16" aria-hidden="true"><path d="M13.5 9.5A6 6 0 0 1 6.5 2.5a5.5 5.5 0 1 0 7 7z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"></path></svg> <span class="mode-label">${escape_html({
		system: "System",
		light: "Light",
		dark: "Dark"
	}[theme])}</span></button>`);
}
// src/lib/components/PageHeader.svelte
function PageHeader($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { banner, working, topic, docPath, projectLabel, intentText, levelled, terms, sPresent, viz, subagentHidden, view, hasVisual, visualVersion, stale, useSubagent, unheard, agentDotClass, statusWorking, statusTimer, agentStatusText, theme, onVisualize, onSubagentChange, onCycleTheme, onQuestions } = $$props;
		const visualizePrimary = () => !hasVisual && !viz.disabled && !viz.hidden;
		function visualizeAriaLabel() {
			if (viz.spin) return "Visualizing…";
			if (!hasVisual) return "Visualize";
			return `Visualize, version ${visualVersion}${stale ? ", out of date" : ""}`;
		}
		$$renderer.push(`<div id="banner"${attr_class(clsx(banner.cls))}>${escape_html(banner.text)}</div> <header${attr_class("", void 0, { "working": working })}><h1 id="topic">${escape_html(topic)}</h1> <div class="page-meta"><span class="path" id="doc-path">${escape_html(docPath)}</span> `);
		if (projectLabel) $$renderer.push(`<!--[0--><span class="path" id="project-context">Project: ${escape_html(projectLabel)}</span>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div> `);
		IntentLine($$renderer, { intentText });
		$$renderer.push(`<!----> `);
		HeaderPops($$renderer, {
			levelled,
			terms,
			sPresent
		});
		$$renderer.push(`<!----> <div id="view-switch" role="group" aria-label="View"><button id="questions-view" type="button"${attr("aria-pressed", view === "questions")}>Questions</button> <button id="visualize" type="button"${attr("hidden", viz.hidden)}${attr("disabled", viz.disabled, true)}${attr("title", viz.title)}${attr("aria-pressed", view === "visualize")}${attr("aria-label", visualizeAriaLabel())}${attr_class("", void 0, { "primary": visualizePrimary() })}>`);
		if (viz.spin) $$renderer.push(`<!--[0--><span class="spin" aria-hidden="true"></span>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]-->${escape_html(viz.label)}<span class="view-version"${attr("hidden", !hasVisual)}>v${escape_html(visualVersion)}</span><span class="view-stale" aria-hidden="true"${attr("hidden", !hasVisual || !stale)}>●</span></button></div> <span id="subagent-opt"${attr("hidden", subagentHidden)}><input type="checkbox" id="use-subagent"${attr("checked", useSubagent, true)}/><label for="use-subagent">Use subagent</label><button type="button" id="subagent-info" class="info" aria-label="Using subagents frees up your main context for grilling. You can switch this off once you are done grilling to make the visualization build faster." data-tip="Using subagents frees up your main context for grilling. You can switch this off once you are done grilling to make the visualization build faster.">i</button></span> <span class="status"${attr("title", unheard ? "Sends are saved. The agent picks them up when it listens again (on resume, it replays them in order)." : "")}><span${attr_class(clsx(agentDotClass))} id="agent-dot"></span><span id="agent-status">`);
		if (statusWorking) $$renderer.push(`<!--[0--><span class="spin"></span> Agent working · ${escape_html(statusTimer)}`);
		else $$renderer.push(`<!--[-1-->${escape_html(agentStatusText)}`);
		$$renderer.push(`<!--]--></span></span> `);
		ThemeButton($$renderer, {
			theme,
			onCycleTheme
		});
		$$renderer.push(`<!----> <div id="progress"></div></header>`);
	});
}
// src/lib/components/NavItem.svelte
function NavItem($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { q, selected, isStaged, hasPendingNonExplore, onSelect } = $$props;
		const lv = derived(() => levelOf(q));
		$$renderer.push(`<div${attr_class("item", void 0, { "selected": q.id === selected })} role="button" tabindex="0"${attr("aria-current", q.id === selected ? "true" : void 0)}${attr("data-q", q.id)}${attr("title", lv() ? navItemTitle(q, lv()) : void 0)}><span class="id">${escape_html(q.id.toUpperCase())}</span><span class="t">${escape_html(q.title)}`);
		if (q.updated) $$renderer.push(`<!--[0--><span class="updated-mark">updated</span>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></span>`);
		if (isStaged(q.id)) $$renderer.push(`<!--[0--><span class="mark staged">staged</span>`);
		else if (hasPendingNonExplore(q.id)) $$renderer.push(`<!--[1--><span class="mark pending"><span class="spin"></span>sent</span>`);
		else {
			$$renderer.push(`<!--[-1--><span${attr_class(`mark ${stringify(q.status)}`)}>`);
			if (q.status === "answered") $$renderer.push(`<!--[0-->${html(CHECK)}${escape_html(keyLabel(q.answer) || "text")}`);
			else $$renderer.push(`<!--[-1-->${escape_html(q.status)}`);
			$$renderer.push(`<!--]--></span>`);
		}
		$$renderer.push(`<!--]-->`);
		if (lv() === "careful" || lv() === "yours") $$renderer.push(`<!--[0--><span${attr_class(`sword lvc-${stringify(lv())}`, void 0, { "done": q.status === "answered" })}>${escape_html(LEVEL_NAMES[lv()])}</span>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div>`);
	});
}
// src/lib/components/NavRound.svelte
function NavRound($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { r, list, curRound, selected, isStaged, hasPendingNonExplore, onSelect } = $$props;
		$$renderer.push(`<section class="round-group"${attr("aria-labelledby", `round-${r}`)}><h3${attr("id", `round-${r}`)}${attr_class("round", void 0, { "current": r === curRound })}><span>Round ${escape_html(r)}${escape_html(r === curRound ? " · current" : "")}</span><span${attr("aria-label", `${list.length} questions`)}>${escape_html(list.length)}</span></h3> <!--[-->`);
		const each_array = ensure_array_like(list);
		for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) NavItem($$renderer, {
			q: each_array[$$index],
			selected,
			isStaged,
			hasPendingNonExplore,
			onSelect
		});
		$$renderer.push(`<!--]--></section>`);
	});
}
// src/lib/components/NavRounds.svelte
function NavRounds($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { S, rounds, curRound, selected, isStaged, hasPendingNonExplore, onSelect } = $$props;
		if (S.note) $$renderer.push(`<!--[0--><div class="note">${escape_html(S.note)}</div>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		if (!rounds.length) $$renderer.push(`<!--[0--><div class="empty">Waiting for the first round…</div>`);
		else {
			$$renderer.push(`<!--[-1--><!--[-->`);
			const each_array = ensure_array_like(rounds);
			for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
				let [r, list] = each_array[$$index];
				NavRound($$renderer, {
					r,
					list,
					curRound,
					selected,
					isStaged,
					hasPendingNonExplore,
					onSelect
				});
			}
			$$renderer.push(`<!--]-->`);
		}
		$$renderer.push(`<!--]-->`);
	});
}
// src/lib/components/QuestionNav.svelte
function QuestionNav($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { S, rounds, curRound, selected, isStaged, hasPendingNonExplore, onSelect } = $$props;
		$$renderer.push(`<nav id="nav">`);
		if (!S) $$renderer.push(`<!--[0--><div class="empty">Connecting…</div>`);
		else {
			$$renderer.push("<!--[-1-->");
			NavRounds($$renderer, {
				S,
				rounds,
				curRound,
				selected,
				isStaged,
				hasPendingNonExplore,
				onSelect
			});
		}
		$$renderer.push(`<!--]--></nav>`);
	});
}
// src/lib/components/OptionBody.svelte
function OptionBody($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		function getOptionBadges(optionState, isUserLean) {
			const badges = [];
			if (optionState.isRec) badges.push({
				className: "tag",
				label: isUserLean ? "My lean" : "Recommended"
			});
			if (optionState.chosen) badges.push({
				className: "opt-state chosen",
				label: "Chosen"
			});
			else if (optionState.staged) badges.push({
				className: "opt-state staged",
				label: "Staged"
			});
			else if (optionState.pending) badges.push({
				className: "opt-state pending",
				label: "Sent · waiting"
			});
			return badges;
		}
		let { o, os, yours, axes } = $$props;
		const optionBadges = derived(() => getOptionBadges(os, yours));
		const chips = derived(() => yours ? [] : ratingChips(o, axes));
		if (optionBadges().length) {
			$$renderer.push(`<!--[0--><div class="opt-topline"><!--[-->`);
			const each_array = ensure_array_like(optionBadges());
			for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
				let badge = each_array[$$index];
				$$renderer.push(`<span${attr_class(clsx(badge.className))}>${escape_html(badge.label)}</span>`);
			}
			$$renderer.push(`<!--]--></div>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> ${html(md(o.text))} `);
		if (chips().length) {
			$$renderer.push(`<!--[0--><div class="chips"><!--[-->`);
			const each_array_1 = ensure_array_like(chips());
			for (let $$index_1 = 0, $$length = each_array_1.length; $$index_1 < $$length; $$index_1++) {
				let c = each_array_1[$$index_1];
				$$renderer.push(`<span${attr_class(`chip ${stringify(c.cls)}`)}${attr("title", `${stringify(c.name)}: ${stringify(c.rating)}`)}>${escape_html(c.name)}</span>`);
			}
			$$renderer.push(`<!--]--></div>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]-->`);
	});
}
// src/lib/components/QuestionOptionRow.svelte
function QuestionOptionRow($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { q, o, os, yours, axes, locked, deemphasized, onOptionClick } = $$props;
		$$renderer.push(`<li${attr_class("opt", void 0, {
			"rec": os.isRec && !yours,
			"lean": os.isRec && yours,
			"chosen": os.chosen,
			"staged": os.staged,
			"pending": os.pending,
			"picked-secondary": deemphasized
		})}${attr("data-opt", o.k)}><button class="opt-select" type="button"${attr("aria-label", `Option ${o.k}`)}${attr("aria-describedby", `opt-${q.id}-${o.k}-body`)}${attr("aria-pressed", os.chosen || os.staged || os.pending)}${attr("disabled", locked, true)}><span class="k">${escape_html(o.k)}</span></button> <span class="opt-body"${attr("id", `opt-${q.id}-${o.k}-body`)}>`);
		OptionBody($$renderer, {
			o,
			os,
			yours,
			axes
		});
		$$renderer.push(`<!----></span> `);
		if (os.pending) $$renderer.push(`<!--[0--><span class="check pending" aria-hidden="true"><span class="spin"></span></span>`);
		else $$renderer.push(`<!--[-1--><span class="check" aria-hidden="true">${html(CHECK)}</span>`);
		$$renderer.push(`<!--]--></li>`);
	});
}
// src/lib/components/QuestionOptions.svelte
function QuestionOptions($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { q, hasOpts, s, pendAnswer, yours, axes, lk, picked, onOptionClick } = $$props;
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
		if (hasOpts) {
			$$renderer.push("<!--[0-->");
			const answerText = answeredText(q);
			$$renderer.push(`<ul class="opts"><!--[-->`);
			const each_array = ensure_array_like(q.options || []);
			for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
				let o = each_array[$$index];
				const os = optionState(o, q, s, pendAnswer);
				QuestionOptionRow($$renderer, {
					q,
					o,
					os,
					yours,
					axes,
					locked: lk,
					deemphasized: picked && !os.chosen && !os.staged && !os.pending,
					onOptionClick
				});
			}
			$$renderer.push(`<!--]--> `);
			if (answerText) $$renderer.push(`<!--[0--><li class="opt chosen text-answer"><span class="k"></span><span class="opt-body"><div class="opt-topline"><span class="tag">Your answer</span><span class="opt-state chosen">Chosen</span></div>${html(md(answerText))}</span><span class="check" aria-hidden="true">${html(CHECK)}</span></li>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			if (isTextAnswer(pendAnswer)) $$renderer.push(`<!--[0--><li class="opt pending text-answer"><span class="k"></span><span class="opt-body"><div class="opt-topline"><span class="tag">Your answer</span><span class="opt-state pending">Sent · waiting</span></div>${html(md(pendAnswer.text))}</span><span class="check pending" aria-hidden="true"><span class="spin"></span></span></li>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></ul>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]-->`);
	});
}
// src/lib/components/QuestionRec.svelte
function QuestionRec($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { q, rec, yours } = $$props;
		if (recKeys(q).length && yours) $$renderer.push(`<!--[0--><p class="why lean"><b>Leaning ${escape_html(keyLabel(rec))}.</b> ${html(md(rec.why))}</p><p class="note-taste">This one is yours: the axes do not separate these options, so there are no ratings.</p>`);
		else if (recKeys(q).length) $$renderer.push(`<!--[1--><p class="why"><b>Why ${escape_html(keyLabel(rec))}.</b> ${html(md(rec.why))}</p>`);
		else if (rec.text) {
			$$renderer.push(`<!--[2--><p class="why"><b>Suggested.</b> ${html(md(rec.text))}`);
			if (rec.why) $$renderer.push(`<!--[0-->— ${html(md(rec.why))}`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></p>`);
		} else if (rec.why) $$renderer.push(`<!--[3--><p class="why">${html(md(rec.why))}</p>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]-->`);
	});
}
// src/lib/components/QuestionAnswer.svelte
function QuestionAnswer($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { q, d, rec, lk, onFreeInput, onStageText, onAcceptRec, onDefer, onReopen } = $$props;
		if (!lk) {
			$$renderer.push(`<!--[0--><div class="answer-row"><textarea id="free"${attr("aria-label", `Answer for question: ${q.title}`)}${attr("placeholder", q.status === "answered" ? "Change your answer, or add nuance…" : (q.options || []).length ? "Free-text answer, if none of the options fit…" : "Your answer…")}>`);
			const $$body = escape_html(d.free || "");
			if ($$body) $$renderer.push(`${$$body}`);
			$$renderer.push(`</textarea> <button id="stage-text" type="button" title="Stage text (⌘↩)">Stage text</button></div> <div class="links">`);
			if (isMulti(q) && recKeys(q).length > 1) $$renderer.push(`<!--[0--><button type="button" id="accept-rec">Accept the recommended ${escape_html(keyLabel(rec))}</button>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]-->`);
			if (isOpen(q)) $$renderer.push(`<!--[0--><button type="button" id="defer">Defer this question</button>`);
			else $$renderer.push(`<!--[-1--><button type="button" id="reopen">Reopen this question</button>`);
			$$renderer.push(`<!--]--></div>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]-->`);
	});
}
// src/lib/components/QuestionCrumb.svelte
function QuestionCrumb($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { q, onGo } = $$props;
		$$renderer.push(`<span class="crumb-id">${escape_html(q.id.toUpperCase())}</span><span>Round ${escape_html(q.round)}</span>`);
		if (q.deps && q.deps.length) {
			$$renderer.push(`<!--[0--><span>After <!--[-->`);
			const each_array = ensure_array_like(q.deps);
			for (let i = 0, $$length = each_array.length; i < $$length; i++) {
				let dep = each_array[i];
				$$renderer.push(`<!---->${escape_html(i > 0 ? ", " : "")}<button type="button"${attr("data-go", dep)}>${escape_html(dep.toUpperCase())}</button>`);
			}
			$$renderer.push(`<!--]--></span>`);
		} else $$renderer.push(`<!--[-1--><span>Root</span>`);
		$$renderer.push(`<!--]--><span${attr_class(`q-status ${stringify(q.status)}`)}>${escape_html(q.status)}</span>`);
		if (q.updated) $$renderer.push(`<!--[0--><span class="upd">recommendation updated</span>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]-->`);
	});
}
// src/lib/components/QuestionImportance.svelte
function QuestionImportance($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { q, lv } = $$props;
		if (lv) {
			$$renderer.push(`<!--[0--><div${attr_class(`imp ${stringify(lv)}`)}><b>${escape_html(LEVEL_NAMES[lv])}</b>`);
			if (q.levelReason) $$renderer.push(`<!--[0--><span class="why-l">${escape_html(q.levelReason)}</span>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></div>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]-->`);
	});
}
// src/lib/components/QuestionTitleRow.svelte
function QuestionTitleRow($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { q, vm, onExplore } = $$props;
		$$renderer.push(`<div class="title-row"><h2>${escape_html(q.title)}</h2>`);
		if ((q.options || []).length && !vm.lk) {
			$$renderer.push(`<!--[0--><button id="explore" type="button"${attr("disabled", vm.exploring || vm.gate.disabled, true)}${attr("title", vm.gate.disabled && vm.gate.why ? vm.gate.why : void 0)}>`);
			if (vm.exploring) $$renderer.push(`<!--[0--><span class="spin"></span> Exploring…`);
			else $$renderer.push(`<!--[-1-->${escape_html(q.explore ? "Explore again" : "Explore deeper")}`);
			$$renderer.push(`<!--]--></button>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div>`);
	});
}
// src/lib/components/QuestionStagedLine.svelte
function QuestionStagedLine($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { q, s, onClearStaged } = $$props;
		if (stagedLineText(s)) $$renderer.push(`<!--[0--><div class="staged-line">${escape_html(stagedLineText(s))}<button type="button" id="clear-staged">clear</button></div>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]-->`);
	});
}
// src/lib/components/QuestionPendingLine.svelte
function QuestionPendingLine($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { pendBits } = $$props;
		if (pendBits.length) $$renderer.push(`<!--[0--><div class="pending-line"><span class="spin"></span>Sent: ${escape_html(pendBits.join(", "))} this question · waiting for the agent</div>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]-->`);
	});
}
// src/lib/components/QuestionCard.svelte
function QuestionCard($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { q, vm, axes, onOptionClick, onExplore, onClearStaged, onStageText, onAcceptRec, onDefer, onReopen, onFreeInput, onGo } = $$props;
		$$renderer.push(`<article${attr_class("card", void 0, {
			"locked": vm.lk,
			"picked": vm.picked
		})}><div class="crumb">`);
		QuestionCrumb($$renderer, {
			q,
			onGo
		});
		$$renderer.push(`<!----></div> `);
		QuestionImportance($$renderer, {
			q,
			lv: vm.lv
		});
		$$renderer.push(`<!----> `);
		QuestionTitleRow($$renderer, {
			q,
			vm,
			onExplore
		});
		$$renderer.push(`<!----> <p class="body">${html(md(q.body))}</p> `);
		if (vm.hasOpts && isMulti(q)) $$renderer.push(`<!--[0--><p class="multi-hint">Pick one or more</p>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		QuestionOptions($$renderer, {
			q,
			hasOpts: vm.hasOpts,
			s: vm.s,
			pendAnswer: vm.pendAnswer,
			yours: vm.yours,
			lk: vm.lk,
			picked: vm.picked,
			axes,
			onOptionClick
		});
		$$renderer.push(`<!----> `);
		QuestionRec($$renderer, {
			q,
			rec: vm.rec,
			yours: vm.yours
		});
		$$renderer.push(`<!----> `);
		QuestionStagedLine($$renderer, {
			q,
			s: vm.s,
			onClearStaged
		});
		$$renderer.push(`<!----> `);
		QuestionPendingLine($$renderer, { pendBits: vm.pendBits });
		$$renderer.push(`<!----> `);
		QuestionAnswer($$renderer, {
			q,
			d: vm.d,
			rec: vm.rec,
			lk: vm.lk,
			onFreeInput,
			onStageText,
			onAcceptRec,
			onDefer,
			onReopen
		});
		$$renderer.push(`<!----></article>`);
	});
}
// src/lib/components/VisualRegen.svelte
function VisualRegen($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { isVisualizing, regenDisabled, locked, regenTitle, onRegenerate } = $$props;
		$$renderer.push(`<span class="right">`);
		if (isVisualizing) $$renderer.push(`<!--[0--><span class="spin" aria-hidden="true"></span><span role="status">Regenerating…</span>`);
		else if (!locked) $$renderer.push(`<!--[1--><button type="button" id="regen"${attr("title", regenTitle || void 0)}${attr("disabled", regenDisabled, true)}>Regenerate</button>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></span>`);
	});
}
// src/lib/components/VisualStripPending.svelte
function VisualStripPending($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { v, drawStuck, stuckNote } = $$props;
		$$renderer.push(`<span class="kind">${escape_html(visualKind(v))}</span><span class="ver">first version on its way</span>`);
		if (drawStuck) $$renderer.push(`<!--[0--><span id="visual-stuck" class="visual-state" role="status">${escape_html(stuckNote)}</span>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]-->`);
	});
}
// src/lib/components/VisualStrip.svelte
function VisualStrip($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { v, hasVisual, isVisualizing, drawStuck, stuckNote, regenDisabled, locked, regenTitle, onRegenerate } = $$props;
		$$renderer.push(`<div id="visual-strip">`);
		if (v) {
			$$renderer.push("<!--[0-->");
			if (hasVisual) {
				$$renderer.push(`<!--[0--><span class="kind">${escape_html(visualKind(v))}</span> <span class="ver"><b>v${escape_html(v.version)}</b>`);
				if (v.note) $$renderer.push(`<!--[0--><span class="visual-note"${attr("title", v.note)}>· ${escape_html(v.note)}</span>`);
				else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]-->`);
				if (v.at) $$renderer.push(`<!--[0--><span>· ${escape_html(timeOf(v.at))}</span>`);
				else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--></span> `);
				if (v.stale) $$renderer.push(`<!--[0--><span id="visual-stale" class="visual-state" role="status">Out of date <span>regenerate to include the latest decisions</span></span>`);
				else if (!isVisualizing) $$renderer.push(`<!--[1--><span class="visual-ready visual-state" role="status">Ready</span>`);
				else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--> `);
				VisualRegen($$renderer, {
					isVisualizing,
					regenDisabled,
					locked,
					regenTitle,
					onRegenerate
				});
				$$renderer.push(`<!---->`);
			} else {
				$$renderer.push("<!--[-1-->");
				VisualStripPending($$renderer, {
					v,
					drawStuck,
					stuckNote
				});
			}
			$$renderer.push(`<!--]-->`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div>`);
	});
}
// src/lib/components/VisualPane.svelte
function VisualPane($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { v, hasVisual, isVisualizing, drawStuck, stuckNote, regenDisabled, locked, regenTitle, onRegenerate } = $$props;
		$$renderer.push(`<section id="visual">`);
		VisualStrip($$renderer, {
			v,
			hasVisual,
			isVisualizing,
			drawStuck,
			stuckNote,
			regenDisabled,
			locked,
			regenTitle,
			onRegenerate
		});
		$$renderer.push(`<!----> <div id="visual-wait" role="status"${attr("hidden", hasVisual || !v && !isVisualizing)}><span class="spin" aria-hidden="true"></span>Drawing the first version…</div> <iframe id="visual-frame" title="Visual" sandbox="allow-scripts"${attr("hidden", !hasVisual)}></iframe></section>`);
	});
}
// src/lib/components/ThreadMessages.svelte
function ThreadMessages($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { thread, pendThread, stagedThread, locked, rmAttr, onRemove } = $$props;
		$$renderer.push(`<!--[-->`);
		const each_array = ensure_array_like(thread);
		for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
			let m = each_array[$$index];
			$$renderer.push(`<article${attr_class("msg", void 0, {
				"agent": m.who === "agent",
				"user": m.who !== "agent"
			})}><div class="who">${escape_html(m.who)}${escape_html(m.at ? " · " + timeOf(m.at) : "")}</div><div class="text">${html(md(m.text))}</div></article>`);
		}
		$$renderer.push(`<!--]--> <!--[-->`);
		const each_array_1 = ensure_array_like(pendThread);
		for (let $$index_1 = 0, $$length = each_array_1.length; $$index_1 < $$length; $$index_1++) {
			let a = each_array_1[$$index_1];
			$$renderer.push(`<article class="msg user pending"><div class="who"><span class="spin" aria-hidden="true"></span>you · sending</div><div class="text">${html(md(a.text))}</div></article>`);
		}
		$$renderer.push(`<!--]--> <!--[-->`);
		const each_array_2 = ensure_array_like(stagedThread);
		for (let i = 0, $$length = each_array_2.length; i < $$length; i++) {
			let t = each_array_2[i];
			$$renderer.push(`<article class="msg user staged"><div class="who">you · staged</div><div class="text">${html(md(t))}</div>`);
			if (!locked) $$renderer.push(`<!--[0--><button type="button" class="rm"${attr("data-rm", rmAttr === "rm" ? i : void 0)}${attr("data-rmf", rmAttr === "rmf" ? i : void 0)}${attr("aria-label", `Remove staged message ${i + 1}`)} title="Remove staged message">×</button>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></article>`);
		}
		$$renderer.push(`<!--]-->`);
	});
}
// src/lib/components/ExploreTable.svelte
function ExploreTable($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { q, explore } = $$props;
		const recommended = derived(() => new Set(recKeys(q)));
		$$renderer.push(`<section class="explore-result" aria-labelledby="explore-results-title"><h4 id="explore-results-title" class="explore-head">Pros and cons${escape_html(explore.at ? " · " + timeOf(explore.at) : "")}</h4> <table class="procon" aria-labelledby="explore-results-title"><thead><tr><th scope="col">Option</th><th scope="col">Pros</th><th scope="col">Cons</th></tr></thead><tbody><!--[-->`);
		const each_array = ensure_array_like(explore.rows);
		for (let $$index_2 = 0, $$length = each_array.length; $$index_2 < $$length; $$index_2++) {
			let r = each_array[$$index_2];
			$$renderer.push(`<tr><th scope="row"${attr_class("k", void 0, { "rec": recommended().has(r.option) })}>${escape_html(r.option)}`);
			if (recommended().has(r.option)) $$renderer.push(`<!--[0--><span class="rec-mark">Recommended</span>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></th><td class="pro"><ul><!--[-->`);
			const each_array_1 = ensure_array_like(listOf(r.pros));
			for (let $$index = 0, $$length = each_array_1.length; $$index < $$length; $$index++) {
				let x = each_array_1[$$index];
				$$renderer.push(`<li>${html(md(x))}</li>`);
			}
			$$renderer.push(`<!--]--></ul></td><td class="con"><ul><!--[-->`);
			const each_array_2 = ensure_array_like(listOf(r.cons));
			for (let $$index_1 = 0, $$length = each_array_2.length; $$index_1 < $$length; $$index_1++) {
				let x = each_array_2[$$index_1];
				$$renderer.push(`<li>${html(md(x))}</li>`);
			}
			$$renderer.push(`<!--]--></ul></td></tr>`);
		}
		$$renderer.push(`<!--]--></tbody></table></section>`);
	});
}
// src/lib/components/DiscussionPanel.svelte
function DiscussionPanel($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { q, vm, onRemoveThread, onThreadInput, onStageThread } = $$props;
		$$renderer.push(`<div class="head"><h3>Discussion</h3><div class="sub">${escape_html(q.id.toUpperCase())} · ${escape_html(q.title)}<span class="count">${escape_html(vm.countText)}</span></div></div> <div class="msgs discussion-msgs">`);
		if (vm.explore) {
			$$renderer.push("<!--[0-->");
			ExploreTable($$renderer, {
				q,
				explore: vm.explore
			});
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		if (vm.exploring) $$renderer.push(`<!--[0--><div class="explore-wait" role="status" aria-live="polite"><span class="spin" aria-hidden="true"></span><span>Exploring: the agent is writing a pros and cons table for this question.</span></div>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> <div class="thread-history" role="log"${attr("aria-label", `Discussion messages for ${q.id.toUpperCase()}`)} aria-live="polite" aria-relevant="additions">`);
		ThreadMessages($$renderer, {
			thread: vm.thread,
			pendThread: vm.pendThread,
			stagedThread: vm.stagedThread,
			locked: vm.lk,
			rmAttr: "rm",
			onRemove: (i) => onRemoveThread(q.id, i)
		});
		$$renderer.push(`<!----></div> `);
		if (vm.empty) $$renderer.push(`<!--[0--><div class="empty-thread"><strong>Nothing yet.</strong><span>Ask anything about this question; the agent answers here on the next send.</span></div>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		if (vm.lk) $$renderer.push(`<!--[0--><div class="discussion-locked" role="status">This grill is finished.</div>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div> `);
		if (!vm.lk) {
			$$renderer.push(`<!--[0--><div class="compose discussion-compose" role="group"${attr("aria-label", `Add to discussion for ${q.id.toUpperCase()}`)}><textarea id="thread-in"${attr("aria-label", `Dig deeper on ${q.id.toUpperCase()}…`)}${attr("placeholder", `Dig deeper on ${stringify(q.id.toUpperCase())}…`)}>`);
			const $$body = escape_html(vm.d.thread || "");
			if ($$body) $$renderer.push(`${$$body}`);
			$$renderer.push(`</textarea> <button id="stage-thread" type="button" title="Stage message (⌘↩)">Add to discussion</button></div>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]-->`);
	});
}
// src/lib/components/FeedbackPanel.svelte
function FeedbackPanel($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { v, draft, vfeedback, pendFeedback, locked, onRemoveFeedback, onFeedbackInput, onStageFeedback } = $$props;
		const thread = derived(() => Array.isArray(v && v.thread) ? v.thread : []);
		$$renderer.push(`<div class="head"><h3>Visual feedback</h3><div class="sub">${escape_html(visualKind(v))} · v${escape_html(v.version)}<span class="count">${escape_html(thread().length)} message${escape_html(thread().length === 1 ? "" : "s")}</span></div></div> <div class="msgs">`);
		ThreadMessages($$renderer, {
			thread: thread(),
			pendThread: pendFeedback,
			stagedThread: vfeedback,
			locked,
			rmAttr: "rmf",
			onRemove: onRemoveFeedback
		});
		$$renderer.push(`<!----> `);
		if (!thread().length && !pendFeedback.length && !vfeedback.length) $$renderer.push(`<!--[0--><div class="empty-thread">Nothing yet. Say what is wrong or missing in the visual; the agent redraws it on the next send. If a note contradicts an answered question, that question is reopened for you.</div>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div> `);
		if (!locked) {
			$$renderer.push(`<!--[0--><div class="compose"><textarea id="feedback-in" placeholder="Feedback on the visual…">`);
			const $$body = escape_html(draft.thread || "");
			if ($$body) $$renderer.push(`${$$body}`);
			$$renderer.push(`</textarea><button id="stage-feedback" type="button" title="Stage feedback (⌘↩)">Add feedback</button></div>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]-->`);
	});
}
// src/lib/components/FinishArea.svelte
function FinishArea($$renderer, $$props) {
	let { showFinish, finishing, confirming, finishDisabled, finishReady, finishTitle, onFinishAsk, onFinishNow, onFinishCancel } = $$props;
	$$renderer.push(`<span id="finish-area">`);
	if (showFinish) {
		$$renderer.push("<!--[0-->");
		if (finishing) $$renderer.push(`<!--[0--><button id="finish" type="button" disabled=""><span class="spin"></span>Finishing…</button>`);
		else if (confirming) $$renderer.push(`<!--[1--><span class="confirm">Finish this grill? Everything staged goes with it; the agent writes the design doc and stops. <button id="finish-yes" class="ready" type="button">Finish grill</button><button id="finish-no" type="button">Cancel</button></span>`);
		else $$renderer.push(`<!--[-1--><button id="finish" type="button"${attr("disabled", finishDisabled, true)}${attr("title", finishTitle)}${attr_class("", void 0, { "ready": finishReady })}>Finish grill</button>`);
		$$renderer.push(`<!--]-->`);
	} else $$renderer.push("<!--[-1-->");
	$$renderer.push(`<!--]--></span>`);
}
// src/lib/components/PendingSent.svelte
function PendingSent($$renderer, $$props) {
	let { pending, pendingQueued } = $$props;
	if (pending) {
		$$renderer.push(`<!--[0--><div class="summary-row pending-row" role="status"><span class="sent">`);
		if (pendingQueued) $$renderer.push(`<!--[0-->Queued · no agent is listening`);
		else $$renderer.push(`<!--[-1-->Sent · waiting for agent`);
		$$renderer.push(`<!--]--></span>`);
		if (pendingQueued) $$renderer.push(`<!--[0--><span class="summary-helper">Delivered when an agent listens.</span>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div>`);
	} else $$renderer.push("<!--[-1-->");
	$$renderer.push(`<!--]-->`);
}
// src/lib/components/StagedSummaryLine.svelte
function StagedSummaryLine($$renderer, $$props) {
	let { stagedCount, stagedParts, pending, pendingQueued, hasTypedNote, hasUnstagedAnswer } = $$props;
	$$renderer.push(`<div class="summary-stack">`);
	if (stagedCount || hasTypedNote) {
		$$renderer.push(`<!--[0--><div class="summary-row"><span class="summary-label">Will be sent</span> <b>${escape_html(stagedCount)} staged</b> <!--[-->`);
		const each_array = ensure_array_like(stagedParts);
		for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
			let part = each_array[$$index];
			$$renderer.push(`<span>${escape_html(part)}</span>`);
		}
		$$renderer.push(`<!--]--></div>`);
	} else $$renderer.push("<!--[-1-->");
	$$renderer.push(`<!--]--> `);
	if (hasTypedNote) $$renderer.push(`<!--[0--><div class="summary-row">Draft note · included with Send or Finish</div>`);
	else $$renderer.push("<!--[-1-->");
	$$renderer.push(`<!--]--> `);
	if (hasUnstagedAnswer) $$renderer.push(`<!--[0--><div class="summary-row summary-unstaged"><span id="unstaged-note">Free-text answer · not staged</span> <span class="summary-helper">Stage this answer to include it.</span></div>`);
	else $$renderer.push("<!--[-1-->");
	$$renderer.push(`<!--]--> `);
	PendingSent($$renderer, {
		pending,
		pendingQueued
	});
	$$renderer.push(`<!----></div>`);
}
// src/lib/components/StagedSummary.svelte
function StagedSummary($$renderer, $$props) {
	let { locked, stagedCount, stagedParts, pending, pendingQueued, hasTypedNote, hasUnstagedAnswer } = $$props;
	if (!locked) {
		$$renderer.push("<!--[0-->");
		StagedSummaryLine($$renderer, {
			stagedCount,
			stagedParts,
			pending,
			pendingQueued,
			hasTypedNote,
			hasUnstagedAnswer
		});
	} else $$renderer.push("<!--[-1-->");
	$$renderer.push(`<!--]-->`);
}
// src/lib/components/PageFooter.svelte
function PageFooter($$renderer, $$props) {
	let { locked, stagedCount, stagedParts, hasTypedNote, pending, pendingQueued, hasUnstagedAnswer, sendLabel, sendWhy, sendDisabled, showFinish, finishing, confirming, finishDisabled, finishReady, finishTitle, onSend, onFinishAsk, onFinishNow, onFinishCancel } = $$props;
	$$renderer.push(`<footer><div class="footer-status"><div class="staged-list" id="staged-list">`);
	StagedSummary($$renderer, {
		locked,
		stagedCount,
		stagedParts,
		pending,
		pendingQueued,
		hasTypedNote,
		hasUnstagedAnswer
	});
	$$renderer.push(`<!----></div></div> <span class="warn" id="send-why">${escape_html(sendWhy)}</span> <div class="footer-actions"><span class="hint">⌘↩ send</span> `);
	FinishArea($$renderer, {
		showFinish,
		finishing,
		confirming,
		finishDisabled,
		finishReady,
		finishTitle,
		onFinishAsk,
		onFinishNow,
		onFinishCancel
	});
	$$renderer.push(`<!----> <button class="primary" id="send" type="button"${attr("disabled", sendDisabled, true)}>${escape_html(sendLabel)}</button></div></footer>`);
}
// src/routes/+page.svelte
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
		let confirmFinish = false;
		let sendError = "";
		let now = Date.now();
		let theme = "system";
		const WORKING_GRACE_MS = 3e5;
		const DRAW_GRACE_MS = 6e5;
		const DRAW_STUCK_NOTE = "The draw has run over 10 minutes; regenerate to try again.";
		const qs = () => [];
		const byId = (id) => qs().find((q) => q.id === id);
		const curRound = () => qs().reduce((max, q) => Math.max(max, Number(q.round) || 0), 0);
		const rounds = () => {
			const groups = /* @__PURE__ */ new Map();
			for (const q of qs()) {
				const round = Number(q.round) || 0;
				const group = groups.get(round);
				if (group) group.push(q);
				else groups.set(round, [q]);
			}
			return [...groups.entries()].sort(([left], [right]) => left - right).map(([round, list]) => [round, list]);
		};
		const axes = () => axesOf(S);
		const locked = () => false;
		const visual = () => null;
		const hasVisual = () => {
			const v = visual();
			return !!v && (Number(v.version) || 0) >= 1;
		};
		const drawing = () => {
			const v = visual();
			return v && v.drawing && typeof v.drawing === "object" ? v.drawing : null;
		};
		const drawStuck = () => {
			const d = drawing();
			return !!d && Date.now() - Date.parse(String(d.since || 0)) > DRAW_GRACE_MS;
		};
		const visualViewAvailable = () => hasVisual();
		const activeView = () => local.view === "visualize" && visualViewAvailable() ? "visualize" : "questions";
		const st = (id) => local.staged[id] = local.staged[id] || {};
		const prune = (id) => {
			const s = local.staged[id];
			if (s && !s.answer && !s.defer && !s.reopen && !(s.thread && s.thread.length)) delete local.staged[id];
		};
		function stageAnswer(id, answer) {
			const s = st(id);
			s.answer = answer;
			delete s.defer;
			delete s.reopen;
		}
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
			stageAnswer(q.id, {
				kind: sameKeys(sorted, recKeys(q)) ? "accept" : "option",
				options: sorted
			});
		}
		function stageThread(id, text) {
			const s = st(id);
			s.thread = s.thread || [];
			s.thread.push(text);
			if (local.drafts[id]) delete local.drafts[id].thread;
		}
		function stageDefer(id) {
			const s = st(id);
			s.defer = true;
			delete s.answer;
			delete s.reopen;
		}
		function stageReopen(id) {
			const s = st(id);
			s.reopen = true;
			delete s.answer;
			delete s.defer;
		}
		function clearStaged(id) {
			const s = local.staged[id];
			if (s) {
				delete s.answer;
				delete s.defer;
				delete s.reopen;
				prune(id);
			}
		}
		function removeThread(id, i) {
			const s = local.staged[id];
			if (s && s.thread) {
				s.thread.splice(i, 1);
				prune(id);
			}
		}
		const pendingActions = (id) => local.pending.flatMap((pending) => pending.actions.filter((action) => "q" in action && action.q === id));
		const lastPending = () => local.pending[local.pending.length - 1] || null;
		const isExploring = (id) => pendingActions(id).some((action) => action.type === "explore");
		function pendingOfType(type) {
			return local.pending.flatMap((pending) => pending.actions.filter((action) => action.type === type));
		}
		const isVisualizing = () => pendingOfType("visualize").length > 0 || !!drawing() && !drawStuck();
		const useSubagent = () => local.subagent !== false;
		const isFinishing = () => pendingOfType("finish").length > 0;
		const allSettled = () => qs().length > 0 && !qs().some(isOpen);
		const unheard = () => false;
		function explicitStagedCount() {
			let n = local.vfeedback.length;
			for (const s of Object.values(local.staged)) n += (s.answer ? 1 : 0) + (s.defer ? 1 : 0) + (s.reopen ? 1 : 0) + (s.thread ? s.thread.length : 0);
			return n;
		}
		function stagedCount() {
			return explicitStagedCount() + typedNotes().length;
		}
		const typed = (draft, key) => draft && typeof draft[key] === "string" ? draft[key].trim() : "";
		const typedNotes = () => Object.entries(local.drafts).filter(([id, draft]) => typed(draft, "thread") && (id === "__visual" ? hasVisual() : !!byId(id))).map(([id, draft]) => ({
			id,
			text: typed(draft, "thread")
		}));
		const typedAnswers = () => Object.entries(local.drafts).filter(([id, draft]) => id !== "__visual" && typed(draft, "free") && byId(id)).map(([id]) => id);
		function carryTyped() {
			for (const { id, text } of typedNotes()) {
				if (id === "__visual") local.vfeedback.push(text);
				else {
					const s = st(id);
					s.thread = s.thread || [];
					s.thread.push(text);
				}
				delete local.drafts[id].thread;
			}
		}
		function stageFeedback(text) {
			local.vfeedback.push(text);
			if (local.drafts.__visual) delete local.drafts.__visual.thread;
		}
		function removeFeedback(i) {
			local.vfeedback.splice(i, 1);
		}
		function stagedQuestionActions(q, staged) {
			const actions = [];
			if (staged.reopen) actions.push({
				q,
				type: "reopen"
			});
			if (staged.defer) actions.push({
				q,
				type: "defer"
			});
			if (staged.answer) {
				const action = {
					q,
					type: "answer",
					kind: staged.answer.kind
				};
				if (staged.answer.option) action.option = staged.answer.option;
				if (staged.answer.options) action.options = staged.answer.options;
				if (staged.answer.text) action.text = staged.answer.text;
				actions.push(action);
			}
			for (const text of staged.thread || []) actions.push({
				q,
				type: "thread",
				text
			});
			return actions;
		}
		function buildActions() {
			const actions = [];
			for (const [id, staged] of Object.entries(local.staged)) actions.push(...stagedQuestionActions(id, staged));
			for (const text of local.vfeedback) actions.push({
				type: "visual-feedback",
				text,
				subagent: useSubagent()
			});
			return actions;
		}
		function workingGate(agent) {
			if (agent.status !== "working") return null;
			const ms = Date.now() - Date.parse(String(agent.since || 0));
			return ms > WORKING_GRACE_MS ? {
				disabled: false,
				why: `The agent has been working for ${fmtMs(ms)}; it may not be listening.`
			} : {
				disabled: true,
				why: ""
			};
		}
		function inFlightGate() {
			const lp = lastPending();
			if (!lp) return null;
			const ms = Date.now() - Date.parse(String(lp.at || 0));
			return ms > WORKING_GRACE_MS ? {
				disabled: false,
				why: `Send #${lp.seq} has waited ${fmtMs(ms)} for the agent; it may not be listening.`
			} : {
				disabled: true,
				why: ""
			};
		}
		function sendState(needStaged = true) {
			const agent = {};
			if (locked()) return {
				disabled: true,
				why: ""
			};
			if (needStaged && !stagedCount()) return {
				disabled: true,
				why: ""
			};
			return workingGate(agent) || inFlightGate() || {
				disabled: false,
				why: ""
			};
		}
		async function post(actions) {
			let response = null;
			let result = { ok: false };
			try {
				response = await fetch(withToken("/send"), {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({ actions })
				});
				result = await response.json().catch(() => ({ ok: false }));
			} catch {
				response = null;
			}
			if (!result.ok) sendError = "Send failed. Your staged items are still here.";
			return result.ok ? result : null;
		}
		async function send() {
			const { disabled } = sendState();
			if (disabled) return;
			carryTyped();
			const actions = buildActions();
			const result = await post(actions);
			if (result) {
				local.pending.push({
					seq: result.seq,
					at: (/* @__PURE__ */ new Date()).toISOString(),
					actions
				});
				local.staged = {};
				local.vfeedback = [];
				confirmFinish = false;
			}
		}
		async function finishNow() {
			if (sendState(false).disabled || isFinishing()) return;
			carryTyped();
			const finishAction = visual() ? {
				type: "finish",
				subagent: useSubagent()
			} : { type: "finish" };
			const actions = [...buildActions(), finishAction];
			const result = await post(actions);
			if (result) {
				local.pending.push({
					seq: result.seq,
					at: (/* @__PURE__ */ new Date()).toISOString(),
					actions
				});
				local.staged = {};
				local.vfeedback = [];
				confirmFinish = false;
			}
		}
		async function visualize() {
			if (sendState(false).disabled || isVisualizing()) return;
			const actions = [{
				type: "visualize",
				subagent: useSubagent()
			}];
			const result = await post(actions);
			if (result) {
				local.pending.push({
					seq: result.seq,
					at: (/* @__PURE__ */ new Date()).toISOString(),
					actions
				});
				local.view = "visualize";
			}
		}
		async function explore(id) {
			if (sendState(false).disabled || isExploring(id)) return;
			const actions = [{
				q: id,
				type: "explore"
			}];
			const result = await post(actions);
			if (result) local.pending.push({
				seq: result.seq,
				at: (/* @__PURE__ */ new Date()).toISOString(),
				actions
			});
		}
		const intentText = derived(() => "");
		const terms = derived(() => []);
		const levelled = derived(() => qs().some(levelOf));
		const projectLabel = derived(() => {
			const segments = String("").split(/[\\/]/).filter(Boolean);
			if (segments.length >= 2) return `${segments[segments.length - 1]} — ${segments[segments.length - 2]}`;
			return segments[0] || "";
		});
		const pageTitle = derived(() => {
			const baseTitle = "grill";
			return projectLabel() ? `${projectLabel()} — ${baseTitle}` : baseTitle;
		});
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
		const THEMES = [
			"system",
			"light",
			"dark"
		];
		function setTheme(value) {
			theme = value;
			document.documentElement.dataset.theme = value;
		}
		function cycleTheme() {
			setTheme(THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length]);
			fetch(withToken("/theme"), {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ theme })
			}).catch(() => {});
		}
		function onVisualize() {
			if (hasVisual()) local.view = activeView() === "visualize" ? "questions" : "visualize";
			else visualize();
		}
		function onQuestions() {
			if (local.view !== "questions") local.view = "questions";
		}
		const regenTitle = () => {
			const gate = sendState(false);
			return gate.disabled ? gate.why || "the agent is busy" : drawStuck() ? DRAW_STUCK_NOTE : "";
		};
		const selectedQ = derived(() => byId(selected));
		const stagedOf = (id) => local.staged[id] || {};
		const draftOf = (id) => local.drafts[id] || {};
		const isAnswerAction = (action) => action.type === "answer";
		const isDeferOrReopen = (action) => action.type === "defer" || action.type === "reopen";
		function mainViewModel(q) {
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
				yours: lv === "yours",
				pend,
				pendAnswer,
				pendBits: pend.filter(isDeferOrReopen).map((action) => action.type),
				exploring: isExploring(q.id),
				gate: sendState(false),
				hasOpts: hasOptsView(q, pendAnswer),
				picked: !!(q.status === "answered" && q.answer || staged.answer || pendAnswer)
			};
		}
		function discussionVM(q) {
			const staged = stagedOf(q.id);
			const thread = Array.isArray(q.thread) ? q.thread : [];
			const pendThread = pendingActions(q.id).filter((action) => action.type === "thread");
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
				empty: !hasExplore && !exploring && !thread.length && !pendThread.length && !stagedThread.length
			};
		}
		function onOptionClick(event, q, key) {
			const target = event.target;
			if (target instanceof Element && target.closest("a") || locked()) return;
			if (isMulti(q)) toggleOption(q, key);
			else stageAnswer(q.id, {
				kind: key === (q.rec || {}).option ? "accept" : "option",
				option: key
			});
		}
		function stagedEntryPart(id, staged) {
			const bits = [];
			if (staged.reopen) bits.push("reopen");
			if (staged.defer) bits.push("defer");
			if (staged.answer) bits.push(keysOf(staged.answer).length ? "→ " + keyLabel(staged.answer) : "→ text");
			if (staged.thread && staged.thread.length) bits.push(`+${staged.thread.length} msg`);
			return `${id.toUpperCase()} ${bits.join(" ")}`;
		}
		function stagedParts() {
			const parts = Object.entries(local.staged).map(([id, staged]) => stagedEntryPart(id, staged));
			if (local.vfeedback.length) parts.push(`visual +${local.vfeedback.length} msg`);
			return parts;
		}
		const sendGate = derived(() => {
			return sendState();
		});
		const sendCount = derived(stagedCount);
		const stagedItemCount = derived(explicitStagedCount);
		const hasTypedNote = derived(() => typedNotes().length > 0);
		const hasUnstagedAnswer = derived(() => typedAnswers().length > 0);
		const sendLabel = derived(() => sendCount() ? `Send ${sendCount()} to Agent` : "Send to Agent");
		const finishGate = derived(() => sendState(false));
		const finishReady = derived(() => allSettled() && {}.status !== "working" && !lastPending() && true);
		const finishTitle = derived(() => finishReady() ? "Every question is settled. Finish writes the design doc." : finishGate().disabled && finishGate().why ? finishGate().why : void 0);
		const sendWhy = derived(() => {
			if (locked()) return "Grill finished. Actions are locked.";
			if (sendError) return sendError;
			if (finishGate().why) return finishGate().why;
			if (finishGate().disabled) {
				const reason = agentWorking() ? "Send and Finish are unavailable while the agent is working." : lastPending() ? "Send and Finish are unavailable while a previous send is pending." : "Send and Finish are unavailable right now.";
				return sendCount() ? reason : `${reason} Nothing staged. Stage an item to enable Send.`;
			}
			if (sendGate().why) return sendGate().why;
			if (sendGate().disabled && !sendCount()) return "Nothing staged. Stage an item to enable Send.";
			return "";
		});
		const pageTopic = derived(() => "grill");
		const docPath = derived(() => "");
		const subagentHidden = derived(() => true);
		const showFinish = derived(() => false);
		const statusWorking = derived(() => agentWorking() && true);
		const headerTimer = derived(() => fmtMs(now - Date.parse(String({}.since || 0))));
		const visualDraft = derived(() => local.drafts.__visual || {});
		const feedbackVisual = derived(visual);
		const inVisualView = derived(() => activeView() === "visualize");
		derived(() => "No questions yet.");
		const isStaged = (id) => !!local.staged[id];
		const hasPendingNonExplore = (id) => pendingActions(id).some((action) => action.type !== "explore");
		function onSubagentChange(value) {
			local.subagent = value;
		}
		function onSelect(id) {
			selected = id;
		}
		function onStageText(id, text) {
			(local.drafts[id] = local.drafts[id] || {}).free = "";
			stageAnswer(id, {
				kind: "text",
				text
			});
		}
		function onFreeInput(id, value) {
			(local.drafts[id] = local.drafts[id] || {}).free = value;
		}
		function onGo(dependency) {
			if (byId(dependency)) selected = dependency;
		}
		function onFeedbackInput(value) {
			(local.drafts.__visual = local.drafts.__visual || {}).thread = value;
		}
		function onThreadInput(id, value) {
			(local.drafts[id] = local.drafts[id] || {}).thread = value;
		}
		function onFinishAsk() {
			confirmFinish = true;
		}
		function onFinishCancel() {
			confirmFinish = false;
		}
		head("1uha8ag", $$renderer, ($$renderer) => {
			$$renderer.title(($$renderer) => {
				$$renderer.push(`<title>${escape_html(pageTitle())}</title>`);
			});
		});
		PageHeader($$renderer, {
			banner: banner(),
			working: agentWorking(),
			topic: pageTopic(),
			docPath: docPath(),
			projectLabel: projectLabel(),
			intentText: intentText(),
			levelled: levelled(),
			terms: terms(),
			sPresent: false,
			view: activeView(),
			hasVisual: hasVisual(),
			visualVersion: hasVisual() ? Number(visual()?.version) : null,
			stale: !!visual()?.stale,
			viz: viz(),
			subagentHidden: subagentHidden(),
			useSubagent: useSubagent(),
			unheard: unheard(),
			agentDotClass: agentDotClass(),
			statusWorking: statusWorking(),
			statusTimer: headerTimer(),
			agentStatusText: agentStatusText(),
			theme,
			onVisualize,
			onQuestions,
			onSubagentChange,
			onCycleTheme: cycleTheme
		});
		$$renderer.push(`<!----> `);
		QuestionNav($$renderer, {
			S,
			rounds: rounds(),
			curRound: curRound(),
			selected,
			isStaged,
			hasPendingNonExplore,
			onSelect
		});
		$$renderer.push(`<!----> <main id="main">`);
		if (selectedQ()) {
			$$renderer.push("<!--[0-->");
			QuestionCard($$renderer, {
				q: selectedQ(),
				vm: mainViewModel(selectedQ()),
				axes: axes(),
				onOptionClick,
				onExplore: explore,
				onClearStaged: clearStaged,
				onStageText,
				onAcceptRec: (q) => stageKeys(q, recKeys(q)),
				onDefer: stageDefer,
				onReopen: stageReopen,
				onFreeInput,
				onGo
			});
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></main> `);
		VisualPane($$renderer, {
			v: visual(),
			hasVisual: hasVisual(),
			isVisualizing: isVisualizing(),
			drawStuck: drawStuck(),
			stuckNote: drawStuck() ? DRAW_STUCK_NOTE : "",
			regenDisabled: sendState(false).disabled,
			locked: locked(),
			regenTitle: regenTitle(),
			onRegenerate: visualize
		});
		$$renderer.push(`<!----> <aside id="aside">`);
		if (inVisualView()) {
			$$renderer.push("<!--[0-->");
			if (feedbackVisual()) {
				$$renderer.push("<!--[0-->");
				FeedbackPanel($$renderer, {
					v: feedbackVisual(),
					draft: visualDraft(),
					vfeedback: local.vfeedback,
					pendFeedback: pendingOfType("visual-feedback"),
					locked: locked(),
					onRemoveFeedback: removeFeedback,
					onFeedbackInput,
					onStageFeedback: stageFeedback
				});
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]-->`);
		} else if (selectedQ()) {
			$$renderer.push("<!--[1-->");
			DiscussionPanel($$renderer, {
				q: selectedQ(),
				vm: discussionVM(selectedQ()),
				onRemoveThread: removeThread,
				onThreadInput,
				onStageThread: stageThread
			});
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></aside> `);
		PageFooter($$renderer, {
			locked: locked(),
			stagedCount: stagedItemCount(),
			stagedParts: stagedParts(),
			hasTypedNote: hasTypedNote(),
			pending: lastPending(),
			pendingQueued: unheard(),
			hasUnstagedAnswer: hasUnstagedAnswer(),
			sendLabel: sendLabel(),
			sendWhy: sendWhy(),
			sendDisabled: sendGate().disabled,
			showFinish: showFinish(),
			finishing: isFinishing(),
			confirming: confirmFinish,
			finishDisabled: finishGate().disabled,
			finishReady: finishReady(),
			finishTitle: finishTitle(),
			onSend: send,
			onFinishAsk,
			onFinishNow: finishNow,
			onFinishCancel
		});
		$$renderer.push(`<!---->`);
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map