# Contributing to Planorama

Thanks for helping improve Planorama. This document covers how to report issues,
propose changes, and prepare a pull request. Issues and pull requests are handled
in English.

## Reporting issues

- **Bugs** and **feature requests** go through the issue forms in the issue
  chooser. Blank issues are disabled; please use the forms so we get the details
  needed to act on your report.
- **Security vulnerabilities** never go in a public issue — see
  [SECURITY.md](SECURITY.md) for private reporting.

Before opening an issue, search the existing ones; a duplicate with new detail is
more useful as a comment than as a new issue.

## Getting set up

The checkout is two separate pnpm projects: the root (the Planorama installer CLI)
and `website/` (the SvelteKit page app), each with its own lockfile. Node 22.20 or
newer on the 22 or 24 lines, or 26+, covers both toolchains. Both projects use
pnpm 12.25.1 (`packageManager` in each `package.json`), so `corepack enable`
provides it:

```sh
pnpm install              # root: installer CLI dependencies
pnpm -C website install   # website dependencies — separate workspace, separate lockfile
pnpm build                # build the site and stage the payload into skill/build/
```

Always build through the root `pnpm build`; building only inside `website/` leaves
the shipped payload (`skill/build/`) stale, and `prepack` refuses to pack when the
two differ. See [Develop from source](README.md#develop-from-source) in the README
for the full picture.

## Checks to run before a pull request

Run the checks that cover what you changed:

```sh
node --test test/server.test.mjs test/markdown.test.mjs test/page-markdown-parity.test.mjs
pnpm -C website check
```

Changes to the browser page also need the Playwright end-to-end checks — see
[Tests](README.md#tests) in the README for the exact commands and how to point
`PLAYWRIGHT_PKG` at a Playwright install. A pull request must pass the checks that
are relevant to its change; CI runs the unit, static, and end-to-end suites on
every pull request.

### Local pre-commit check (Fallow)

You can run a code-quality audit on your staged changes before each commit with
[Fallow](https://github.com/fallow-rs/fallow). Once Fallow is installed, run this
from the repository root:

```sh
fallow hooks install --target git
```

This installs a native git `pre-commit` hook that runs `fallow audit --staged`.
The hook is a local convenience only, not a server-side gate: it can be bypassed
(`git commit --no-verify`), it lets the commit through when Fallow is not
installed, and nothing about it is enforced on the server. Passing CI on your pull
request is what is required.

## Commits

Keep commits small and focused: one logical change per commit, with a message that
says what changed and why. Small slices are easier to review, easier to revert, and
keep the history useful.

## Pull requests

- Open a pull request against `main` and fill in **every section** of the pull
  request template: Summary, Issue, Validation, Risk and security, and the
  checklist. A CI check validates that the template sections are present;
  a pull request that removes them is sent back to you.
- Link the issue your pull request addresses (`Closes #123`), or explain the
  motivation directly in the template.
- Report what you actually ran in the Validation section — planned or skipped
  checks do not count as passing.
- Keep the change scoped to what the linked issue or discussion covers. Larger
  work is easier to land as a sequence of small pull requests than one big one.
- All pull requests must pass CI before they can be merged.
