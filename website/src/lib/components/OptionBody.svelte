<script lang="ts">
  import { md } from "#lib/markdown.js";
  import { ratingChips } from "#lib/grill-view.js";

  import type { Axis, OptionState, QuestionOption } from "#lib/grill-types.js";
  // The body of one option row: the recommendation tag, the markdown option
  // text, and the rating chips. The options list renders it inside the row's
  // text span; on a "your call" question the chips stay hidden, exactly as the
  // flat markup did. The chosen/staged/pending marks stay on the row itself.
  interface Props {
    o: QuestionOption;
    os: OptionState;
    yours: boolean;
    axes: Axis[];
  }
  type OptionBadge = { className: string; label: string };

  function getOptionBadges(optionState: OptionState, isUserLean: boolean): OptionBadge[] {
    const badges: OptionBadge[] = [];

    if (optionState.isRec) {
      badges.push({ className: "tag", label: isUserLean ? "My lean" : "Recommended" });
    }

    if (optionState.chosen) {
      badges.push({ className: "opt-state chosen", label: "Chosen" });
    } else if (optionState.staged) {
      badges.push({ className: "opt-state staged", label: "Staged" });
    } else if (optionState.pending) {
      badges.push({ className: "opt-state pending", label: "Sent · waiting" });
    }

    return badges;
  }

  let { o, os, yours, axes }: Props = $props();
  const optionBadges = $derived(getOptionBadges(os, yours));
  const chips = $derived(yours ? [] : ratingChips(o, axes));

</script>
{#if optionBadges.length}
  <div class="opt-topline">
    {#each optionBadges as badge}
      <span class={badge.className}>{badge.label}</span>
    {/each}
  </div>
{/if}

{@html md(o.text)}

{#if chips.length}
  <div class="chips">
    {#each chips as c}
      <span class="chip {c.cls}" title="{c.name}: {c.rating}">{c.name}</span>
    {/each}
  </div>
{/if}
