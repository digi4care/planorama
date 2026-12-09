<script lang="ts">
  // The regenerate control of the visual strip: a spinner while a regeneration
  // is running, otherwise the Regenerate button when the grill is not locked.
  // The strip passes the busy/locked flags, the button title, and the
  // callback; this component owns no state.
  interface Props {
    isVisualizing: boolean;
    regenDisabled: boolean;
    locked: boolean;
    regenTitle: string;
    onRegenerate: () => Promise<void>;
  }
  let { isVisualizing, regenDisabled, locked, regenTitle, onRegenerate }: Props = $props();
</script>

<span class="right">{#if isVisualizing}<span class="spin" aria-hidden="true"></span><span role="status">Regenerating…</span>{:else if !locked}<button type="button" id="regen" title={regenTitle || undefined} disabled={regenDisabled} onclick={(e) => { e.preventDefault(); onRegenerate(); }}>Regenerate</button>{/if}</span>
