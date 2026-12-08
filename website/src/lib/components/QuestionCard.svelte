<script lang="ts">
  import QuestionOptions from "#lib/components/QuestionOptions.svelte";
  import QuestionRec from "#lib/components/QuestionRec.svelte";
  import QuestionAnswer from "#lib/components/QuestionAnswer.svelte";
  import QuestionCrumb from "#lib/components/QuestionCrumb.svelte";
  import QuestionImportance from "#lib/components/QuestionImportance.svelte";
  import QuestionTitleRow from "#lib/components/QuestionTitleRow.svelte";
  import QuestionStagedLine from "#lib/components/QuestionStagedLine.svelte";
  import QuestionPendingLine from "#lib/components/QuestionPendingLine.svelte";
  import { isMulti } from "#lib/grill-view.js";
  import { md } from "#lib/markdown.js";
  import type { Axis, MainViewModel, Question } from "#lib/grill-types.js";

  // The main question card for one question. The page passes the question, the
  // view model built by its mainViewModel (staged/draft data, pending actions,
  // send gate), and the rating axes; every mutation (option click, explore,
  // staging text/defer/reopen, accepting the recommendation, jumping to a
  // dependency) goes back through a callback, so staging state ownership stays
  // with the page. This component adds no state of its own; the crumb,
  // importance, title/explore, staged, and pending lines, the option rows, the
  // recommendation block, and the answer region are focused child components.
  interface Props {
    q: Question;
    vm: MainViewModel;
    axes: Axis[];
    onOptionClick: (event: MouseEvent, q: Question, key: string) => void;
    onExplore: (id: string) => Promise<void>;
    onClearStaged: (id: string) => void;
    onStageText: (id: string, text: string) => void;
    onAcceptRec: (q: Question) => void;
    onDefer: (id: string) => void;
    onReopen: (id: string) => void;
    onFreeInput: (id: string, value: string) => void;
    onGo: (dependency: string) => void;
  }
  let { q, vm, axes, onOptionClick, onExplore, onClearStaged, onStageText, onAcceptRec, onDefer, onReopen, onFreeInput, onGo }: Props = $props();
</script>

<article class="card" class:locked={vm.lk} class:picked={vm.picked}>
  <div class="crumb"><QuestionCrumb {q} {onGo} /></div>
  <QuestionImportance q={q} lv={vm.lv} />
  <QuestionTitleRow q={q} vm={vm} onExplore={onExplore} />
  <p class="body">{@html md(q.body)}</p>
  {#if vm.hasOpts && isMulti(q)}<p class="multi-hint">Pick one or more</p>{/if}
  <QuestionOptions q={q} hasOpts={vm.hasOpts} s={vm.s} pendAnswer={vm.pendAnswer} yours={vm.yours} lk={vm.lk} picked={vm.picked} axes={axes} onOptionClick={onOptionClick} />
  <QuestionRec q={q} rec={vm.rec} yours={vm.yours} />
  <QuestionStagedLine q={q} s={vm.s} onClearStaged={onClearStaged} />
  <QuestionPendingLine pendBits={vm.pendBits} />
  <QuestionAnswer q={q} d={vm.d} rec={vm.rec} lk={vm.lk} onFreeInput={onFreeInput} onStageText={onStageText} onAcceptRec={onAcceptRec} onDefer={onDefer} onReopen={onReopen} />
</article>
