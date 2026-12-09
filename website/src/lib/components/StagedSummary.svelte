<script lang="ts">
  import type { PendingSend } from "#lib/grill-types.js";
  import StagedSummaryLine from "#lib/components/StagedSummaryLine.svelte";

  // The footer owns the status stack and this component chooses whether to
  // render it; locked actions are explained by the footer's canonical reason.
  interface Props {
    locked: boolean;
    stagedCount: number;
    stagedParts: string[];
    pending: PendingSend | null;
    pendingQueued: boolean;
    hasTypedNote: boolean;
    hasUnstagedAnswer: boolean;
  }
  let { locked, stagedCount, stagedParts, pending, pendingQueued, hasTypedNote, hasUnstagedAnswer }: Props = $props();
</script>

{#if !locked}<StagedSummaryLine {stagedCount} {stagedParts} {pending} {pendingQueued} {hasTypedNote} {hasUnstagedAnswer} />{/if}
