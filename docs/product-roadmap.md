# Planorama — product roadmap

> **Status: direction confirmed, sequencing historical.** The confirmed product direction
> below — one suite with Brainstorm, Planning, and Guided Questions — still stands. The
> "behavior-preserving Deno port comes first" sequencing is superseded by events: the app
> has since been rebuilt on Node/SvelteKit/adapter-node in this repository. The long-term
> framework/runtime choice remains open and Deno remains a candidate.

This records the user's confirmed high-level direction. Detailed requirements remain open and must not be inferred.

## Confirmed direction

- **Product:** Planorama.
- **Shape:** one suite with three workflows.
- **Brainstorm:** collect and organize ideas.
- **Planning:** turn a selected idea into an actionable plan.
- **Guided Questions:** sharpen an idea or plan and expose ambiguities.

## Sequence

- First, port the current app to Deno while preserving its behavior.
- The order of Brainstorm, Planning, and Guided Questions after that port is intentionally undecided.

## Before implementing future workflows

Clarify acceptance criteria for each outcome, what information passes between workflows, what each step saves or delivers, and how the suite presents workflow selection. The user's high-level outcomes are fixed; these details are not.

## Guardrails

- Do not combine new workflows with the behavior-preserving port.
- Do not invent the post-port workflow order or detailed output contracts.
- The user does not want runtime-specific product branding.
