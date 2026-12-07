<script lang="ts">
  import NavRound from "#lib/components/NavRound.svelte";
  import type { Round, StateSnapshot } from "#lib/grill-types.js";

  // The round list of the question nav: the session note, the waiting hint when
  // no rounds exist yet, and one group per round. The nav passes the session,
  // the rounds, the current round, and the mark lookups and selection callback
  // (they read the page's local state, so ownership stays there); this
  // component owns no state.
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
</script>

{#if S.note}<div class="note">{S.note}</div>{/if}
{#if !rounds.length}
  <div class="empty">Waiting for the first round…</div>
{:else}
  {#each rounds as [r, list] (r)}
    <NavRound r={r} list={list} curRound={curRound} selected={selected} isStaged={isStaged} hasPendingNonExplore={hasPendingNonExplore} onSelect={onSelect} />
  {/each}
{/if}
