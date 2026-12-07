# Review a pull request

Follow the shared [PR review skill](../../.agents/skills/review-pr/SKILL.md)
and the repository instructions in [`AGENTS.md`](../../AGENTS.md).

Start by:

1. Reading `AGENTS.md` and `.agents/skills/frontend-specialist/references/frontend-specialist.md` (**Pre-Submission Checklist** and **Common PR Mistakes**)
2. Identifying PR scope — follow **Identify PR Scope** in `references/pr-review-workflow.md`: `gh pr view` + paginated PR **file list** first; then review with **per-file** `gh pr diff <N> --repo OWNER/REPO -- <path>` (avoid dumping an unbounded full patch). Confirm with the author only when the diff is large, surprising, or scope is unclear.
3. Running **§2a Recurring Issues Checklist** in `references/pr-review-workflow.md` against each in-scope file’s diff — mandatory
4. Following the full review workflow in the skill references (self-review gates before commit; structured findings for PR review)

Use patternfly-ux guidance when the diff changes page layout, tables, forms, dialogs, or empty states.
