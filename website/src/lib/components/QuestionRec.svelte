<script>
  import { md } from "#lib/markdown.js";
  import { keyLabel, recKeys } from "#lib/grill-view.js";

  // The recommendation block of the question card: the "why" line for the
  // recommended option, the lean line for a Your call question, or the plain
  // suggestion text. The card passes the question, its recommendation, and the
  // "your call" flag; the block renders nothing when there is nothing to say.
  let { q, rec, yours } = $props();
</script>

{#if recKeys(q).length && yours}<p class="why lean"><b>Leaning {keyLabel(rec)}.</b> {@html md(rec.why)}</p><p class="note-taste">This one is yours: the axes do not separate these options, so there are no ratings.</p>{:else if recKeys(q).length}<p class="why"><b>Why {keyLabel(rec)}.</b> {@html md(rec.why)}</p>{:else if rec.text}<p class="why"><b>Suggested.</b> {@html md(rec.text)}{#if rec.why} — {@html md(rec.why)}{/if}</p>{:else if rec.why}<p class="why">{@html md(rec.why)}</p>{/if}
