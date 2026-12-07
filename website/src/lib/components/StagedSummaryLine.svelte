<script>
  import PendingSent from "#lib/components/PendingSent.svelte";

  // The live staged sentence of the footer summary: the staged count and
  // parts, the empty hint when nothing is staged, and the typed-but-unstaged
  // warning. The summary passes the pieces computed by the page; this
  // component owns no state and only lays the sentence out, preserving the
  // #unstaged-note hook.
  let { sendCount, stagedParts, pending, pendingQueued, unstagedNote } = $props();
</script>

{#if sendCount}<b>{sendCount} staged</b>{" · "}{stagedParts.join(" · ")}{#if pending}{" · "}{/if}{:else if !pending}Nothing staged. Pick an option or write in the discussion.{/if}<PendingSent {pending} {pendingQueued} />{#if unstagedNote}{" "}<span class="warn" id="unstaged-note">{unstagedNote}</span>{/if}
