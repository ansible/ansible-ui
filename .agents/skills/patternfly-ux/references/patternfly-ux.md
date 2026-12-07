# PatternFly UX Design System

Build UI that follows PatternFly 6 **and** this repo's opinionated compositions in `@ansible/ansible-ui-framework` (`/framework`). Prefer framework wrappers over raw PatternFly for pages, tables, forms, details, wizards, and dialogs.

**Also read:** `AGENTS.md` (trigger table), `.agents/skills/apply-frontend-overlay/SKILL.md`, `.agents/skills/apply-coding-standards/SKILL.md`, and `docs/dev/capitalization.md`.

**Reference list page:** `frontend/awx/access/organizations/Organizations.tsx` — `PageLayout` → `PageHeader` → `PageTable` + `useAwxView` + toolbar `PageActions` + `PageTableEmptyState`.

---

## Overview

### Why this exists

- **PatternFly-first** — Accessible, themeable, upgrade-compatible UI without one-off snowflake components
- **Framework compositions** — Consistency comes from shared page/table/form/dialog patterns, not reinventing PF atoms per feature
- **Shared language** — Engineers and reviewers use the same component selection rules across Platform, AWX, EDA, Hub, and Chatbot chrome

### Tech stack (this repo)

| Category       | Tools                                                                                                                             |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Design library | [PatternFly 6](https://www.patternfly.org/) (`@patternfly/react-core`, `@patternfly/react-table`, `@patternfly/react-icons`)      |
| Opinionated UI | `/framework` → `@ansible/ansible-ui-framework`                                                                                    |
| Forms          | **react-hook-form** + `PageForm*` inputs                                                                                          |
| Server state   | **SWR** + `@ansible/common-ui/crud/<module>`                                                                                      |
| i18n           | **i18next** / `react-i18next`                                                                                                     |
| Theming        | Light / dark / system via `PageSettingsProvider` (`pf-v6-theme-dark`)                                                             |
| Custom CSS     | Prefer PF props/tokens; overrides commonly use **styled-components** or co-located `.css` (CSS modules are not used in this repo) |

---

## Design system

- **Foundation** — [PatternFly components](https://www.patternfly.org/components/all-components), [patterns](https://www.patternfly.org/patterns/about-patterns), [accessibility](https://www.patternfly.org/accessibility/patternflys-accessibility)
- **App compositions** — Use framework page primitives (`PageApp`, `PageLayout`, `PageHeader`, `PageTable`, `PageForm`, `PageDetails`, `PageWizard`, dialog hooks) before raw PF
- **Icons** — Prefer `@patternfly/react-icons`. Small framework icons (e.g. `RunningIcon`) only when already established
- **Theming** — `PageSettingsProvider` / `PageThemeSwitcher` toggle `system` \| `light` \| `dark`. Do not invent a second theme system
- **Chatbot** — `PageApp` always mounts `@ansible/chatbot` `ChatbotSideBar` (drawer + lazy chatbot UI). Treat it as shell chrome, not a separate design system
- **PatternFly gaps** — Before custom UI:
  1. Confirm PF docs / tokens / variants do not already cover it
  2. Prefer extending framework components (`PageTable` columns, toolbar slots, `PageForm` inputs)
  3. If still blocked, discuss with UX / PatternFly rather than permanent one-offs
  4. Track temporary overrides with a ticket; aim to remove them

### Component search order (mandatory)

1. `/framework` (and exports from `@ansible/ansible-ui-framework`)
2. PatternFly 6 docs
3. Workspace components (`/frontend/awx|eda|hub|…/components/`, `/platform/…`)
4. `/frontend/common`
5. New component only if nothing fits — place per AGENTS.md location rules

---

## 1. App shell and navigation

| Layer                  | Component                                 | Purpose                                                                           |
| ---------------------- | ----------------------------------------- | --------------------------------------------------------------------------------- |
| Providers              | `PageFramework`                           | Settings, nav routes, dialogs, alerts, breadcrumbs                                |
| Shell                  | `PageApp`                                 | PF `Page` + sidebar, masthead, optional banner / context switcher, chatbot drawer |
| Navigation             | `PageNavigation` / `PageNavigationItem`   | PF sidebar `Nav` / `NavExpandable` / `NavItem`                                    |
| Platform entry         | `PlatformApp` + `usePlatformNavigation`   | Merges Platform + AWX / EDA / Hub nav (persona-aware)                             |
| Platform service areas | Sidebar groups in `usePlatformNavigation` | **Automation Execution**, **Automation Decisions**, **Automation Content**        |
| Persona switch         | `PersonaViewSwitcher`                     | Context switcher in platform masthead area                                        |
| Detail tabs            | `PageRoutedTabs` (`frontend/common`)      | Routed tabs on resource detail pages (not the platform service switch)            |

### Behavior expectations

- Destination items navigate; expandable groups expand/collapse without navigating
- Prefer existing `use*Navigation` hooks over hand-built nav trees
- Framework nav/breadcrumb chrome often sets **both** `data-cy` and `data-testid`. When adding test hooks on new feature UI, prefer `data-testid` (Playwright); add `data-cy` when matching migrated Cypress targets or when mirroring nearby dual-attr controls

---

## 2. Page layout

Canonical structure for feature pages (as used in product code today):

| Layer   | Component                                                      | Purpose                                                    |
| ------- | -------------------------------------------------------------- | ---------------------------------------------------------- |
| Page    | `PageLayout`                                                   | Error-boundary wrapper around the page                     |
| Header  | `PageHeader`                                                   | Title, description, breadcrumbs, header actions / controls |
| Content | `PageTable` / `PageDetails` / `PageForm` / `PageWizard` / tabs | Primary UI (tables usually sit directly under the header)  |

`PageBody` is exported from the framework but is **not** used by current product pages — do not require it for new list/detail/form screens.

### Page archetypes

| Archetype              | Structure                                                                                                                                                  |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **List**               | `PageLayout` → `PageHeader` → `PageTable` (toolbar / filters / actions via table + view hooks)                                                             |
| **Detail**             | `PageLayout` → `PageHeader` (breadcrumbs + actions) → `PageRoutedTabs` and/or `PageDetails`                                                                |
| **Form (create/edit)** | `PageLayout` → `PageHeader` (breadcrumbs + title) → workspace `*PageForm` (`submitText` / `onCancel`; default footer uses framework submit/cancel buttons) |
| **Wizard**             | Dedicated route → `PageWizard`                                                                                                                             |
| **Unauthorized**       | `PageLayoutWithUnauthorized` or `EmptyStateUnauthorized`                                                                                                   |

### Page header

- Title matches nav label; see `docs/dev/capitalization.md` (nav / page titles = **title case**)
- Primary create is often a **pinned toolbar action** on list pages (`PageActions` + `isPinned`), not only `headerActions`
- Breadcrumbs via `PageHeader` `breadcrumbs` prop and/or tab breadcrumbs from `PageRoutedTabs` / `usePageBreadcrumbs` — last crumb is current (non-link). Many list pages omit breadcrumbs
- Optional `titleHelpTitle`, `titleHelp`, and `titleDocLink` for in-header help — do not hardcode undocumented external URLs without an established docs pattern
- Long titles should wrap without crushing actions

### Tabs

- Prefer **`PageRoutedTabs`** for detail-page tabs (URL is source of truth). Framework `PageTabs` exists but is uncommon in product pages
- Tab labels: clear, professional; follow capitalization guidelines (detail tabs often **title case** per `docs/dev/capitalization.md`)
- Tab content owns its padding; do not double-pad header and panel arbitrarily

### Button placement (PatternFly / framework practice)

| Context                           | Primary action                                                                                  |
| --------------------------------- | ----------------------------------------------------------------------------------------------- |
| Page headers                      | Right-aligned controls when using `headerActions`                                               |
| List toolbars                     | Pinned primary / bulk on the left via `PageToolbar` / `PageActions`; kebab overflow as provided |
| Modals (`BulkConfirmationDialog`) | Confirm/danger first, Cancel as `link`                                                          |
| Full-page forms                   | Default `PageForm` footer: submit primary + Cancel `link`                                       |

---

## 3. Tables and toolbars

**Always prefer `PageTable`** (and card variants when the product already uses them) over bespoke PF tables.

- Wire list state with **workspace view hooks** built on framework views: `useAwxView`, `useHubView`, `useEdaView`, `usePlatformView`, or `useInMemoryView`. Use `useView` / `useTableItems` directly mainly for generic or modal tables
- Selection helpers such as `useSelected` / `useSelectedInMemory` are used inside those view hooks — prefer the view hook rather than reimplementing selection
- Filters and bulk actions go through **`PageToolbar`** / table action props — not a one-off toolbar
- Pagination uses page index + page size via view state (`page` / `perPage`). Do not invent cursor footers for standard `PageTable` lists (async select options may use cursor-style paging internally)
- Column headers present; sortable when the API supports it
- Row / header / toolbar actions use **`PageActions`** / `IPageAction` (`PageActionType`, `PageActionSelection`, `isDanger`, `isPinned`)
- Name cells link to the detail route when a detail page exists
- Prefer existing page cells (`TextCell`, `DateTimeCell`, …) for consistent formatting
- Truncate long text with tooltip patterns already used in framework cells — avoid raw overflow

### List context (URL-backed view state)

Framework **`useView`** (via workspace `use*View` hooks) syncs list state to the URL query string by default — filters, sort, pagination (`page` / `perPage`), and table/card/list **view type** where the toolbar exposes view switchers.

- **New list pages** should use workspace view hooks + `PageTable` so returning to the list restores the user’s filters, sort, page size, and selected view consistently with sibling pages.
- Do not hand-roll parallel filter/sort state when a view hook already owns URL persistence.
- **Exceptions:** `disableQueryString`, `useInMemoryView`, and modal/picker tables may use local or non-persistent state — those views may reset when reopened; document intentional non-persistence in the PR when you opt out.

### Table, card, and list views

When `PageTable` offers table, card, and/or list layouts (toolbar view switcher):

- Preserve the **same important information and actions** across views — do not hide primary row actions or critical metadata only in one layout.
- Keep selection, bulk actions, and name→detail links working in every enabled view type.
- Match capitalization and action labels across views; do not ship a card-only kebab when the table shows pinned actions unless there is an established product pattern.

### Empty / error inside tables

- No rows (unfiltered) → `emptyStateTitle` / `emptyStateButton*` props, `PageTableEmptyState`, or `EmptyStateNoData` (deep-import from framework paths when not on the package barrel)
- Filtered empty → **`PageTable` built-in** PF empty state + clear-filters action (do not require the standalone `EmptyStateFilter` component; it is rarely used)
- Load failure → table/error empty patterns (`EmptyStateError` or table error handling)

---

## 4. Forms

- Prefer workspace form wrappers — **`AwxPageForm`**, **`EdaPageForm`**, **`HubPageForm`**, **`PlatformPageForm`** — built on framework `PageForm` / `PageForm*` inputs with **react-hook-form**. Do not invent per-field `useState` forms
- Prefer left-aligned single-column layouts consistent with surrounding pages
- Validation messages must be human-readable (no regex dumps); associate errors with inputs via framework validated inputs
- Popover / helper text on labels for longer guidance; keep helper text brief under fields
- Typeahead / async select patterns for large option sets — follow existing `PageForm` select inputs; avoid native `<select>` for new UI
- Edit flows: **`reset(record)`** with the loaded record's values when the dialog opens or the edited record changes. A bare `reset()` restores the defaults from the first render.
- Submit / Cancel: pass `submitText` / `onCancel` to the page form (default footer renders `PageFormSubmitButton` + `PageFormCancelButton` with Cancel as `variant="link"`). Override `footer` only when a page already uses a custom footer
- **Conditional options:** When a selected value reveals more fields, group them under an **Options** section. Use the same section treatment in forms and details views — heading hierarchy, spacing, field order, labels, and control types — via framework `PageForm` / `PageDetails` layout, not page-specific styling.

---

## 5. Details

- Use **`PageDetails`** + **`PageDetail`** (or `PageDetailsFromColumns` when deriving from table column defs)
- Framework `PageDetails` reads form/details preferences from `PageSettingsProvider` (`formLayout` / `formColumns`)
- Omit empty optional fields rather than showing noisy placeholders unless the product already shows "None" / similar consistently
- **Conditional options** in read-only views: mirror the form **Options** section treatment (same headings, spacing, and field order) when a value implies dependent fields
- For JSON / script / logs, reuse established clipboard / code display patterns in the workspace — do not invent a third viewer

---

## 6. Empty, loading, and error states

Use framework helpers — not ad-hoc centered markup:

| Scenario          | Prefer                                                                                              |
| ----------------- | --------------------------------------------------------------------------------------------------- |
| Initial page load | `LoadingPage` / `LoadingState`                                                                      |
| No data yet       | Table `emptyState*` props, `PageTableEmptyState`, or `EmptyStateNoData` + create CTA when permitted |
| No filter results | `PageTable` filtered-empty UI (clear filters)                                                       |
| Error loading     | `EmptyStateError` / table error state                                                               |
| Unauthorized      | `EmptyStateUnauthorized` / `PageLayoutWithUnauthorized`                                             |
| Missing route     | `PageNotFound`                                                                                      |
| Stub route        | `PageNotImplemented`                                                                                |

Import from `@ansible/ansible-ui-framework` when exported; otherwise use the framework deep path (`…/components/EmptyState*`, `…/PageTable/PageTableEmptyState`).

**Primary CTAs on empty lists:** Many legacy lists show both a toolbar Create and an empty-state Create. For **new** work, prefer a single obvious primary entry point when you can do so without fighting existing page patterns.

Copy: sentence case for empty-state headings (`docs/dev/capitalization.md`).

### Feedback placement

| Situation                                 | Prefer                                                                                                                                      |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Field validation errors                   | Framework **validated** inputs / form error text tied to the field                                                                          |
| Page- or section-level load/save problems | Inline **`Alert`** or table/page error empty states — not only a silent failure                                                             |
| Completed create/update/delete/sync       | **`usePageAlertToaster`** / `PageAlertToaster` success (or danger) toast — users should not have to infer success only from the UI changing |

Use toaster alerts for **completed actions**; use **inline** feedback for problems the user must read in context before continuing.

---

## 7. Dialogs and confirmations

| Need                             | Use                                                                                                                                                |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stacked / custom modal content   | `usePageDialogs().pushDialog(…)` / `popDialog` (`PageDialog`). Prefer this over new stacks; some legacy code still uses deprecated `usePageDialog` |
| Bulk delete / confirm + progress | **`useBulkConfirmation`** (+ `useEdaBulkConfirmation` / `useHubBulkConfirmation` when in those workspaces)                                         |
| Multi-select picker modal        | `MultiSelectDialog` / `useSelectDialog`                                                                                                            |

### Destructive confirmation

- Prefer **`useBulkConfirmation`** over copy-pasted PF `Modal` stacks for delete / bulk destructive actions
- Set **`isDanger`** for permanent / high-risk actions (warning title icon + danger confirm)
- Pass a non-empty **`confirmText`** for permanent deletes so the checkbox gates confirm (empty `confirmText` skips the gate)
- Confirm label should include the action + resource type (e.g. "Delete user")
- Cancel is a link-style control in `BulkConfirmationDialog`

### Severity guidance

| Tier                        | When                           | Confirm                 | Checkbox                    |
| --------------------------- | ------------------------------ | ----------------------- | --------------------------- |
| Standard                    | Reversible / low risk          | `primary`               | Usually no                  |
| Danger                      | Risky remove / unassign / stop | `danger` + warning icon | Optional                    |
| Destructive acknowledgement | Permanent delete               | `danger` + warning icon | Non-empty **`confirmText`** |

Disclose irreversible side effects in the body when the API/product defines them. Reuse the same confirmation hook from list and details entry points.

---

## 8. CRUD patterns

Consistent verbs (match neighboring screens):

- **Create** ↔ **Delete**
- **Add** ↔ **Remove** (in-platform associations)
- **Assign** ↔ **Unassign**
- Prefer existing product wording for disconnect / revoke / cancel / stop

| Flow                  | Prefer when                                                                        |
| --------------------- | ---------------------------------------------------------------------------------- |
| Full-page create/edit | Many fields, complex validation, or create already full-page                       |
| Modal create/edit     | Few fields; stay in list context                                                   |
| Full-page wizard      | Multi-step with independent data (tables, large selections) — use **`PageWizard`** |
| Detail full page      | Rich resource information + tabs                                                   |
| Inline edit           | Single-field / switch toggles only                                                 |

After delete: remove from list or navigate back; use framework alert toaster patterns for success/failure.

---

## 9. Actions (`PageActions`)

- Declare actions as `IPageAction<T>[]` with correct `PageActionSelection` (`None` / `Single` / `Multiple`)
- Put rarely used / destructive items in kebab (`Dropdown`); pin frequent actions with `isPinned` when matching sibling pages
- Order: non-destructive first, separator, destructive last (`isDanger: true`)
- Labels: sentence case **verb + noun** action text per capitalization guide (e.g. "Create user", "Edit credential", "Delete organization")
- Pair actions with a familiar **icon** where appropriate — the icon supports the label; do not rely on icon alone
- Disable with an explanatory `isDisabled` string (tooltip) when the user can see the control but cannot use it
- `isHidden` applies to **`None` and `Single`** actions — not to **`Multiple`** bulk actions

---

## 10. Wizards

- Use **`PageWizard`** for multi-step flows. `usePageWizard` lives in `framework/PageWizard/PageWizardProvider` (not always re-exported from the package barrel)
- Dedicated route for large wizards (not a cramped modal)
- Steps: clear title + short explanation; validate before advancing
- Cancel defaults to `navigate(-1)` unless you pass `onCancel` for a specific return route
- Keep action verbs aligned across button, pending, toast, and error copy

---

## 11. Content, capitalization, and i18n

- Follow **`docs/dev/capitalization.md`** and [PatternFly capitalization](https://www.patternfly.org/ux-writing/capitalization)
- Wrap **static** UI copy in `t('…')`; render API-provided or user-provided dynamic values directly (do not pass names, labels, or descriptions through `t()` — punctuation such as `:` can be treated as an i18next namespace separator). Never compare translated strings in logic (see review-pr i18n safety check).
- Prefer actionable errors ("Unable to load organizations. Try again.") over opaque failures
- For **new** long-form blocks, prefer PF `Content` / `Title` when nearby code already does — do not mass-convert existing pages

---

## 12. Accessibility

Target **WCAG 2.1 AA** / Section 508-minded implementation. PatternFly helps; compositions still need care.

### Required practices

- Semantic structure and landmarks via PF / framework shell
- Heading order without skipped levels on new screens
- Every interactive control keyboard operable; visible focus (do not remove outlines without a compliant replacement)
- Modals: focus trap while open; return focus to the invoker on close (PF Modal + dialog helpers)
- Forms: real labels; validation exposed to assistive tech via framework validated inputs
- Do not convey status by color alone — pair with icon + text
- Decorative icons: `aria-hidden`; informative images need `alt`
- Tooltips on non-focusable elements need a focusable host (`tabIndex={0}` or wrap in a focusable control)

### Testing

- Vitest: prefer roles/labels; `userEvent.setup()` for new interaction tests (see AGENTS.md)
- ESLint: `eslint-plugin-jsx-a11y` — no new suppressions
- Manual: keyboard through primary flows on changed screens
- Live UI: Playwright MCP / browser tools at `https://localhost:4100` — for local HTTPS certificate warnings, follow `.agents/skills/write-playwright-e2e/references/playwright-e2e.md` (Playwright `ignoreHTTPSErrors` in config; browser MCP may need the documented `thisisunsafe` workaround on the warning page)

---

## 13. Styling rules

### Priority order

1. PatternFly props / variants
2. PF6 design tokens — `var(--pf-t--global--*)`
3. **styled-components** or co-located `.css` for unavoidable overrides (keep scoped to the component)
4. Inline `style` only for runtime-dynamic values

### Do not

- Global unscoped CSS targeting PF class names or element types from shared sheets
- Hard-coded spacing/colors when a token exists
- Expand `eslint-disable` to paper over styling issues

---

## 14. Verify UI before handoff

1. Implement with framework compositions above
2. Run relevant Vitest / `npm test` gates for touched code
3. Manually or via Playwright MCP: loading, empty, error, success, dark/light if chrome changed
4. Keyboard pass on new interactive UI
5. Self-review with `.agents/skills/review-pr/SKILL.md` for UI PRs

Dev server: platform UI on **`https://localhost:4100`** (see AGENTS.md).

---

## Page layout checklist

- [ ] `PageLayout` → `PageHeader` → primary content (`PageTable` / `PageForm` / details/tabs) — or an established workspace equivalent
- [ ] Title / breadcrumbs / actions follow capitalization and header rules
- [ ] Lists use `PageTable` + workspace view hooks (URL-backed filters/sort/pagination/view type unless intentionally local); forms use workspace `*PageForm`; details use `PageDetails*`
- [ ] Table/card/list views expose the same critical info and actions when multiple layouts are enabled
- [ ] Empty / loading / error use framework / table empty helpers; inline feedback for field/page errors; toaster for completed actions
- [ ] Destructive actions use `useBulkConfirmation` / dialog helpers with correct danger + confirm text
- [ ] Actions declared via `PageActions` / `IPageAction` (not one-off kebab markup)
- [ ] Strings translated; no `t()` in conditionals
- [ ] New UI keyboard-reachable; no new a11y eslint suppressions
- [ ] Styles prefer PF props/tokens; overrides scoped (styled-components / local CSS)

---

## Quick reference: component selection

```text
What are you building?
├── List / table
│   ├── PageLayout + PageHeader + PageTable
│   ├── useAwxView / useHubView / useEdaView / usePlatformView / useInMemoryView
│   ├── PageActions for toolbar/row/bulk (pinned create common)
│   └── Empty: table emptyState* / PageTableEmptyState; filtered empty via PageTable
│
├── Detail
│   ├── PageHeader (breadcrumbs + actions)
│   ├── PageRoutedTabs as needed
│   └── PageDetails / PageDetail (or PageDetailsFromColumns)
│
├── Create / edit form
│   ├── Many fields → full-page Awx/Eda/Hub/Platform PageForm (submitText / onCancel)
│   ├── Few fields → modal via usePageDialogs + workspace PageForm
│   └── reset(record) when edit dialog opens or record changes
│
├── Multi-step wizard
│   └── PageWizard on a dedicated route (onCancel or navigate(-1))
│
├── Delete / bulk destructive
│   └── useBulkConfirmation (isDanger; non-empty confirmText for permanent delete)
│
├── Custom modal
│   └── usePageDialogs().pushDialog — not a new dialog stack
│
├── Unauthorized / not found
│   └── EmptyStateUnauthorized / PageNotFound / PageLayoutWithUnauthorized
│
└── Cross-cutting chrome
    ├── Nav → PageNavigation / use*Navigation
    ├── Theme → PageSettingsProvider / PageThemeSwitcher
    └── Icons → @patternfly/react-icons
```
