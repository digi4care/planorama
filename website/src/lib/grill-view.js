// Pure view helpers shared by the grill page and its extracted components.
// Nothing here reads component state or touches the DOM: every function takes
// what it needs as an argument, so the page and the child components can reuse
// the same definitions without a shared store.

// Importance levels: how much attention a question deserves. Within a round the list sorts where
// your judgment matters first; a question with no level sorts with Check, and a round with no
// levels at all keeps its order, so an older session looks exactly as it did.
export const LEVEL_NAMES = {
  careful: "Decide carefully",
  yours: "Your call",
  check: "Check",
  skim: "Skim",
};
const LEVEL_RANK = { careful: 0, yours: 1, check: 2, skim: 3 };
export const levelOf = (q) =>
  q && typeof q.level === "string" && Object.hasOwn(LEVEL_NAMES, q.level) ? q.level : null;
export const byLevel = (list) =>
  !list.some(levelOf)
    ? list
    : list
        .slice()
        .sort(
          (a, b) =>
            LEVEL_RANK[levelOf(a) || "check"] - LEVEL_RANK[levelOf(b) || "check"] ||
            String(a.id).localeCompare(String(b.id), undefined, { numeric: true }),
        );
export const navItemTitle = (q, lv) =>
  LEVEL_NAMES[lv] + (q.levelReason ? " · " + q.levelReason : "");

export const isOpen = (q) => q.status === "open" || q.status === "reopened";

export const timeOf = (iso) => {
  const d = new Date(iso);
  return isNaN(d) ? "" : d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};
export const fmtMs = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`;
};

// A multi question takes a set of options: rec.options and answer.options. A single one
// takes rec.option and answer.option. keysOf reads either shape, so callers need not care.
export const isMulti = (q) => !!(q && q.multi);
export const keysOf = (x) =>
  x && Array.isArray(x.options) ? x.options : x && x.option ? [x.option] : [];
export const recKeys = (q) => keysOf(q && q.rec);
export const sameKeys = (a, b) => a.length === b.length && a.every((k) => b.includes(k));
export const keyLabel = (x) => keysOf(x).join(" + ");
export const listOf = (x) => (Array.isArray(x) ? x : []);

// A recorded free-text answer renders as an extra row under the options, as does one in flight.
export const answeredText = (q) =>
  q.status === "answered" && q.answer && q.answer.kind === "text" && q.answer.text;
export const isTextAnswer = (a) => !!a && a.kind === "text" && !!a.text;
// The old optsHtml string was truthy when there was any option or a recorded or in-flight
// text answer; the multi hint and the opts list both keyed off that.
export const hasOptsView = (q, pendAnswer) =>
  (q.options || []).length > 0 || !!answeredText(q) || isTextAnswer(pendAnswer);

export const CHECK =
  '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="10" fill="currentColor"/><path d="M6 10.4l2.6 2.6L14 7.4" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// Ratings: each option scored good|mixed|poor|na on the grill's axes (these four unless the agent
// replaced them at the start). One chip per rated axis, in axis order; "na" and unrated axes show none.
const DEFAULT_AXES = [
  { key: "ux", name: "User experience" },
  { key: "correct", name: "Technical correctness" },
  { key: "risk", name: "Risk" },
  { key: "cost", name: "Cost" },
];
export const axesOf = (S) =>
  S && Array.isArray(S.axes) && S.axes.length
    ? S.axes.filter((a) => a && typeof a.key === "string")
    : DEFAULT_AXES;
const RATING_CLASS = { good: "g", mixed: "x", poor: "p" };
// One chip per rated axis, in axis order; "na" and unrated axes show none. The template
// renders the chips and their .chips wrapper from this data.
export function ratingChips(o, axes) {
  const r = o && o.ratings && typeof o.ratings === "object" ? o.ratings : null;
  if (!r) return [];
  return axes
    .filter((a) => typeof r[a.key] === "string" && Object.hasOwn(RATING_CLASS, r[a.key]))
    .map((a) => ({ cls: RATING_CLASS[r[a.key]], name: a.name, rating: r[a.key] }));
}

// One-line summary of a staged entry for the question card's staged line.
export function stagedLineText(s) {
  if (s.defer) return "Staged: defer this question";
  if (s.reopen) return "Staged: reopen this question";
  if (!s.answer) return "";
  if (s.answer.kind === "accept") return `Staged: accept ${keyLabel(s.answer)}`;
  const keys = keysOf(s.answer);
  return keys.length > 1
    ? `Staged: options ${keyLabel(s.answer)}`
    : keys.length
      ? `Staged: option ${keyLabel(s.answer)}`
      : `Staged text: “${s.answer.text}”`;
}

export const visualKind = (v) => (v.kind === "diagram" ? "Diagram" : "Prototype");
