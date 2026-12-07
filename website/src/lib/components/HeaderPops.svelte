<script lang="ts">
  import { onMount } from "svelte";
  import { md } from "#lib/markdown.js";

  import type { Term } from "#lib/grill-types.js";
  // The Levels and Terms popovers of the page header, with their toggle buttons.
  // The header passes the levelled flag and the terms list; this component owns
  // the mutually exclusive open flags and the outside-click close, exactly as the
  // monolithic header did.
  interface Props {
    levelled: boolean;
    terms: Term[];
    sPresent: boolean;
  }
  let { levelled, terms, sPresent }: Props = $props();

  // Terms and levels popovers: mutually exclusive, closed by an outside click (see onMount).
  let termsOpen = $state(false);
  let levelsOpen = $state(false);

  // The old renderHeader dropped the open flag when the levels disappeared.
  $effect(() => { if (!levelled) levelsOpen = false; });

  onMount(() => {
    // Close the popovers on a click anywhere outside them or their toggle buttons. The ids stay
    // in this component's markup, so the document-level query is unchanged from the old page.
    const onDocClick = (e: MouseEvent): void => {
      const target = e.target;
      if (!(target instanceof Element)) return;
      if (!target.closest("#terms") && !target.closest("#terms-toggle")) termsOpen = false;
      if (!target.closest("#levels") && !target.closest("#levels-toggle")) levelsOpen = false;
    };
    document.addEventListener("click", onDocClick);
    return () => document.removeEventListener("click", onDocClick);
  });
</script>

<button id="levels-toggle" type="button" hidden={!levelled} onclick={() => { termsOpen = false; levelsOpen = !levelsOpen; }}>Levels</button>
<div id="levels" class:show={levelsOpen}><h4>Importance levels</h4>
  <div class="lv-row"><span class="sdot careful lvc-careful"></span><b>Decide carefully</b><span class="d">High stakes and a close call: your judgement changes the outcome.</span></div>
  <div class="lv-row"><span class="sdot yours lvc-yours"></span><b>Your call</b><span class="d">Taste or preference; the agent only has a lean.</span></div>
  <div class="lv-row"><span class="sdot check lvc-check"></span><b>Check</b><span class="d">Stakes are real but the answer is clear: read the why and confirm.</span></div>
  <div class="lv-row"><span class="sdot skim lvc-skim"></span><b>Skim</b><span class="d">Low stakes: accept unless something jumps out.</span></div>
</div>
<button id="terms-toggle" type="button" onclick={() => { levelsOpen = false; termsOpen = !termsOpen; }}>Terms{terms.length ? " · " + terms.length : ""}</button>
<div id="terms" class:show={termsOpen}>
  {#if sPresent}
    {#if terms.length}
      {#each terms as t}
        <div class="term"><b>{t.term}</b> — {@html md(t.def)}{#if t.avoid && t.avoid.length}<div class="avoid">Avoid: {t.avoid.join(", ")}</div>{/if}</div>
      {/each}
    {:else}
      <div class="term" style="color:var(--ink-3)">No terms yet. The agent adds vocabulary here as it settles.</div>
    {/if}
  {/if}
</div>
