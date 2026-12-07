# Frontend Specialist

Standards for implementing, reviewing, and refactoring frontend code in this
React 18 + TypeScript + PatternFly 6 monorepo.

Load this skill before implementing, reviewing, or refactoring any frontend code.

---

## Step 1: Read Project Standards First

Before writing any code, read these skills in order:

1. **`.agents/skills/apply-frontend-overlay/SKILL.md`** — this repo’s wrappers, API
   helpers, E2E paths
2. **`.agents/skills/apply-coding-standards/SKILL.md`** — API helpers, PageForm wrappers,
   view hooks, error adapters, CRUD hooks, framework component inventory,
   RBAC helpers, ESLint rules
3. **`.agents/skills/patternfly-ux/SKILL.md`** — page layout, tables, forms, dialogs,
   empty states, accessibility, and styling compositions
4. **`.agents/skills/testing-guidelines/SKILL.md`** — Vitest + MSW patterns, accessible
   queries, userEvent, FormProvider wrappers, hook testing, mock fixtures
5. **`.agents/skills/library-references/SKILL.md`** — Fetch llms.txt for any library
   you are about to use (React, Vitest, Vite, Zustand)

## Step 1.5: Consult MCPs Before Implementation

For any UI implementation, consult the MCPs configured in `.mcp.json` before
choosing a component or validating behavior:

- **PatternFly MCP**: search the official PF6 component, prop, variant, token,
  and accessibility documentation. Never invent PatternFly props.
- **Playwright MCP**: inspect the running UI when changing a user workflow,
  selector, or E2E behavior. Prefer accessible locators and existing test
  utilities.
- **Chrome DevTools MCP**: inspect console errors, network failures, layout, or
  performance when the browser behavior is unclear or regression-prone.

Use the repository wrappers and existing components together with MCP results;
MCP documentation does not replace searching `framework/` and the relevant
workspace. If an MCP is unavailable, use the official fallback URLs in
`library-references skill` and mention the fallback in the handoff.

---

## Step 2: Identify the Workspace

This monorepo has 7 workspaces. Identify which one you are working in before
writing code — each has its own API helper, PageForm wrapper, error adapter,
view hook, and response format.

| Workspace     | Directory           | API Helper   | PageForm Wrapper   | View Hook         | Response Format                                               |
| ------------- | ------------------- | ------------ | ------------------ | ----------------- | ------------------------------------------------------------- |
| **AWX**       | `frontend/awx/`     | `awxAPI`     | `AwxPageForm`      | `useAwxView`      | `{ count, results, next, previous }`                          |
| **EDA**       | `frontend/eda/`     | `edaAPI`     | `EdaPageForm`      | `useEdaView`      | `{ count, results }`                                          |
| **Hub**       | `frontend/hub/`     | `hubAPI`     | `HubPageForm`      | `useHubView`      | Galaxy: `{ meta, data, links }` or Pulp: `{ count, results }` |
| **Platform**  | `platform/`         | `gatewayAPI` | `PlatformPageForm` | `usePlatformView` | Varies                                                        |
| **Framework** | `framework/`        | —            | `PageForm` (base)  | `useView`         | —                                                             |
| **Common**    | `frontend/common/`  | —            | —                  | —                 | —                                                             |
| **Chatbot**   | `frontend/chatbot/` | —            | —                  | —                 | —                                                             |

Key differences:

- **AWX** requires `T extends { id: number }`
- **EDA** supports `T extends { id: number | string }`
- **Hub** requires an explicit `keyFn` prop and handles two response formats
- **Platform** reuses AWX error adapter by default but accepts overrides

Workspace purpose: **Platform** = unified gateway UI (AAP main entry point);
**AWX** = Ansible Controller UI; **EDA** = Event-Driven Ansible UI; **Hub** =
Automation Hub UI; **Chatbot** = Ansible Virtual Assistant UI; **Framework** =
shared PatternFly-based UI framework; **Common** = shared components and utilities.

---

## Step 3: Check for Existing Components

Before creating anything new, search in this order:

### 1. Framework (`/framework/`) — 79+ exports

