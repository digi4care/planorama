<script lang="ts">
  // The finish area of the footer: the idle Finish grill button, the confirming
  // yes/cancel pair, and the finishing spinner. The footer passes the show,
  // busy, and confirming flags, the gate pieces, and the three finish callbacks;
  // this component owns no state.
  interface Props {
    showFinish: boolean;
    finishing: boolean;
    confirming: boolean;
    finishDisabled: boolean;
    finishReady: boolean;
    finishTitle: string | undefined;
    onFinishAsk: () => void;
    onFinishNow: () => Promise<void>;
    onFinishCancel: () => void;
  }
  let { showFinish, finishing, confirming, finishDisabled, finishReady, finishTitle, onFinishAsk, onFinishNow, onFinishCancel }: Props = $props();
</script>

<span id="finish-area">
  {#if showFinish}{#if finishing}<button id="finish" type="button" disabled><span class="spin"></span>Finishing…</button>{:else if confirming}<span class="confirm">Finish this grill? Everything staged goes with it; the agent writes the design doc and stops.{" "}<button id="finish-yes" class="ready" type="button" onclick={onFinishNow}>Finish grill</button><button id="finish-no" type="button" onclick={onFinishCancel}>Cancel</button></span>{:else}<button id="finish" type="button" class:ready={finishReady} disabled={finishDisabled} title={finishTitle} onclick={onFinishAsk}>Finish grill</button>{/if}{/if}
</span>
