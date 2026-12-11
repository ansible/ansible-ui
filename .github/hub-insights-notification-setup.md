# Hub Insights Merge Notification — Setup

The workflow
[`hub-insights-merge-notify.yml`](workflows/hub-insights-merge-notify.yml)
sends a Slack notification whenever a pull request that changes files under
`frontend/hub/insights/` (or any subdirectory) is merged to the `devel`
branch.

## Required repository secrets

Configure these in **Settings > Secrets and variables > Actions** before
notifications will be sent.  All six secrets are required — the workflow
skips with an actionable warning when any are absent.

| Secret name | Purpose |
| --- | --- |
| `HUB_INSIGHTS_SLACK_WEBHOOK_URL` | Slack incoming-webhook URL for the destination channel. |
| `HUB_INSIGHTS_ACTION_REMINDER` | Action-reminder text included verbatim in every notification.  Set this to the team-approved reminder covering all required post-merge actions and caveats. |
| `HUB_INSIGHTS_GUIDE_LABEL` | Display label for the development-guide link. |
| `HUB_INSIGHTS_GUIDE_URL` | URL to the development-guide resource. |
| `HUB_INSIGHTS_CHECKLIST_LABEL` | Display label for the release-checklist link.  Update the label and URL when the checklist resource location changes (e.g. from a proposed to a published location). |
| `HUB_INSIGHTS_CHECKLIST_URL` | URL to the release-checklist resource. |

> **Do not commit secret values, webhook URLs, channel names, or internal
> URLs to this repository.**  All private configuration is stored exclusively
> in GitHub Actions secrets.

## Notification content

Each notification includes:

- PR title, number, and direct link
- Brief summary extracted from the PR description (sanitized; safe fallback
  when no description is provided)
- Action reminder (from `HUB_INSIGHTS_ACTION_REMINDER`, included verbatim)
- Resource links: a development-guide link and a release-checklist link,
  each with its display label and URL drawn from the corresponding secrets

## Security

- **No code checkout** — the workflow never checks out or executes PR code.
  It reads PR metadata exclusively through the GitHub REST API.
- **`pull_request_target`** — runs in the base-repo context so secrets are
  available for both internal and fork PRs.
- **Sanitized inputs** — PR titles and bodies are stripped of Slack mrkdwn
  markup, mention triggers (`@`, `!`), and angle brackets before inclusion
  in the notification payload.
- **Least-privilege permissions** — the workflow requests only
  `pull-requests: read`.
- **Concurrency** — automatic merge events trigger one notification per PR
  and a concurrency group keyed to the PR number limits overlapping runs.
  Manual re-runs can duplicate notifications if applicable.
