<script>
  // The question card title row: the heading plus the explore-deeper control,
  // shown only when the question has options and is not locked. The card
  // passes the question and the view-model flags (exploring, send gate);
  // explore clicks go back through onExplore, so state ownership stays with
  // the page. This component owns no state.
  let { q, vm, onExplore } = $props();
</script>

<div class="title-row"><h2>{q.title}</h2>{#if (q.options || []).length && !vm.lk}<button id="explore" type="button" disabled={vm.exploring || vm.gate.disabled} title={vm.gate.disabled && vm.gate.why ? vm.gate.why : undefined} onclick={() => onExplore(q.id)}>{#if vm.exploring}<span class="spin"></span> Exploring…{:else}{q.explore ? "Explore again" : "Explore deeper"}{/if}</button>{/if}</div>
