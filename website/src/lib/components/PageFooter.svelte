<script lang="ts">
  import FinishArea from "#lib/components/FinishArea.svelte";
  import StagedSummary from "#lib/components/StagedSummary.svelte";
  import type { PendingSend } from "#lib/grill-types.js";

  // Footer: the staged summary, the send gate/why, the finish area, and the Send
  // button. The page passes the derived send/finish gates and staged summary
  // pieces and receives the actions (send, finish ask/confirm/cancel) as
  // callbacks; this component owns no state.
  interface Props {
    locked: boolean;
    stagedCount: number;
    stagedParts: string[];
    hasTypedNote: boolean;
    pending: PendingSend | null;
    pendingQueued: boolean;
    hasUnstagedAnswer: boolean;
    sendLabel: string;
    sendWhy: string;
    sendDisabled: boolean;
    showFinish: boolean;
    finishing: boolean;
    confirming: boolean;
    finishDisabled: boolean;
    finishReady: boolean;
    finishTitle: string | undefined;
    onSend: () => Promise<void>;
    onFinishAsk: () => void;
    onFinishNow: () => Promise<void>;
    onFinishCancel: () => void;
  }
  let {
    locked,
    stagedCount,
    stagedParts,
    hasTypedNote,
    pending,
    pendingQueued,
    hasUnstagedAnswer,
    sendLabel,
    sendWhy,
    sendDisabled,
    showFinish,
    finishing,
    confirming,
    finishDisabled,
    finishReady,
    finishTitle,
    onSend,
    onFinishAsk,
    onFinishNow,
    onFinishCancel,
  }: Props = $props();
</script>

<footer>
  <div class="footer-status">
    <div class="staged-list" id="staged-list"><StagedSummary locked={locked} {stagedCount} {stagedParts} pending={pending} {pendingQueued} {hasTypedNote} {hasUnstagedAnswer} /></div>
  </div>
  <span class="warn" id="send-why">{sendWhy}</span>
  <div class="footer-actions">
    <span class="hint">⌘↩ send</span>
    <FinishArea showFinish={showFinish} finishing={finishing} confirming={confirming} finishDisabled={finishDisabled} finishReady={finishReady} finishTitle={finishTitle} onFinishAsk={onFinishAsk} onFinishNow={onFinishNow} onFinishCancel={onFinishCancel} />
    <button class="primary" id="send" type="button" disabled={sendDisabled} onclick={onSend}>{sendLabel}</button>
  </div>
</footer>
