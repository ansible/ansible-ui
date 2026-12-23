# Merge queue check audit (`devel`)

Audit for [AAP-99878](https://redhat.atlassian.net/browse/AAP-99878). Merge queue is **not enabled** until the CI workflow changes below are on `devel` and verified on pull requests.

## Checks to run on merge groups (required for queue)

These jobs come from the **PR Checks** workflow (`.github/workflows/pull-request.yml`) and must succeed on `merge_group` for `devel` so branch rules can require them after the queue is turned on:

| Check name | Merge queue | Notes |
| --- | --- | --- |
| Signed commits | Yes | Compare `base_sha…head_sha` for the synthetic merge commit (same policy as PR). |
| Actionlint workflows | Yes | Workflow-only; no PR context. |
| ShellCheck scripts | Yes | Workflow-only. |
| Install dependencies | Yes | Shared setup for downstream jobs. |
| eslint, tsc, prettier, build | Yes | `nx affected` uses `merge_group.base_sha` / `head_sha`. |
| knip | Yes | Full-repo unused-code gate. |
| Vitest (awx) / * | Yes | Reusable `vitest.yml` on merge ref. |
| Vitest (eda, hub, common, chatbot, framework, platform) | Yes | Matrix shards. |
| Vitest Coverage | Yes | Merges artifacts; Codecov upload skipped when not a PR (see below). |
| Hub Insights | Yes | Hub insights package lint/tsc. |
| All checks passed | Yes | Aggregate gate for the workflow. |

Supporting PR-only jobs inside the same workflow:

| Check name | Merge queue | Notes |
| --- | --- | --- |
| ESLint guardrails (advisory) | Yes | `continue-on-error`; informational on queue runs too. |

## Excluded from merge groups (PR-only or non-blocking)

| Check / workflow | Reason |
| --- | --- |
| **Risk Analysis Required** (`pr-risk-analysis.yml`) | Validates PR description checkboxes; no PR body on merge queue entries. Enforced before a PR enters the queue. |
| **SonarQube PR Analysis** (`sonar_pr.yml`) | Triggered via `workflow_run` only when the originating event is `pull_request`; uses PR number and Sonar PR parameters. **SonarCloud Code Analysis** still runs on the PR via the SonarCloud GitHub integration before merge. |
| **SonarCloud Code Analysis** (GitHub App) | Decorates pull requests; not configured as a merge-group job in this repo. Queue relies on PR Sonar + post-merge branch analysis (`post-merge.yml`). |
| **codecov/project** | Codecov PR project status; upload in **Vitest Coverage** is PR-oriented. Not required for merge-group reruns. |
| Label / automation workflows (`pr-size-label`, `pr-workspace-label`, `pr-community-label`, `pr-waiting-on-author-*`, `pr-risk-analysis-automation`, `sonar_pr` listeners) | Already gated with `workflow_run.event == 'pull_request'`. |
| **Platform PR** | Referenced by waiting-on-author automation only; no workflow by that name in this repository. |
| **E2E Required** (`pr-e2e-required.yml`) | Yes for PRs that change application/UI paths. Waived for Vitest-only or CI/docs-only diffs (see `docs/dev/pr-checklist.md`). |
| Hosted Playwright pipeline (`/run-playwright`, Currents) | Required when **E2E Required** fails; triggered by comment, tracked via `e2e:*` labels. |
| **post-merge.yml**, schedules, `workflow_dispatch` | Post-merge or manual; not merge-queue gates. |
| **trigger-packaging.yml** | Packaging dispatch; not a PR gate. |

## Repository enablement (after CI PR merges)

Perform with repo **admin** access on `ansible/ansible-ui`:

1. **Settings → General → Pull Requests**: enable **merge queue** for the default integration branch `devel`.
2. **Rules / branch protection for `devel`**: require the same status checks listed in the first table (at minimum **All checks passed**, or each listed job if your ruleset lists granular checks).
3. **Do not** require PR-only checks (Risk Analysis, Sonar PR workflow name, label bots) on merge groups.
4. Validate by enqueueing a low-risk PR and confirming merge-group runs of **PR Checks** complete before merge.

## References

- GitHub: [Merge queue](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue)
- GitHub: [`merge_group` event](https://docs.github.com/en/actions/using-workflows/events-that-trigger-workflows#merge_group)
- In-repo precedent: `aap-eda-controller` CI (`merge_group` on `main`).