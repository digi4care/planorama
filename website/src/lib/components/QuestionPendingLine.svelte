<script lang="ts">
  // The pending line of the question card: what was sent on this question and
  // is waiting for the agent. The card passes the pending pieces from its view
  // model; this component owns no state.
  interface Props {
    pendBits: Array<"defer" | "reopen">;
  }
  let { pendBits }: Props = $props();
</script>

{#if pendBits.length}<div class="pending-line"><span class="spin"></span>Sent: {pendBits.join(", ")} this question · waiting for the agent</div>{/if}
