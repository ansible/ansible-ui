#!/usr/bin/env bash
# Classify whether a pull request may merge without hosted Playwright E2E.
#
# Outputs (append to GITHUB_OUTPUT when set):
#   e2e_required — true when any changed file is outside vitest/unit-test-only paths
#   vitest_only  — true when every changed file matches an allowed test-only path
#
# Policy: docs/dev/pr-checklist.md (Vitest-only PRs; hosted E2E waived).

set -euo pipefail

REPO="${REPO:?REPO is required}"
PR_NUMBER="${PR_NUMBER:?PR_NUMBER is required}"

mapfile -t FILES < <(gh pr diff "$PR_NUMBER" --repo "$REPO" --name-only)

if ((${#FILES[@]} == 0)); then
  echo "e2e_required=false" >> "${GITHUB_OUTPUT:?GITHUB_OUTPUT is required}"
  echo "vitest_only=true" >> "${GITHUB_OUTPUT}"
  echo "No changed files; treating as vitest-only scope."
  exit 0
fi

is_vitest_only_path() {
  local file=$1
  case "$file" in
    *.test.ts | *.test.tsx | *.test.js | *.test.jsx) return 0 ;;
    */__tests__/*) return 0 ;;
    */__snapshots__/*) return 0 ;;
    */vitest.setup.*) return 0 ;;
    */vitest.config.*) return 0 ;;
    */vitest/*) return 0 ;;
    */mocks/* | */__mocks__/*) return 0 ;;
    */test-utils/*) return 0 ;;
    *) return 1 ;;
  esac
}

vitest_only=true
outside=()

for file in "${FILES[@]}"; do
  if is_vitest_only_path "$file"; then
    continue
  fi
  vitest_only=false
  outside+=("$file")
done

if [[ "$vitest_only" == true ]]; then
  echo "e2e_required=false" >> "${GITHUB_OUTPUT}"
  echo "vitest_only=true" >> "${GITHUB_OUTPUT}"
  echo "All ${#FILES[@]} changed file(s) are vitest/unit-test-only; hosted E2E not required."
  exit 0
fi

{
  echo "e2e_required=true" >> "${GITHUB_OUTPUT}"
  echo "vitest_only=false" >> "${GITHUB_OUTPUT}"
  echo "Non-test changes detected; hosted E2E is required ($((${#outside[@]})) file(s)):"
  printf '  - %s\n' "${outside[@]}"
} >&2