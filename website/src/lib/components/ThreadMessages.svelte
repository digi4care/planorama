<script lang="ts">
  import { md } from "#lib/markdown.js";
  import { timeOf } from "#lib/grill-view.js";

  import type { ThreadAction, ThreadMessage } from "#lib/grill-types.js";
  // The message rows shared by the discussion and feedback panels: the recorded
  // thread, its in-flight copies, and the staged rows with a remove button each.
  // The panel passes the three lists, its locked flag, which data attribute the
  // remove buttons carry ("rm" for a discussion thread keyed by question, "rmf"
  // for visual feedback), and a remove callback taking the staged row index.
  interface Props {
    thread: ThreadMessage[];
    pendThread: ThreadAction[];
    stagedThread: string[];
    locked: boolean;
    rmAttr: "rm" | "rmf";
    onRemove: (index: number) => void;
  }
  let { thread, pendThread, stagedThread, locked, rmAttr, onRemove }: Props = $props();
</script>

{#each thread as m}
  <article class="msg" class:agent={m.who === "agent"} class:user={m.who !== "agent"}><div class="who">{m.who}{m.at ? " · " + timeOf(m.at) : ""}</div><div class="text">{@html md(m.text)}</div></article>
{/each}
{#each pendThread as a}
  <article class="msg user pending"><div class="who"><span class="spin" aria-hidden="true"></span>you · sending</div><div class="text">{@html md(a.text)}</div></article>
{/each}
{#each stagedThread as t, i}
  <article class="msg user staged"><div class="who">you · staged</div><div class="text">{@html md(t)}</div>{#if !locked}<button type="button" class="rm" data-rm={rmAttr === "rm" ? i : undefined} data-rmf={rmAttr === "rmf" ? i : undefined} aria-label={`Remove staged message ${i + 1}`} title="Remove staged message" onclick={(e) => { e.preventDefault(); onRemove(i); }}>×</button>{/if}</article>
{/each}
