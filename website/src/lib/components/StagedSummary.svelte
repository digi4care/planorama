<script>
  import StagedSummaryLine from "#lib/components/StagedSummaryLine.svelte";

  // The staged summary line of the footer: what is staged, what was sent and is
  // queued or waiting for the agent, and the typed-but-unstaged warning. The
  // footer passes the pieces computed by the page; this component owns no
  // state and only chooses between the finished notice and the live sentence,
  // preserving the #staged-list hook on the footer.
  let { locked, sendCount, stagedParts, pending, pendingQueued, unstagedNote } = $props();
</script>

{#if locked}This grill is finished.{:else}<StagedSummaryLine sendCount={sendCount} stagedParts={stagedParts} pending={pending} pendingQueued={pendingQueued} unstagedNote={unstagedNote} />{/if}
