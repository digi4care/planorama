<script>
  import { LEVEL_NAMES } from "#lib/grill-view.js";

  // The importance line of the question card: the level banner and, when the
  // question carries one, the reason. The card passes the question and the
  // resolved level from its view model; this component owns no state.
  let { q, lv } = $props();
</script>

{#if lv}<div class="imp {lv}"><b>{LEVEL_NAMES[lv]}</b>{#if q.levelReason}<span class="why-l">{q.levelReason}</span>{/if}</div>{/if}
