# PR screenshots (local only)

Do **not** commit screenshot files for pull requests. Pasted images in the GitHub PR description are enough for reviewers.

## Where to save captures

Write files under **`.cursor/pr-gallery/<jira-key-or-pr>/`**. That directory is gitignored (see root `.gitignore` → `.cursor/`).

Example:

```text
.cursor/pr-gallery/aap-86490/
  user-organizations-info-alert.png
  instances-list-dotted-and-unavailable.png
```

## Capture scripts

One-off Playwright scripts may default `OUT_DIR` to that gallery path. Override with `OUT_DIR` when needed:

```bash
OUT_DIR=.cursor/pr-gallery/aap-86490 node --import tsx scripts/capture-aap-86490-screenshots.mjs
```

Tell the reviewer in chat where files landed; paste images into the PR **Screenshots** section in the GitHub UI (drag-and-drop or copy/paste). Do not embed repo-relative image paths in the PR body unless the images are committed (avoid that for UI-only PRs).