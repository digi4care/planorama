<script lang="ts">
  import { visualKind } from "#lib/grill-view.js";
  import ThreadMessages from "#lib/components/ThreadMessages.svelte";
  import { threadScroll } from "#lib/threadScroll.svelte.js";
  import type { Draft, VisualFeedbackAction, VisualState } from "#lib/grill-types.js";

  // Visual-feedback aside for the visualize view: the visual's message thread
  // (recorded, in-flight, staged feedback) and the compose box. The page passes
  // the visual, the draft, and callbacks for the mutations; this component owns
  // the message list element and its scroll-follow effect.
  interface Props {
    v: VisualState;
    draft: Draft;
    vfeedback: string[];
    pendFeedback: VisualFeedbackAction[];
    locked: boolean;
    onRemoveFeedback: (index: number) => void;
    onFeedbackInput: (value: string) => void;
    onStageFeedback: (text: string) => void;
  }
  let { v, draft, vfeedback, pendFeedback, locked, onRemoveFeedback, onFeedbackInput, onStageFeedback }: Props = $props();

  // The bottom-follow scroll behavior (shared with the discussion panel) lives in
  // threadScroll; the feedback thread is a single stream, so its key is constant.
  const msgs = threadScroll(() => "visual", () => { void v; void vfeedback; void pendFeedback; });

  const thread = $derived(Array.isArray(v && v.thread) ? v.thread : []);
</script>

<div class="head"><h3>Visual feedback</h3><div class="sub">{visualKind(v)} · v{v.version}<span class="count">{thread.length} message{thread.length === 1 ? "" : "s"}</span></div></div>
<div class="msgs" bind:this={msgs.el}>
  <ThreadMessages thread={thread} pendThread={pendFeedback} stagedThread={vfeedback} locked={locked} rmAttr="rmf" onRemove={onRemoveFeedback} />
  {#if !thread.length && !pendFeedback.length && !vfeedback.length}
    <div class="empty-thread">Nothing yet. Say what is wrong or missing in the visual; the agent redraws it on the next send. If a note contradicts an answered question, that question is reopened for you.</div>
  {/if}
</div>
{#if !locked}
  <div class="compose"><textarea id="feedback-in" placeholder="Feedback on the visual…" value={draft.thread || ""} oninput={(e) => { onFeedbackInput(e.currentTarget.value); }}></textarea><button id="stage-feedback" type="button" title="Stage feedback (⌘↩)" onclick={() => { const t = (draft.thread || "").trim(); if (t) onStageFeedback(t); }}>Add feedback</button></div>
{/if}
