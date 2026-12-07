<script lang="ts">
  import HeaderPops from "#lib/components/HeaderPops.svelte";
  import IntentLine from "#lib/components/IntentLine.svelte";
  import ThemeButton from "#lib/components/ThemeButton.svelte";
  import type { Banner, Term, Theme, VisualizeControl } from "#lib/grill-types.js";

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
    intentText: string;
    levelled: boolean;
    terms: Term[];
    sPresent: boolean;
    viz: VisualizeControl;
    subagentHidden: boolean;
    useSubagent: boolean;
    unheard: boolean;
    agentDotClass: string;
    statusWorking: boolean;
    statusTimer: string;
    agentStatusText: string;
    theme: Theme;
    onVisualize: () => void;
    onSubagentChange: (value: boolean) => void;
    onCycleTheme: () => void;
  }
  let {
    banner,
    working,
    topic,
    docPath,
    intentText,
    levelled,
    terms,
    sPresent,
    viz,
    subagentHidden,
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
  }: Props = $props();
</script>

<div id="banner" class={banner.cls}>{banner.text}</div>
<header class:working={working}>
  <h1 id="topic">{topic}</h1>
  <span class="path" id="doc-path">{docPath}</span>
  <IntentLine intentText={intentText} />
  <HeaderPops levelled={levelled} terms={terms} sPresent={sPresent} />
  <button id="visualize" type="button" hidden={viz.hidden} disabled={viz.disabled} title={viz.title} onclick={onVisualize}>{#if viz.spin}<span class="spin"></span>Visualizing…{:else}{viz.label}{/if}</button>
  <span id="subagent-opt" hidden={subagentHidden}><input type="checkbox" id="use-subagent" checked={useSubagent} onchange={(e) => { onSubagentChange(e.currentTarget.checked); }}><label for="use-subagent">Use subagent</label><button type="button" id="subagent-info" class="info" aria-label="Using subagents frees up your main context for grilling. You can switch this off once you are done grilling to make the visualization build faster." data-tip="Using subagents frees up your main context for grilling. You can switch this off once you are done grilling to make the visualization build faster.">i</button></span>
  <span class="status" title={unheard ? "Sends are saved. The agent picks them up when it listens again (on resume, it replays them in order)." : ""}><span class={agentDotClass} id="agent-dot"></span><span id="agent-status">{#if statusWorking}<span class="spin"></span> Agent working · {statusTimer}{:else}{agentStatusText}{/if}</span></span>
  <ThemeButton theme={theme} onCycleTheme={onCycleTheme} />
  <div id="progress"></div>
</header>
