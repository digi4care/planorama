<script>
  import { isMulti, isOpen, keyLabel, recKeys } from "#lib/grill-view.js";

  // The answer region of the question card: the free-text box with its Stage
  // text button and the action links below it (accept the recommendation, defer
  // or reopen). The card passes the question, its draft, the recommendation,
  // and the mutation callbacks; staging state ownership stays with the page.
  let { q, d, rec, lk, onFreeInput, onStageText, onAcceptRec, onDefer, onReopen } = $props();
</script>

{#if !lk}
  <div class="answer-row">
    <textarea id="free" placeholder={q.status === "answered" ? "Change your answer, or add nuance…" : (q.options || []).length ? "Free-text answer, if none of the options fit…" : "Your answer…"} value={d.free || ""} oninput={(e) => { onFreeInput(q.id, e.target.value); }}></textarea>
    <button id="stage-text" type="button" title="Stage text (⌘↩)" onclick={() => { const t = (d.free || "").trim(); if (t) onStageText(q.id, t); }}>Stage text</button>
  </div>
  <div class="links">{#if isMulti(q) && recKeys(q).length > 1}<button type="button" id="accept-rec" onclick={(e) => { e.preventDefault(); onAcceptRec(q); }}>Accept the recommended {keyLabel(rec)}</button>{/if}{#if isOpen(q)}<button type="button" id="defer" onclick={(e) => { e.preventDefault(); onDefer(q.id); }}>Defer this question</button>{:else}<button type="button" id="reopen" onclick={(e) => { e.preventDefault(); onReopen(q.id); }}>Reopen this question</button>{/if}</div>
{/if}
