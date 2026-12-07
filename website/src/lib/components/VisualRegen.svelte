<script lang="ts">
  // The regenerate control of the visual strip: a spinner while a regeneration
  // is running, otherwise the Regenerate button when the grill is not locked.
  // The strip passes the busy/locked flags, the button title, and the
  // callback; this component owns no state.
  interface Props {
    isVisualizing: boolean;
    locked: boolean;
    regenTitle: string;
    onRegenerate: () => Promise<void>;
  }
  let { isVisualizing, locked, regenTitle, onRegenerate }: Props = $props();
</script>

<span class="right">{#if isVisualizing}<span class="spin"></span> regenerating…{:else if !locked}<button type="button" id="regen" title={regenTitle || undefined} onclick={(e) => { e.preventDefault(); onRegenerate(); }}>Regenerate</button>{/if}</span>
