 # Questions and Visualize redesign brief

## Scope

Inventory the existing Questions and Visualize views and define the boundary for redesign work. This brief authorizes only the user-approved mocha/latte color-token refinement described under Palette; it does not authorize layout or behavior redesign or other changes. Existing decision, copy, persistence, send behavior, and interaction contracts remain unchanged.

## Identity direction

**Approved direction: evolve the existing visual identity; do not replace it.** Use a latte-warm light theme and a mocha/espresso dark theme, while preserving light/dark/system mode semantics. Keep action, selection, and focus roles cohesive; retain distinct semantic colors for success, staged/waiting, careful/poor, and taste. Layout, behavior, typography, and existing interaction contracts remain unchanged. Meet WCAG AA contrast requirements. Preserve the existing project-identity contract below.

## Current interface inventory

Evidence: inspected the running app in an isolated session with representative seeded Questions/Visualize data at 1440×900, 1024×768, and 390×844, in light and dark themes. The visual HTML was a fixture; its content is not a product design. The screenshots were visual inspection evidence, not committed assets. Source references: `website/src/routes/+page.svelte`, `website/src/app.css`, `website/src/lib/components/`, and `docs/design.md`.

### Shared shell

- Header: topic and document path; optional intent and terms/levels popovers; Questions/Visualize switch; optional subagent toggle; agent/listener status; System/Light/Dark theme control.
- Footer: staged-action summary, send availability/reason, keyboard hint, Finish action/confirmation, and Send to Agent.
- **Current-state observation, not approved palette direction:** Light and dark themes retain the same structural hierarchy. Light mode uses warm paper/panel surfaces and a muted red accent; dark mode uses charcoal/brown surfaces and a quieter neutral accent. Green and amber distinguish answered/success and staged/waiting states.

### Questions view

- Desktop (1440×900): three columns — round/question navigation, selected question, and discussion — beneath the shared header and above the action footer. Navigation and discussion remain visible beside the question.
- Tablet (1024×768): the same three-column arrangement still fits; the question and discussion columns narrow and text wraps more. No horizontal overflow was visible in the capture.
- Mobile (390×844): header wraps; question navigation is a bounded region; question content, sticky action footer, and discussion become a vertical page. The full-page capture showed the discussion below the sticky footer; keep keyboard focus and the compose controls reachable while scrolling.

**Priority finding and proposed change:** At 390×844, the sticky action footer visibly intersects the lower part of the free-text answer area and its `Stage text` control. Treat this as a mobile usability defect, not an accepted trade-off. Require all question inputs and their actions to remain unobscured while keeping primary actions reachable. Leave the layout mechanism open: reserve footer space, change when it sticks, or use another pattern that meets the same constraint.

- Question content includes round/dependency context, recommendation/update cue, options or free-text input, staged answer/defer/reopen actions, and the discussion thread/composer.
- Representative captured material states: answered question with answer and populated discussion; open multi-option question with updated recommendation; deferred question; open free-text question; waiting/no-listener status. Source also defines open, staged, sent/pending, reopened, and locked/finished states.

### Visualize view

- The Questions navigation/card are replaced by a visual workspace: a version/status strip with Regenerate, embedded visual content, and a visual-feedback panel. Questions returns through the same header control.
- At 1440×900, the visual occupies the two left columns and feedback occupies the right column. At 1024×768, the same layout remains. At 390×844, the visual and feedback stack vertically, with the shared action footer still present.
- Representative captured state: a rendered version with empty feedback. Source defines additional no-visual/loading/drawing, regenerating, stale, and locked/finished conditions; the captured visual body was a fixture, not a real generated design.

## Material states to preserve and design against

| Region | Existing states evidenced in source | Design constraint |
|---|---|---|
| Agent status | waiting, working, gone, no listener/unheard | Status must remain explicit in text and not depend on color or animation alone. Preserve the queued-send explanation when no listener is available. |
| Question navigation/card | open, answered, deferred, reopened; staged and pending marks; updated recommendation | Preserve the relationship between status, the selected question, recommendation, and staged/sent changes. Do not rely on color alone for status. |
| Send/Finish footer | empty/disabled send with reason, staged send, pending/queued send, finish-ready/confirming/finished | Keep action availability, reason, and confirmation behavior clear and reachable. |
| Discussion/feedback | empty prompt, populated thread, staged messages/feedback | Preserve separate question discussion and visual feedback, including their existing copy and staging semantics. |
| Visual workspace | no visual, drawing/loading, rendered version, stale/regenerate, finished/locked | Preserve version/stale context and the distinction between loading, available visual, and unavailable actions. |
| Banner | hidden, warning/error, completed | Preserve status text and distinct visual treatment. |

