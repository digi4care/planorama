<!-- Every section below is required and validated in CI. Do not remove section
     headings; replace the comments with your content. See CONTRIBUTING.md. -->

## Summary

<!-- What does this change do, and why? One or two short paragraphs. -->

## Issue

<!-- "Closes #123" where applicable. Otherwise explain the motivation and link
     any related discussion. -->

## Validation

<!-- What you actually ran and what it showed: unit tests, `pnpm -C website check`,
     E2E checks, manual verification. Skipped or planned checks are not passing
     checks — say what was not run and why. -->

## Risk and security

<!-- Behavior changes users will notice, compatibility impact, and any security
     considerations (the page server, installer, and payload are in scope — see
     SECURITY.md). Write "None" only if that is genuinely true. -->

## Checklist

- [ ] This pull request stays within the scope of the linked issue or discussion.
- [ ] The relevant tests pass locally: `node --test test/server.test.mjs test/markdown.test.mjs test/page-markdown-parity.test.mjs`.
- [ ] `pnpm -C website check` passes.
- [ ] If the browser page changed, the relevant Playwright E2E checks pass (see README "Tests").
- [ ] If the page app changed, the payload was rebuilt with root `pnpm build`.
- [ ] Documentation is updated where behavior changed.
- [ ] All content in this pull request is in English.
