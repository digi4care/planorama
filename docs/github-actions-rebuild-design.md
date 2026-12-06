# Rebuild verification through the full GitHub Actions matrix

## Summary

Verify the intended rebuild changes in a separate worktree and temporary branch, without changing the existing worktree. Put only those intended changes in a temporary pull request; in this repository that triggers CI, E2E, and Static checks. Confirm every workflow check and matrix leg is green for the intended commit before cleanup. The process is shown in the [verification flow](github-actions-rebuild-visual.html).

## Terms

No additional terms were locked for this interview.

## Why

The user's goal: “Hoe verifieer ik de rebuild via de volledige GitHub Actions-matrix zonder mijn bestaande wijzigingen te overschrijven?” The local checkout may contain changes that must remain untouched, while the CI result must correspond to the intended rebuild change rather than a mixture of unrelated work.

## Locked decisions

None. The decisions below are routine, reversible execution choices rather than durable product or architecture decisions.

## Routine choices

- **Isolate the run (Q1):** create a separate worktree and temporary branch; leave the current worktree as-is. Do not rely on stashing or switching branches in the existing worktree.
- **Run all configured checks (Q2):** push the temporary branch and open a temporary PR. This triggers the repository's CI, E2E, and Static checks. A manual `workflow_dispatch` would run CI and E2E, but Static checks has no manual-dispatch trigger.
- **Select the candidate changes (Q3):** start from the intended base ref and bring over only the rebuild changes. Keep unrelated local changes and files out of the PR. The Actions jobs use `actions/checkout`, so the candidate must be present in the branch/ref being tested; local uncommitted files in another worktree are not included automatically.

## Verified facts

Inspected `.github/workflows/ci.yml`, `.github/workflows/e2e.yml`, and `.github/workflows/static.yml`:

- **CI** runs on pushes to `main`, pull requests, and manual `workflow_dispatch`. Its `unit` job spans Ubuntu, macOS, and Windows with Node 22 and 24: six combinations. Each installs with `pnpm install --frozen-lockfile`, runs `pnpm build`, syntax-checks `server.mjs` and `src/lib/markdown.js`, and runs the server, markdown, and page-markdown-parity Node tests.
- **E2E** runs on pushes to `main`, pull requests, and manual `workflow_dispatch`. Its `page` job spans Ubuntu, macOS, and Windows on Node 22: three combinations. It installs dependencies, builds, installs Playwright Chromium, and runs `page.e2e.mjs`, `manual-visual.e2e.mjs`, `subagent-toggle.e2e.mjs`, and `listener.e2e.mjs`.
- **Static checks** runs on pushes to `main` and pull requests, not on manual dispatch. It uses Ubuntu and Node 22, syntax-checks the listed scripts, and checks that the page/CSS files do not fetch external resources.
- Therefore, the PR route covers CI's six unit-matrix combinations, E2E's three OS combinations, and the single Static checks job. The CI and E2E workflows can also be dispatched manually; Static checks cannot.

## Risks

- Selecting or transferring the wrong changes can make the PR validate a different snapshot than the intended rebuild. Compare the candidate commit to the target base before opening the PR.
- A patch made from tracked-file diffs may omit untracked files. Review the temporary worktree's full status and include only intended new files explicitly.
- A green subset is not a full result: manual dispatch does not run Static checks, and one green matrix leg does not establish that the other matrix legs passed.
- Worktree isolation protects the existing checkout from ordinary edits/build output in the temporary directory; it does not prevent a person from running destructive commands against the wrong path or branch.

## Deferred

None.

## Open threads

None.
