<script lang="ts">
  import { stagedLineText } from "#lib/grill-view.js";
  import type { Question, StagedEntry } from "#lib/grill-types.js";

  // The staged line of the question card: the staged answer text plus the
  // clear control. The card passes the question and its staged state; clearing
  // goes back through onClearStaged, so staging state ownership stays with the
  // page. This component owns no state.
  interface Props {
    q: Question;
    s: StagedEntry;
    onClearStaged: (id: string) => void;
  }
  let { q, s, onClearStaged }: Props = $props();
</script>

{#if stagedLineText(s)}<div class="staged-line">{stagedLineText(s)}<button type="button" id="clear-staged" onclick={(e) => { e.preventDefault(); onClearStaged(q.id); }}>clear</button></div>{/if}
