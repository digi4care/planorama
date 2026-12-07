<script lang="ts">
  // The one-line intent under the topic: click-to-expand when it overflows its
  // single line. The header passes the intent text; this component owns the
  // open/clamp state and the measurement, exactly as the monolithic header did.
  interface Props {
    intentText: string;
  }
  let { intentText }: Props = $props();

  // Clamp state of the one-line intent: measured after render, like the old renderHeader did.
  let intentOpen = $state(false);
  let intentClamped = $state(false);
  let intentEl: HTMLSpanElement | null = null;

  // Re-measure the intent clamp whenever its text or open state changes, as renderHeader did on
  // every render. The base style is already nowrap+hidden, so an unclamped overflow still measures.
  $effect(() => {
    const text = intentText, open = intentOpen;
    intentClamped = !!text && !!intentEl && !open && intentEl.scrollWidth > intentEl.clientWidth;
  });
  // The old renderHeader dropped the open flag when the intent disappeared.
  $effect(() => { if (!intentText) intentOpen = false; });
</script>

<!-- The intent line is click-to-expand, exactly as the old delegated handler had it. -->
<span id="intent" role="button" tabindex={intentText ? 0 : -1} bind:this={intentEl} class:show={!!intentText} class:open={intentOpen} class:clamped={intentClamped} title={intentText} onclick={() => { if (intentText) intentOpen = !intentOpen; }} onkeydown={(e) => { if (intentText && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); intentOpen = !intentOpen; } }}>{intentText}</span>
