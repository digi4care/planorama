<script lang="ts">
  import { timeOf, visualKind } from "#lib/grill-view.js";
  import VisualRegen from "#lib/components/VisualRegen.svelte";
  import VisualStripPending from "#lib/components/VisualStripPending.svelte";
  import type { VisualState } from "#lib/grill-types.js";

  // The version strip of the visual pane: the kind, the version/note/timestamp,
  // the out-of-date notice, and the regenerate control. The pane passes the
  // visual, the has-visual and busy/locked flags, and the regenerate title and
  // callback; this component owns no state.
  interface Props {
    v: VisualState | null;
    hasVisual: boolean;
    isVisualizing: boolean;
    locked: boolean;
    regenTitle: string;
    onRegenerate: () => Promise<void>;
  }
  let { v, hasVisual, isVisualizing, locked, regenTitle, onRegenerate }: Props = $props();
</script>

<div id="visual-strip">
  {#if v}
    {#if hasVisual}
      <span class="kind">{visualKind(v)}</span>
      <span class="ver"><b>v{v.version}</b>{v.note ? " · " + v.note : ""}{v.at ? " · " + timeOf(v.at) : ""}</span>
      {#if v.stale}<span id="visual-stale" role="status">Out of date · regenerate to include the latest decisions</span>{/if}
      <VisualRegen isVisualizing={isVisualizing} locked={locked} regenTitle={regenTitle} onRegenerate={onRegenerate} />
    {:else}
      <VisualStripPending v={v} />
    {/if}
  {/if}
</div>
