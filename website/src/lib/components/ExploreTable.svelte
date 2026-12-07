<script lang="ts">
  import { md } from "#lib/markdown.js";
  import { listOf, recKeys, timeOf } from "#lib/grill-view.js";

  import type { ExploreResult, Question } from "#lib/grill-types.js";
  // The pros-and-cons table of an explore result: one row per option with the
  // recommendation highlight on the option key. The discussion panel renders it
  // when the view model says an explore table exists; this component owns no
  // state and only formats rows from the explore payload and the question.
  interface Props {
    q: Question;
    explore: ExploreResult;
  }
  let { q, explore }: Props = $props();
</script>

<div class="explore-head">Pros and cons{explore.at ? " · " + timeOf(explore.at) : ""}</div>
<table class="procon"><thead><tr><th></th><th>Pros</th><th>Cons</th></tr></thead><tbody>
  {#each explore.rows as r}
    <tr><td class="k" class:rec={recKeys(q).includes(r.option)}>{r.option}</td><td class="pro"><ul>{#each listOf(r.pros) as x}<li>{@html md(x)}</li>{/each}</ul></td><td class="con"><ul>{#each listOf(r.cons) as x}<li>{@html md(x)}</li>{/each}</ul></td></tr>
  {/each}
</tbody></table>
