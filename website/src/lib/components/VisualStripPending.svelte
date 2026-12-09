<script lang="ts">
  import { visualKind } from "#lib/grill-view.js";
  import type { VisualState } from "#lib/grill-types.js";

  // The placeholder row of the visual strip while the first version is still
  // being drawn: the visual kind plus a "first version on its way" note. The
  // strip passes the visual; this component owns no state.
  interface Props {
    v: VisualState;
    drawStuck: boolean;
    stuckNote: string;
  }
  let { v, drawStuck, stuckNote }: Props = $props();
</script>

<span class="kind">{visualKind(v)}</span><span class="ver">first version on its way</span>{#if drawStuck}<span id="visual-stuck" class="visual-state" role="status">{stuckNote}</span>{/if}
