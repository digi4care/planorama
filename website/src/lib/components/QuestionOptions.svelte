<script lang="ts">
  import { md } from "#lib/markdown.js";
  import { CHECK, answeredText, isMulti, isTextAnswer, keysOf, recKeys } from "#lib/grill-view.js";
  import OptionBody from "#lib/components/OptionBody.svelte";

  import type { AnswerAction, Axis, OptionState, Question, QuestionOption, StagedEntry } from "#lib/grill-types.js";
  // The option list of the question card: one row per option with the
  // recommendation tag, the rating chips, and the chosen/staged/pending marks,
  // plus the recorded and in-flight free-text answer rows. The card passes the
  // question, its staged data, the in-flight answer, the "your call" flag, and
  // the rating axes; option clicks go back through onOptionClick. Only pure
  // per-option view state lives here.
  interface Props {
    q: Question;
    hasOpts: boolean;
    s: StagedEntry;
    pendAnswer: AnswerAction | null;
    yours: boolean;
    axes: Axis[];
    onOptionClick: (event: MouseEvent, q: Question, key: string) => void;
  }
  let { q, hasOpts, s, pendAnswer, yours, axes, onOptionClick }: Props = $props();

  // Per-option view state. A multi question shows one set at a time: the staged
  // set, else the one in flight, else the recorded one.
  function optionState(o: QuestionOption, q: Question, s: StagedEntry, pendAnswer: AnswerAction | null): OptionState {
    const shadow = isMulti(q) && (s.answer || pendAnswer);
    const staged = keysOf(s.answer).includes(o.k);
    return {
      isRec: recKeys(q).includes(o.k),
      chosen: !shadow && keysOf(q.answer).includes(o.k),
      staged,
      pending: !staged && !(isMulti(q) && s.answer) && keysOf(pendAnswer).includes(o.k),
    };
  }
</script>

{#if hasOpts}
  {@const answerText = answeredText(q)}
<ul class="opts">
  {#each q.options || [] as o (o.k)}
    {@const os = optionState(o, q, s, pendAnswer)}
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <li class="opt" class:rec={os.isRec && !yours} class:lean={os.isRec && yours} class:chosen={os.chosen} class:staged={os.staged} class:pending={os.pending} data-opt={o.k} onclick={(e) => onOptionClick(e, q, o.k)}><span class="k">{o.k}</span><span><OptionBody o={o} os={os} yours={yours} axes={axes} /></span>{#if os.pending}<span class="check pending"><span class="spin"></span></span>{:else}<span class="check">{@html CHECK}</span>{/if}</li>
  {/each}
  {#if answerText}<li class="opt chosen text-answer"><span class="k"></span><span><div class="tag">Your answer</div>{@html md(answerText)}</span><span class="check">{@html CHECK}</span></li>{/if}
  {#if isTextAnswer(pendAnswer)}<li class="opt pending text-answer"><span class="k"></span><span><div class="tag">Your answer · sending</div>{@html md(pendAnswer.text)}</span><span class="check pending"><span class="spin"></span></span></li>{/if}
</ul>
{/if}
