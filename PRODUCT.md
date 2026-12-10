# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

A person working with an AI coding agent uses Planorama's local browser interview to answer, discuss, stage, and send design choices. They may keep sessions for several project folders open at the same time and need each session to identify its project.

## Product Purpose

Planorama moves a design interview from the terminal to a local browser page. It lets the person and agent work through design choices in rounds; success means the person's staged choices and discussion reach the agent together so the interview can continue with the next round.

## Operating Context

The agent starts a grill for a topic in a project. The person opens its browser page, answers questions, discusses individual questions, and stages actions or notes. Sending submits staged work to the agent in one turn; the agent records answers and adds questions. Sessions can be resumed, and the page and agent communicate through session state and queued sends. A person can have sessions for multiple project folders open concurrently and needs to tell which project each session belongs to.

## Capabilities and Constraints

- Questions support options, free-text answers, recommendations, importance levels, and trade-off ratings where applicable. Answers and discussions can be handled in any order; questions can be deferred and reopened.
- Staged actions and drafts survive reloads. A Send submits staged actions and eligible notes together; a free-text answer must be staged before it is sent. Sends made while the agent is not listening remain queued for resume.
- The agent can explore options, visualize the design or flow, respond in discussion threads, and finish by writing a design document. Visual feedback can request redraws; a note that contradicts an answered question reopens it rather than silently changing the answer.
- New sessions store the canonical project root in state field `project`; `GET /state` returns that state unchanged, and the page derives a display-only label from the final path segments (`basename — parent`, or basename alone if there is no parent). The header shows `Project: {label}` below the document path and prefixes the existing tab title with `{label} —` when present; the full absolute path is not displayed. This display does not change the server, state, event, `/send`, or Monitor contracts. Worktrees share their Git common-root identity, and different roots with the same final two path segments can collide.
- Preserve the existing interview workflows, state meanings, and server behavior while adding visible project identity for concurrently open sessions.

## Brand Commitments

The product is named Planorama.

## Evidence on Hand

- `README.md` documents the product, workflows, runtime behavior, and session storage.
- `docs/demo.gif` demonstrates a real interview session, including staged answers and discussion, sending, follow-up questions, exploration, visualization, and feedback.
- No additional customer, testimonial, benchmark, or market evidence is established by these sources; future work must not fabricate it.

## Product Principles

- Keep interview actions and their meanings consistent across a session.
- Let people stage and discuss choices before sending them together to the agent.
- Make it possible to distinguish the project associated with each concurrently open session.