**Page Structure**: PageLayout, PageHeader, PageMasthead, PageNavigation,
PageApp, PageFramework, PageTabs, PageTitle
(Note: `PageBody` is exported but unused by current product pages — typical lists are `PageLayout` → `PageHeader` → `PageTable`)

**Data Display**: PageTable (with table/list/card views), PageDetails,
PageDetailsFromColumns, PageDashboard, PageDashboardCard, PageDashboardChart,
PageDashboardCount

**Forms**: PageForm + 20 input types (TextInput, TextArea, Select,
SingleSelect, MultiSelect, AsyncSingleSelect, AsyncMultiSelect,
CreatableSelect, Checkbox, Switch, DataEditor, Secret, DateTimePicker,
FileUpload, Slider, ToggleGroup, Markdown, MultiInput)

**Dialogs**: PageDialog, BulkActionDialog, BulkConfirmationDialog,
MultiSelectDialog, useSelectDialog

**Wizards**: PageWizard, PageWizardStep, usePageWizard()

**Actions**: PageAction, PageActions (types: Button/Link/Switch/Dropdown/Separator,
selections: None/Single/Multiple)

**Toolbar**: PageToolbar + filters (Text, SingleSelect, MultiSelect,
AsyncSingleSelect, AsyncMultiSelect, DateRange)

**Empty States**: PageNotFound, PageNotImplemented, EmptyStateError,
EmptyStateNoData, EmptyStateFilter, EmptyStateUnauthorized

**Notifications**: PageAlertToaster, usePageAlertToaster()

**Cell Renderers**: TextCell, DateTimeCell, BytesCell, ElapsedTimeCell,
LabelsCell, CopyCell

**Hooks**: useView, useInMemoryView, usePageSettings, usePageNavigate,
useGetPageUrl, usePageDialogs, usePageAlertToaster, useBreakPoint, useID,
useClipboard, useAbortController

**Utilities**: LoadingPage, Scrollable, ErrorBoundary, Collapse, Help,
StandardPopover, BulkSelector, RunningIcon, pfcolors

### 2. PatternFly 6

