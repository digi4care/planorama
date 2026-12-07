<script lang="ts">
  import { visualKind } from "#lib/grill-view.js";
  import type { VisualState } from "#lib/grill-types.js";

  // The placeholder row of the visual strip while the first version is still
  // being drawn: the visual kind plus a "first version on its way" note. The
  // strip passes the visual; this component owns no state.
  interface Props {
    v: VisualState;
  }
  let { v }: Props = $props();
</script>

<span class="kind">{visualKind(v)}</span><span class="ver">first version on its way</span>
