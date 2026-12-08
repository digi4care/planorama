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
  const recommended = $derived(new Set(recKeys(q)));
</script>

<section class="explore-result" aria-labelledby="explore-results-title">
  <h4 id="explore-results-title" class="explore-head">Pros and cons{explore.at ? " · " + timeOf(explore.at) : ""}</h4>
  <table class="procon" aria-labelledby="explore-results-title"><thead><tr><th scope="col">Option</th><th scope="col">Pros</th><th scope="col">Cons</th></tr></thead><tbody>
    {#each explore.rows as r}
      <tr><th scope="row" class="k" class:rec={recommended.has(r.option)}>{r.option}{#if recommended.has(r.option)}<span class="rec-mark">Recommended</span>{/if}</th><td class="pro"><ul>{#each listOf(r.pros) as x}<li>{@html md(x)}</li>{/each}</ul></td><td class="con"><ul>{#each listOf(r.cons) as x}<li>{@html md(x)}</li>{/each}</ul></td></tr>
    {/each}
  </tbody></table>
</section>