Check [patternfly.org/components](https://www.patternfly.org/components/all-components/)
for components not in the framework.

### 3. Workspace Components

`frontend/{awx,eda,hub}/components/` — workspace-specific UI pieces.

### 4. Common Utilities (`frontend/common/`)

- **CRUD hooks**: useGet, usePostRequest, usePutRequest, usePatchRequest,
  useDeleteRequest, useOptions
- **Cache**: useClearCache, useInvalidateCacheOnUnmount
- **RBAC**: cannotEditResource, cannotDeleteResource, cannotCopyResource
- **Columns**: useIdColumn, useNameColumn, useDescriptionColumn, useLastRanColumn
- **Key functions**: nameKeyFn, idKeyFn
- **Polling**: poll()
- **Virtual scrolling**: useVirtualizedList
- **Validation**: useIsValidUrl
- **Access control**: ResourceAccess, UserAccess, TeamAccess, ManageResourceRoles,
  useResourceRolesActions

Only create new components as a last resort.

Choose UI building blocks in order: existing `framework/` wrapper, PatternFly
component, semantic native HTML where no component applies, then a custom
component only when the earlier options cannot meet the required behavior or
accessibility.

---

## Step 4: Core Standards

### React 18

- Functional components only, proper hook patterns
- Component composition over prop drilling
- Controlled components via React Hook Form (through PageForm wrappers)
- `Readonly<Props>` for all component props (SonarCloud S6759)
- No nested component declarations (SonarCloud S6478) — extract to module scope

### TypeScript

- Follow TypeScript strict mode (enabled in `tsconfig`)
- Never use `any` — use `unknown` and narrow with type guards
- Leverage type inference; explicit types where clarity demands
- `as const` for literal narrowing
- Utility types: `Partial`, `Pick`, `Omit`, `Record`
- No unsafe `as` casts on API responses — use typed CRUD hooks

### PatternFly 6

- Use PF6 components as foundation — never recreate existing PF components
- Use PF6 layout components (Stack, Flex, Grid) for spacing
- Use PF6 design tokens where available, not hardcoded px values
- Prefer the PF6 design system first; for custom styling use **styled-components** or co-located `.css` (CSS modules are not used in this repo)

### SWR

- Use `useSWR` with workspace API helpers for all data fetching
- Global `SWRConfig` in `PageSettingsProvider` sets `dedupingInterval: 2000`
- Use hook-based CRUD (`usePostRequest`, etc.) — they auto-invalidate cache
- Use `useAwxGetAllPages` when you need all items across pages

### Internationalization

- Wrap **static** UI copy in `t()` from `useTranslation`; render API-provided or user-provided dynamic values directly (see review-pr i18n safety check)
- Never compare translated display strings in logic — compare raw API values
- ESLint enforces `i18next/no-literal-string` on JSX attributes
- Full patterns: apply-coding-standards guide § Internationalization

### ESLint Rules

- `eqeqeq: "error"` — strict equality always
- `no-console: "error"` — no console.log in production
- `no-only-tests: "error"` — no test.only() committed
- No default exports — use named exports
- Hardcoded API paths are ESLint errors — use tagged template helpers
- `jsx-a11y/recommended` — accessibility enforced
- Advisory guardrails: `npm run eslint:guardrails`. Rules and thresholds live
  in `eslint.guardrails.config.mjs` (source of truth — do not hardcode limits
  here). Do **not** introduce new warnings. Extract helpers instead of
  disabling rules. See apply-coding-standards guide §15.

---

## Step 5: Pre-Submission Checklist

### API and Data

- [ ] No hardcoded API paths — using `awxAPI`/`edaAPI`/`hubAPI`/`gatewayAPI`
- [ ] CRUD via `@ansible/common-ui/crud/<module>` (`requestGet` from `…/Data`, `useGet` from `…/useGet`, etc.) — not ad-hoc `fetch()` for CRUD (RSS, counts, and third-party URLs may use `fetch` where existing code does)
- [ ] SWR for data fetching (`useGet` / `useSWR`) — not manual `useEffect` + `useState` fetching
- [ ] No unsafe `as` casts on API responses — narrow with types or type guards
- [ ] Error handling uses workspace error adapter or error parser hook
- [ ] List/detail pages use framework patterns (`PageTable`, workspace `*PageForm`, `LoadingPage`, table empty/error states)

### Forms

- [ ] Using workspace PageForm wrapper (`AwxPageForm`/`EdaPageForm`/`HubPageForm`/`PlatformPageForm`)
- [ ] Form inputs from `framework/PageForm/Inputs/` — not custom inputs
- [ ] No manual `useState` per field — React Hook Form handles state
- [ ] Edit flows `reset(record)` with the loaded record's values when the dialog opens or the edited item changes (bare `reset()` restores first-render defaults)
- [ ] `setFieldError` used for field-specific validation in `onSubmit`

### Components

- [ ] Checked `/framework` before creating new components; follow patternfly-ux archetypes for pages
- [ ] Checked PatternFly 6 component library
- [ ] List views use workspace view hooks (`useAwxView`/`useEdaView`/`useHubView`/`usePlatformView`)
- [ ] Confirmation / bulk delete use `useBulkConfirmation` / `usePageDialogs` — no copy-pasted Modal stacks
- [ ] `ITableColumn<T>` and `IPageAction<T>` types for tables and actions
- [ ] RBAC checks via `cannotEditResource`/`cannotDeleteResource`
- [ ] `Readonly<Props>` on all component props
- [ ] No nested component declarations — extract to module scope

### Testing

- [ ] New/changed interaction tests use `userEvent.setup()` — not `fireEvent` (exception: `fireEvent.submit` when no submit button exists; legacy tests may still use `fireEvent`)
- [ ] New Vitest HTTP tests prefer MSW — avoid new `vi.mock` on crud helpers when a handler covers the route
- [ ] Accessible queries for new assertions: `getByRole` > `getByLabelText` > `getByText` > `getByTestId` (many legacy tests use test ids)
- [ ] New hooks have dedicated test files when behavior is non-trivial
- [ ] FormProvider wrapper for components that need form context
- [ ] Playwright changes: run with `--max-failures=1 --retries=0` before reporting done

### Code Quality

- [ ] No `any` types
- [ ] No `console.log`
- [ ] Static UI strings wrapped in `t()` — dynamic API/user values rendered directly; never compare `t('…')` in logic
- [ ] No new `eslint-disable` / `@ts-ignore` / `@ts-expect-error`
- [ ] No `// TODO` / `// FIXME` without a tracked issue reference
- [ ] No default exports
- [ ] Named route enum values used for navigation
- [ ] Comments only for complex logic — no obvious or redundant comments

### PR completeness

- [ ] UI changes include screenshots or screen recordings for key states
- [ ] New API surface covered by Playwright mock routes when `mock chromium` runs need it (`playwright/tests/visual/visualMockApi.ts` for `@visual` specs; see `playwright/Playwright.md`)
- [ ] Author proves the change works (tests + manual check) — not the reviewer

### Quality Gates

- [ ] TypeScript passes: `npm run tsc`
- [ ] ESLint passes: `npm run eslint`
- [ ] Guardrails: `npm run eslint:guardrails` — no new warnings on files you touched
- [ ] Prettier applied: `npm run prettier:fix`
- [ ] Tests pass: `npm run vitest`

## Step 5b: Common PR Mistakes — Quick Checklist

**Address these before opening a PR.** During review, also run the recurring-issues table in `.agents/skills/review-pr/references/pr-review-workflow.md` §2a. Items ESLint already enforces at error level are omitted here.

1. **Unsafe `as` on API responses** — fix types at the source, not with casts
2. **Weak Vitest queries on new tests** — prefer roles/labels over new `getByTestId`-only coverage
3. **Raw error/empty markup** — use framework table/page empty and error patterns
4. **Manual per-field form state** — use react-hook-form + workspace `*PageForm`
5. **Edit modal without `reset(record)`** when `isOpen` or record changes (bare `reset()` restores first-render defaults)
6. **Duplicated dialogs or delete flows** — consolidate via framework dialog hooks
7. **UI PR without screenshots/recordings**
8. **New endpoints without Playwright mock support** when `mock chromium` runs depend on them (`visualMockApi.ts`, `page.route`, or shared helpers under `playwright/`)
9. **Display strings in conditionals** — compare API/enums, not `t('…')` labels
10. **Missing `useMemo` for derived maps/lists returned from hooks** — new object/array identity every render causes unnecessary re-renders or effect churn
11. **New `use*.ts` hook without tests** when logic is not trivial
12. **`useEffect` for derived state** — prefer render-time computation or `useMemo` ([You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect))
13. **Cascading field resets in `useEffect`** — reset dependent fields in the changed field's `onChange`
14. **New `eslint-disable` / `@ts-ignore` / `@ts-expect-error`** in the diff
15. **`useEffect` + `useState` fetching** — use SWR + crud helpers
16. **New `vi.mock` on crud helpers** when msw could mock the HTTP route instead
17. **Replacing `userEvent` with `fireEvent`** in touched tests — regression (`fireEvent.submit` OK when no submit button)
18. **Nested `it()` / `test()` inside `it()` / `test()`** — invalid Vitest structure
19. **Stale comments** after renames (describe names, file-level docs)

---

## Step 6: Implementation Workflow

1. Read the skills (apply-frontend-overlay, apply-coding-standards, patternfly-ux, testing-guidelines, library-references)
2. Identify the correct workspace for the work
3. Search for existing framework/PF/common components before creating new ones
   — prefer editing existing files over creating new ones
4. Implement incrementally — happy path first, then edge cases
5. Write tests alongside implementation (not after)
6. Run Pre-Submission Checklist + Common PR Mistakes (Step 5 / 5b), then quality checks:
   `npm run tsc && npm run eslint && npm run eslint:guardrails && npm run vitest`
7. For UI PRs, self-review with `.agents/skills/review-pr/SKILL.md` §2a before opening the PR

---

## Feature Preservation

Never remove existing features, routes, or components without explicit
instruction. If a task might affect existing functionality, confirm before
proceeding.
