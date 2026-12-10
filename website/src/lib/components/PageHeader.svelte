<script lang="ts">
  import HeaderPops from "#lib/components/HeaderPops.svelte";
  import IntentLine from "#lib/components/IntentLine.svelte";
  import ThemeButton from "#lib/components/ThemeButton.svelte";
  import type { Banner, Term, Theme, ViewMode, VisualizeControl } from "#lib/grill-types.js";

  // Banner + header region. The page passes everything rendered here as props
  // (banner, topic/doc path, intent, level/terms popovers, visualize control,
  // subagent toggle, agent status, theme) and receives the button actions as
  // callbacks. The intent line and the terms/levels popovers own their local
  // open/clamp state in their own components; this header owns none, exactly as
  // the monolithic page did per region.
  interface Props {
    banner: Banner;
    working: boolean;
    topic: string;
    docPath: string;
    projectLabel: string;
    intentText: string;
    levelled: boolean;
    terms: Term[];
    sPresent: boolean;
    viz: VisualizeControl;
    view: ViewMode;
    hasVisual: boolean;
    visualVersion: number | null;
    stale: boolean;
    subagentHidden: boolean;
    useSubagent: boolean;
    unheard: boolean;
    agentDotClass: string;
    statusWorking: boolean;
    statusTimer: string;
    agentStatusText: string;
    theme: Theme;
    onVisualize: () => void;
    onQuestions: () => void;
    onSubagentChange: (value: boolean) => void;
    onCycleTheme: () => void;
  }
  let {
    banner,
    working,
    topic,
    docPath,
    projectLabel,
    intentText,
    levelled,
    terms,
    sPresent,
    viz,
    subagentHidden,
    view,
    hasVisual,
    visualVersion,
    stale,
    useSubagent,
    unheard,
    agentDotClass,
    statusWorking,
    statusTimer,
    agentStatusText,
    theme,
    onVisualize,
    onSubagentChange,
    onCycleTheme,
    onQuestions,
  }: Props = $props();
  const visualizePrimary = (): boolean => !hasVisual && !viz.disabled && !viz.hidden;
  function visualizeAriaLabel(): string {
    if (viz.spin) return "Visualizing…";
    if (!hasVisual) return "Visualize";
    return `Visualize, version ${visualVersion}${stale ? ", out of date" : ""}`;
  }
</script>

<div id="banner" class={banner.cls}>{banner.text}</div>
<header class:working={working}>
  <h1 id="topic">{topic}</h1>
  <div class="page-meta">
    <span class="path" id="doc-path">{docPath}</span>
    {#if projectLabel}
      <span class="path" id="project-context">Project: {projectLabel}</span>
    {/if}
  </div>
  <IntentLine intentText={intentText} />
  <HeaderPops levelled={levelled} terms={terms} sPresent={sPresent} />
  <div id="view-switch" role="group" aria-label="View">
    <button id="questions-view" type="button" aria-pressed={view === "questions"} onclick={onQuestions}>Questions</button>
    <button id="visualize" type="button" class:primary={visualizePrimary()} hidden={viz.hidden} disabled={viz.disabled} title={viz.title} aria-pressed={view === "visualize"} aria-label={visualizeAriaLabel()} onclick={onVisualize}>{#if viz.spin}<span class="spin" aria-hidden="true"></span>{/if}{viz.label}<span class="view-version" hidden={!hasVisual}>v{visualVersion}</span><span class="view-stale" aria-hidden="true" hidden={!hasVisual || !stale}>●</span></button>
  </div>
  <span id="subagent-opt" hidden={subagentHidden}><input type="checkbox" id="use-subagent" checked={useSubagent} onchange={(e) => { onSubagentChange(e.currentTarget.checked); }}><label for="use-subagent">Use subagent</label><button type="button" id="subagent-info" class="info" aria-label="Using subagents frees up your main context for grilling. You can switch this off once you are done grilling to make the visualization build faster." data-tip="Using subagents frees up your main context for grilling. You can switch this off once you are done grilling to make the visualization build faster.">i</button></span>
  <span class="status" title={unheard ? "Sends are saved. The agent picks them up when it listens again (on resume, it replays them in order)." : ""}><span class={agentDotClass} id="agent-dot"></span><span id="agent-status">{#if statusWorking}<span class="spin"></span> Agent working · {statusTimer}{:else}{agentStatusText}{/if}</span></span>
  <ThemeButton theme={theme} onCycleTheme={onCycleTheme} />
  <div id="progress"></div>
</header>
