<script lang="ts">
  import NavRounds from "#lib/components/NavRounds.svelte";
  import type { Round, StateSnapshot } from "#lib/grill-types.js";

  // Question navigation: rounds and items, with the staged/sent/answered mark per
  // question. The page passes the round list, the current selection, and two
  // lookups for the marks (they read the page's local state, so ownership stays
  // there); selection changes go back through onSelect. This component owns only
  // the nav element and the scroll-into-view effect, as the old page did.
  interface Props {
    S: StateSnapshot | null;
    rounds: Round[];
    curRound: number;
    selected: string | null;
    isStaged: (id: string) => boolean;
    hasPendingNonExplore: (id: string) => boolean;
    onSelect: (id: string) => void;
  }
  let { S, rounds, curRound, selected, isStaged, hasPendingNonExplore, onSelect }: Props = $props();

  let navEl: HTMLElement | null = null;

  // Keep the selected nav item in view when the selection or the round list changes, as
  // renderNav did after every render with scrollIntoView({ block: "nearest" }).
  $effect(() => {
    if (!selected || !S) return;
    navEl?.querySelector(".item.selected")?.scrollIntoView({ block: "nearest" });
  });
</script>

<nav id="nav" bind:this={navEl}>
  {#if !S}
    <div class="empty">Connecting…</div>
  {:else}
    <NavRounds S={S} rounds={rounds} curRound={curRound} selected={selected} isStaged={isStaged} hasPendingNonExplore={hasPendingNonExplore} onSelect={onSelect} />
  {/if}
</nav>
