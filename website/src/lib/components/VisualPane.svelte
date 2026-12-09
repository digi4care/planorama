<script lang="ts">
  import { withToken } from "#lib/token.js";
  import VisualStrip from "#lib/components/VisualStrip.svelte";
  import type { VisualState } from "#lib/grill-types.js";

  // The visual pane: the version strip, the waiting state, and the sandboxed
  // iframe. The page passes the visual object and the busy/locked flags and
  // receives regenerate clicks; this component owns the iframe element and the
  // effect that reloads it only on a version bump.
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

  let frameEl = $state<HTMLIFrameElement | null>(null);
  let loadedVisual: string | null = null;
  // The iframe reloads only on a version bump, exactly as the old dataset.v check did: a
  // background redraw keeps the current frame, and version 0 (first draw still running) never
  // requests a file.
  // Set or clear the iframe source for a resolved version: null clears it
  // (no visual yet), anything else requests that version's file.
  function applyFrameSrc(node: HTMLIFrameElement, ver: string | null): void {
    if (ver === null) node.removeAttribute("src");
    else node.setAttribute("src", withToken(`/visual?v=${encodeURIComponent(ver)}`));
  }
  $effect(() => {
    const ver = v && hasVisual ? String(v.version) : null;
    if (!frameEl || ver === loadedVisual) return;
    loadedVisual = ver;
    applyFrameSrc(frameEl, ver);
  });
</script>

<section id="visual">
  <VisualStrip v={v} hasVisual={hasVisual} isVisualizing={isVisualizing} drawStuck={drawStuck} stuckNote={stuckNote} regenDisabled={regenDisabled} locked={locked} regenTitle={regenTitle} onRegenerate={onRegenerate} />
  <div id="visual-wait" role="status" hidden={hasVisual || (!v && !isVisualizing)}><span class="spin" aria-hidden="true"></span>Drawing the first version…</div>
  <iframe id="visual-frame" title="Visual" sandbox="allow-scripts" bind:this={frameEl} hidden={!hasVisual}></iframe>
</section>
