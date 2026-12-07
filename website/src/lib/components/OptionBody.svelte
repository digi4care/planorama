<script>
  import { md } from "#lib/markdown.js";
  import { ratingChips } from "#lib/grill-view.js";

  // The body of one option row: the recommendation tag, the markdown option
  // text, and the rating chips. The options list renders it inside the row's
  // text span; on a "your call" question the chips stay hidden, exactly as the
  // flat markup did. The chosen/staged/pending marks stay on the row itself.
  let { o, os, yours, axes } = $props();
</script>

{#if os.isRec}<div class="tag">{yours ? "My lean" : "Recommended"}</div>{/if}{@html md(o.text)}{#if !yours}{@const chips = ratingChips(o, axes)}{#if chips.length}<div class="chips">{#each chips as c}<span class="chip {c.cls}" title="{c.name}: {c.rating}">{c.name}</span>{/each}</div>{/if}{/if}
