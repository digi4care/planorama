<script lang="ts">
  import { CHECK, LEVEL_NAMES, keyLabel, levelOf, navItemTitle } from "#lib/grill-view.js";
  import type { Question } from "#lib/grill-types.js";

  // One question item in the nav: the id, the title, the staged/sent/answered
  // mark, and the importance sword. The nav passes the question, the current
  // selection, and the two mark lookups (they read the page's local state, so
  // ownership stays there); selection goes back through onSelect.
  interface Props {
    q: Question;
    selected: string | null;
    isStaged: (id: string) => boolean;
    hasPendingNonExplore: (id: string) => boolean;
    onSelect: (id: string) => void;
  }
  let { q, selected, isStaged, hasPendingNonExplore, onSelect }: Props = $props();

  const lv = $derived(levelOf(q));
</script>

<div class="item" role="button" tabindex="0" aria-current={q.id === selected ? "true" : undefined} class:selected={q.id === selected} data-q={q.id} title={lv ? navItemTitle(q, lv) : undefined} onclick={() => { onSelect(q.id); }} onkeydown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(q.id); } }}><span class="id">{q.id.toUpperCase()}</span><span class="t">{q.title}{#if q.updated}<span class="updated-mark">updated</span>{/if}</span>{#if isStaged(q.id)}<span class="mark staged">staged</span>{:else if hasPendingNonExplore(q.id)}<span class="mark pending"><span class="spin"></span>sent</span>{:else}<span class="mark {q.status}">{#if q.status === "answered"}{@html CHECK}{keyLabel(q.answer) || "text"}{:else}{q.status}{/if}</span>{/if}{#if lv === "careful" || lv === "yours"}<span class="sword lvc-{lv}" class:done={q.status === "answered"}>{LEVEL_NAMES[lv]}</span>{/if}</div>