## Interaction and copy contracts that remain unchanged

- Round-based question navigation, dependency links, question status marks, recommendation/options, free-text answers, defer/reopen, and per-question discussion.
- Actions remain staged in the browser until Send to Agent; staged input survives reload. Sending remains one batch/event and agent wake-up boundary. If the agent is not listening, sends queue and the UI explains that state.
- `⌘↩` (or `Ctrl+Enter`) continues to send; when a supported compose field is active, its draft is staged first. Standard controls and question navigation remain keyboard-operable.
- Finish remains a distinct action with confirmation; Visualize remains a view toggle when a visual exists; Regenerate and visual feedback keep their current meanings.
- Preserve the existing product vocabulary in `docs/design.md` (including “Round”, “Frontier”, “Send”, and the avoid-list terms) and the existing user-facing action labels unless separately approved.
- Keep local session semantics, reload survival, and theme persistence. Do not change server/state/event contracts as part of the visual redesign.

## Constraints for future redesign work

- **Responsive:** preserve usable Questions and Visualize flows at desktop, tablet, and narrow phone widths; no horizontal overflow. At 390×844, the full question composer and its action must remain visible and operable without being covered by the sticky footer; primary actions must remain reachable while scrolling. Treat the current 760px breakpoint as evidence, not an immutable design rule.
- **Keyboard/accessibility:** every action and status remains available without a pointer. Preserve Enter/Space activation on custom question-nav buttons and the send shortcut; provide visible focus, meaningful labels, semantic status, and non-color status cues. Do not trap focus in popovers or confirmation.
- **Theme:** preserve System/Light/Dark selection and persistence. Check contrast and status legibility independently in both explicit themes and system mode.
- **Palette:** use warm latte tones for light mode and mocha/espresso tones for dark mode. Keep action, selection, and focus colors cohesive, while success, staged/waiting, careful/poor, and taste remain distinct semantic roles. Preserve System/Light/Dark selection and persistence. Check text and non-text contrast against WCAG AA in both explicit themes and system mode; this is a requirement, not a claim that contrast has already been verified.
- **Reduced motion:** honor `prefers-reduced-motion`; retain a legible non-motion status signal. The current CSS substitutes slow opacity pulses for some moving indicators; do not add motion that is required to understand state.
- **Identity:** evolve, as approved above. Preserve the warm restrained identity rather than introducing a new visual world.
- **Project identity:** Place a functional inline metadata line displaying `Project: {basename — parent}` directly below the existing document-path line in the same `PageHeader` metadata block; never place it above the topic heading or style it as an eyebrow/kicker. Derive the value from the last two normalized path segments as `basename — parent` (project folder first, parent directory as the disambiguating suffix), or use the basename alone when there is only one segment; never display the full absolute path. Use the existing muted system-sans theme tokens, keep the line visible across viewport sizes and themes, and truncate long values to one line, preserving as much of the basename prefix as possible and sacrificing the trailing parent context first. The display/test oracle should expect this basename-first label and suffix order, including basename-prefix-first truncation.
- Prefix the existing document title with `projectLabel —` when a project value is present, using the same basename-first/parent-suffix order. If the project is absent or empty, omit the label and preserve the current document title.
- This is display-only: do not change navigation, component styling conventions, state/event/`/send` behavior, Monitor behavior, or security behavior. Existing git worktrees share one project root and identity. Different project roots with the same final two path segments can collide; document this limitation and do not address it by exposing the full path.

## Approval gate

The existing visual identity and complete inventory/constraint brief are approved. The user has also explicitly approved the mocha/latte palette refinement, and this brief authorizes that color-token change only. Layout/behavior redesign and any other changes remain outside the approved scope.
