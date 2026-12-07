<script>
  // The pending-send span of the staged summary: queued-until-an-agent-listens
  // or waiting-for-the-agent with a spinner. The summary passes the pending
  // send and its queued flag; this component owns no state.
  let { pending, pendingQueued } = $props();
</script>

{#if pending}<span class="sent">{#if pendingQueued}Sent #{pending.seq} · queued until an agent listens{:else}<span class="spin"></span>Sent #{pending.seq} · waiting for the agent{/if}</span>{/if}
