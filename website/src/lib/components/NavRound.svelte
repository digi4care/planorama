<script lang="ts">
  import NavItem from "#lib/components/NavItem.svelte";
  import type { Question } from "#lib/grill-types.js";

  // One round group of the question nav: the round header (with the current
  // marker and the item count) and the question items of that round. The nav
  // passes the round number, its questions, the current round, and the mark
  // lookups and selection callback; this component owns no state.
  interface Props {
    r: number;
    list: Question[];
    curRound: number;
    selected: string | null;
    isStaged: (id: string) => boolean;
    hasPendingNonExplore: (id: string) => boolean;
    onSelect: (id: string) => void;
  }
  let { r, list, curRound, selected, isStaged, hasPendingNonExplore, onSelect }: Props = $props();
</script>

<div class="round" class:current={r === curRound}><span>Round {r}{r === curRound ? " · current" : ""}</span><span>{list.length}</span></div>
{#each list as q (q.id)}
  <NavItem q={q} selected={selected} isStaged={isStaged} hasPendingNonExplore={hasPendingNonExplore} onSelect={onSelect} />
{/each}
