<script lang="ts">
  import ThreadMessages from "#lib/components/ThreadMessages.svelte";
  import { threadScroll } from "#lib/threadScroll.svelte.js";
  import ExploreTable from "#lib/components/ExploreTable.svelte";
  import type { DiscussionViewModel, Question, ThreadAction } from "#lib/grill-types.js";

  // Discussion aside for the selected question: the explore table, the message
  // thread (recorded, in-flight, staged), and the compose box. The page passes
  // the question, the discussion view model, and callbacks for the mutations;
  // this component owns the message list element and its scroll-follow effect.
  interface Props {
    q: Question;
    vm: DiscussionViewModel;
    onRemoveThread: (id: string, index: number) => void;
    onThreadInput: (id: string, value: string) => void;
    onStageThread: (id: string, text: string) => void;
  }
  let { q, vm, onRemoveThread, onThreadInput, onStageThread }: Props = $props();

  // The bottom-follow scroll behavior (shared with the feedback panel) lives in
  // threadScroll; the discussion thread key is the question plus the explore
  // timestamp, so a question switch or a new pros-and-cons table resets to the top.
  const msgs = threadScroll(
    () => "q:" + q.id + (q.explore ? "|x" + (q.explore.at || "") : ""),
    () => { void q; void vm; },
  );
</script>

<div class="head"><h3>Discussion</h3><div class="sub">{q.id.toUpperCase()} · {q.title}<span class="count">{vm.countText}</span></div></div>
<div class="msgs" bind:this={msgs.el}>
  {#if vm.explore}
    <ExploreTable q={q} explore={vm.explore} />
  {/if}
  {#if vm.exploring}<div class="explore-wait"><span class="spin"></span> Exploring: the agent is writing a pros and cons table for this question.</div>{/if}
  <ThreadMessages thread={vm.thread} pendThread={vm.pendThread} stagedThread={vm.stagedThread} locked={vm.lk} rmAttr="rm" onRemove={(i) => onRemoveThread(q.id, i)} />
  {#if vm.empty}
    <div class="empty-thread">Nothing yet. Ask anything about this question; the agent answers here on the next send.</div>
  {/if}
</div>
{#if !vm.lk}
  <div class="compose"><textarea id="thread-in" placeholder="Dig deeper on {q.id.toUpperCase()}…" value={vm.d.thread || ""} oninput={(e) => { onThreadInput(q.id, e.currentTarget.value); }}></textarea><button id="stage-thread" type="button" title="Stage message (⌘↩)" onclick={() => { const t = (vm.d.thread || "").trim(); if (t) onStageThread(q.id, t); }}>Add to discussion</button></div>
{/if}
