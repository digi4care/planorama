<script lang="ts">
  import type { PendingSend } from "#lib/grill-types.js";
  // Submitted work stays visible as queued or waiting until the agent handles it.
  interface Props {
    pending: PendingSend | null;
    pendingQueued: boolean;
  }
  let { pending, pendingQueued }: Props = $props();
</script>

{#if pending}<div class="summary-row pending-row" role="status"><span class="sent">{#if pendingQueued}Queued · no agent is listening{:else}Sent · waiting for agent{/if}</span>{#if pendingQueued}<span class="summary-helper">Delivered when an agent listens.</span>{/if}</div>{/if}
