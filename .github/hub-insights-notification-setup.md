# Hub Insights Merge Notification — Setup

The workflow
[`hub-insights-merge-notify.yml`](workflows/hub-insights-merge-notify.yml)
sends a Slack notification whenever a pull request that changes files under
`frontend/hub/insights/` (or any subdirectory) is merged to the `devel`
branch.

## Required repository secrets

Configure these in **Settings > Secrets and variables > Actions** before
notifications will be sent.  All five secrets are required — the workflow
skips with an actionable warning when any are absent.

| Secret name | Purpose |
| --- | --- |
| `HUB_INSIGHTS_SLACK_WEBHOOK_URL` | Slack incoming-webhook URL for the destination channel. |
| `HUB_INSIGHTS_ACTION_REMINDER` | Action-reminder text included verbatim in every notification. |
| `HUB_INSIGHTS_CRC_GUIDE_URL` | URL to the CRC Development Guide. |
| `HUB_INSIGHTS_CHECKLIST_LABEL` | Display label for the release-checklist link (see below). |
| `HUB_INSIGHTS_CHECKLIST_URL` | URL to the Hub release checklist (see below). |

> **Do not commit secret values, webhook URLs, channel names, or internal
> URLs to this repository.**  All private configuration is stored exclusively
> in GitHub Actions secrets.

## Checklist label transition (proposed to published)

Initially configure the checklist secrets to reference the **proposed**
checklist (the handbook pull request that is not yet merged):

- `HUB_INSIGHTS_CHECKLIST_LABEL` — set to a label such as `proposed`
- `HUB_INSIGHTS_CHECKLIST_URL` — set to the handbook pull-request URL

Once the handbook pull request merges and the checklist is published, update
both secrets to the **published** values:

- `HUB_INSIGHTS_CHECKLIST_LABEL` — set to the published checklist label
- `HUB_INSIGHTS_CHECKLIST_URL` — set to the published checklist URL

No code change is required — only the two secret values need updating.

## Notification content

Each notification includes:

- PR title, number, and direct link
- Brief summary extracted from the PR description (sanitized; safe fallback
  when no description is provided)
- Action reminder (from `HUB_INSIGHTS_ACTION_REMINDER`)
- CRC Development Guide link (from `HUB_INSIGHTS_CRC_GUIDE_URL`)
- Hub Release Checklist link with configurable label
  (from `HUB_INSIGHTS_CHECKLIST_URL` / `HUB_INSIGHTS_CHECKLIST_LABEL`)
- Deployment notes:
  - Merging does **not** confirm build success, stage validation, or
    production readiness
  - Stage and production deployments require **separate** app-interface MRs
  - All deployment and promotion steps remain **manual**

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
