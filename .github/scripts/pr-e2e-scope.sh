#!/usr/bin/env bash
# Classify whether a pull request may merge without hosted Playwright E2E.
#
# Outputs (append to GITHUB_OUTPUT):
#   e2e_required    — true when any changed file is outside waived paths
#   vitest_only     — true when every file is vitest/unit-test-only
#   e2e_waiver      — vitest_only | ci_docs_only | none
#
# Policy: docs/dev/pr-checklist.md (Vitest-only; documentation/CI-only).

set -euo pipefail

REPO="${REPO:?REPO is required}"
PR_NUMBER="${PR_NUMBER:?PR_NUMBER is required}"

mapfile -t FILES < <(gh pr diff "$PR_NUMBER" --repo "$REPO" --name-only)

if ((${#FILES[@]} == 0)); then
  echo "e2e_required=false" >> "${GITHUB_OUTPUT:?GITHUB_OUTPUT is required}"
  echo "vitest_only=true" >> "${GITHUB_OUTPUT}"
  echo "e2e_waiver=vitest_only" >> "${GITHUB_OUTPUT}"
  echo "No changed files; hosted E2E not required."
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

is_ci_docs_only_path() {
  local file=$1
  case "$file" in
    .github/*) return 0 ;;
    docs/*) return 0 ;;
    *.md) return 0 ;;
    .agents/*) return 0 ;;
    *) return 1 ;;
  esac
}

is_waived_path() {
  local file=$1
  is_vitest_only_path "$file" || is_ci_docs_only_path "$file"
}

all_vitest=true
all_waived=true
outside=()

for file in "${FILES[@]}"; do
  if is_vitest_only_path "$file"; then
    continue
  fi
  all_vitest=false
  if is_waived_path "$file"; then
    continue
  fi
  all_waived=false
  outside+=("$file")
done

if [[ "$all_vitest" == true ]]; then
  echo "e2e_required=false" >> "${GITHUB_OUTPUT}"
  echo "vitest_only=true" >> "${GITHUB_OUTPUT}"
  echo "e2e_waiver=vitest_only" >> "${GITHUB_OUTPUT}"
  echo "All ${#FILES[@]} changed file(s) are vitest/unit-test-only; hosted E2E not required."
  exit 0
fi

if [[ "$all_waived" == true ]]; then
  echo "e2e_required=false" >> "${GITHUB_OUTPUT}"
  echo "vitest_only=false" >> "${GITHUB_OUTPUT}"
  echo "e2e_waiver=ci_docs_only" >> "${GITHUB_OUTPUT}"
  echo "All ${#FILES[@]} changed file(s) are CI/docs-only; hosted E2E not required."
  exit 0
fi

{
  echo "e2e_required=true" >> "${GITHUB_OUTPUT}"
  echo "vitest_only=false" >> "${GITHUB_OUTPUT}"
  echo "e2e_waiver=none" >> "${GITHUB_OUTPUT}"
  echo "Product or cross-cutting changes detected; hosted E2E is required (${#outside[@]} file(s)):"
  printf '  - %s\n' "${outside[@]}"
} >&2