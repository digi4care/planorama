<script lang="ts">
  import { CHECK } from "#lib/grill-view.js";
  import OptionBody from "#lib/components/OptionBody.svelte";

  import type { Axis, OptionState, Question, QuestionOption } from "#lib/grill-types.js";

  interface Props {
    q: Question;
    o: QuestionOption;
    os: OptionState;
    yours: boolean;
    axes: Axis[];
    locked: boolean;
    deemphasized: boolean;
    onOptionClick: (event: MouseEvent, q: Question, key: string) => void;
  }
  let { q, o, os, yours, axes, locked, deemphasized, onOptionClick }: Props = $props();
</script>

<!-- Pointer convenience only; .opt-select is the keyboard and assistive-technology control. -->
<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<li
  class="opt"
  class:rec={os.isRec && !yours}
  class:lean={os.isRec && yours}
  class:chosen={os.chosen}
  class:staged={os.staged}
  class:pending={os.pending}
  class:picked-secondary={deemphasized}
  data-opt={o.k}
  onclick={(e) => onOptionClick(e, q, o.k)}
>
  <button
    class="opt-select"
    type="button"
    aria-label={`Option ${o.k}`}
    aria-describedby={`opt-${q.id}-${o.k}-body`}
    aria-pressed={os.chosen || os.staged || os.pending}
    disabled={locked}
  >
    <span class="k">{o.k}</span>
  </button>
  <span class="opt-body" id={`opt-${q.id}-${o.k}-body`}><OptionBody o={o} os={os} yours={yours} axes={axes} /></span>
  {#if os.pending}
    <span class="check pending" aria-hidden="true"><span class="spin"></span></span>
  {:else}
    <span class="check" aria-hidden="true">{@html CHECK}</span>
  {/if}
</li>
