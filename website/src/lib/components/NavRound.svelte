<script>
  import NavItem from "#lib/components/NavItem.svelte";

  // One round group of the question nav: the round header (with the current
  // marker and the item count) and the question items of that round. The nav
  // passes the round number, its questions, the current round, and the mark
  // lookups and selection callback; this component owns no state.
  let { r, list, curRound, selected, isStaged, hasPendingNonExplore, onSelect } = $props();
</script>

<div class="round" class:current={r === curRound}><span>Round {r}{r === curRound ? " · current" : ""}</span><span>{list.length}</span></div>
{#each list as q (q.id)}
  <NavItem q={q} selected={selected} isStaged={isStaged} hasPendingNonExplore={hasPendingNonExplore} onSelect={onSelect} />
{/each}
