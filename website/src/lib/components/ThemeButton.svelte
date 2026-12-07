<script lang="ts">
  import type { Theme } from "#lib/grill-types.js";
  // The theme cycle button in the page header: system/light/dark icons with the
  // current mode label. The header passes the theme and the cycle callback; this
  // component owns no state.
  interface Props {
    theme: Theme;
    onCycleTheme: () => void;
  }
  let { theme, onCycleTheme }: Props = $props();

  const THEME_LABELS: Record<Theme, string> = { system: "System", light: "Light", dark: "Dark" };
</script>

<button id="theme-toggle" type="button" data-mode={theme} title="Theme: {theme} — click to change" aria-label="Theme: {theme} — click to change" onclick={onCycleTheme}>
  <svg class="i-system" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.3" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 1.7a6.3 6.3 0 0 1 0 12.6z" fill="currentColor"/></svg>
  <svg class="i-light" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="3.2" fill="none" stroke="currentColor" stroke-width="1.5"/><g stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M8 1v1.8M8 13.2V15M1 8h1.8M13.2 8H15M3 3l1.3 1.3M11.7 11.7L13 13M13 3l-1.3 1.3M4.3 11.7L3 13"/></g></svg>
  <svg class="i-dark" viewBox="0 0 16 16" aria-hidden="true"><path d="M13.5 9.5A6 6 0 0 1 6.5 2.5a5.5 5.5 0 1 0 7 7z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>
  <span class="mode-label">{THEME_LABELS[theme]}</span>
</button>
