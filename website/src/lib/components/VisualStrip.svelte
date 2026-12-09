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
    drawStuck: boolean;
    stuckNote: string;
    regenDisabled: boolean;
    locked: boolean;
    regenTitle: string;
    onRegenerate: () => Promise<void>;
  }
  let { v, hasVisual, isVisualizing, drawStuck, stuckNote, regenDisabled, locked, regenTitle, onRegenerate }: Props = $props();
</script>

<div id="visual-strip">
  {#if v}
    {#if hasVisual}
      <span class="kind">{visualKind(v)}</span>
      <span class="ver"><b>v{v.version}</b>{#if v.note}<span class="visual-note" title={v.note}> · {v.note}</span>{/if}{#if v.at}<span> · {timeOf(v.at)}</span>{/if}</span>
      {#if v.stale}
        <span id="visual-stale" class="visual-state" role="status">Out of date <span>regenerate to include the latest decisions</span></span>
      {:else if !isVisualizing}
        <span class="visual-ready visual-state" role="status">Ready</span>
      {/if}
      <VisualRegen isVisualizing={isVisualizing} regenDisabled={regenDisabled} locked={locked} regenTitle={regenTitle} onRegenerate={onRegenerate} />
    {:else}
      <VisualStripPending v={v} drawStuck={drawStuck} stuckNote={stuckNote} />
    {/if}
  {/if}
</div>
