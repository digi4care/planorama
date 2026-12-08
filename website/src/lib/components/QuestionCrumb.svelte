<script lang="ts">
  import type { Question } from "#lib/grill-types.js";
  // The crumb line of the question card: the question id, the round, the
  // dependency chain (each dependency keeps its data-go jump button), and the
  // updated/deferred/reopened status tags. The card renders it as the first
  // line of the article; dependency jumps go back through onGo, so selection
  // ownership stays with the page.
  interface Props {
    q: Question;
    onGo: (dependency: string) => void;
  }
  let { q, onGo }: Props = $props();
</script>

<span class="crumb-id">{q.id.toUpperCase()}</span><span>Round {q.round}</span>{#if q.deps && q.deps.length}<span>After {#each q.deps as dep, i}{i > 0 ? ", " : ""}<button type="button" data-go={dep} onclick={(e) => { e.preventDefault(); onGo(dep); }}>{dep.toUpperCase()}</button>{/each}</span>{:else}<span>Root</span>{/if}<span class="q-status {q.status}">{q.status}</span>{#if q.updated}<span class="upd">recommendation updated</span>{/if}
