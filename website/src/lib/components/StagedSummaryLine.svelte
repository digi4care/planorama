<script lang="ts">
  import type { PendingSend } from "#lib/grill-types.js";
  import PendingSent from "#lib/components/PendingSent.svelte";

  // Distinct rows explain explicit staged work, carried discussion drafts,
  // unstaged answers, and already-submitted sends.
  interface Props {
    stagedCount: number;
    stagedParts: string[];
    pending: PendingSend | null;
    pendingQueued: boolean;
    hasTypedNote: boolean;
    hasUnstagedAnswer: boolean;
  }
  let { stagedCount, stagedParts, pending, pendingQueued, hasTypedNote, hasUnstagedAnswer }: Props = $props();
</script>
<div class="summary-stack">
  {#if stagedCount || hasTypedNote}
    <div class="summary-row">
      <span class="summary-label">Will be sent</span>
      <b>{stagedCount} staged</b>
      {#each stagedParts as part}<span>{part}</span>{/each}
    </div>
  {/if}
  {#if hasTypedNote}<div class="summary-row">Draft note · included with Send or Finish</div>{/if}
  {#if hasUnstagedAnswer}
    <div class="summary-row summary-unstaged">
      <span id="unstaged-note">Free-text answer · not staged</span>
      <span class="summary-helper">Stage this answer to include it.</span>
    </div>
  {/if}
  <PendingSent {pending} {pendingQueued} />
</div>
