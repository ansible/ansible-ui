import type { IFilterState } from '@ansible/ansible-ui-framework';
import type { IAutomationDashboardCollectionStatus } from '../types';
import { isFilterStateShape } from './persistedFilterState';

const fields = ['organization', 'template', 'label', 'project'];
const knownKeys = new Set([
  'period',
  'tz',
  'start_date',
  'end_date',
  'job_type',
  'page',
  'page_size',
  'ordering',
  'order_by',
  'report_type',
  'export_format',
  ...fields.flatMap((field) => [
    field,
    `select_all_${field}`,
    `search_${field}`,
    `excluded_${field}`,
    `excluded_search_${field}`,
    `or__${field}`,
  ]),
]);

function readFilters(input: IFilterState | string | undefined): IFilterState | undefined {
  if (typeof input !== 'string') return input;
  try {
    const parsed: unknown = JSON.parse(input);
    return isFilterStateShape(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Reads an organization ID the way metrics-service does (Python `int()` on the stored string:
 * surrounding whitespace, a sign, leading zeros and `_` between digits are allowed) and returns
 * it in canonical form, so `"007"` and `"7"` are the same ID. `undefined` when it is not an ID.
 */
function parseOrganizationId(value: string): string | undefined {
  const match = /^\s*([+-]?)(\d+(?:_\d+)*)\s*$/.exec(value);
  if (!match) return undefined;
  const digits = match[2].replaceAll('_', '').replace(/^0+(?=\d)/, '');
  return match[1] === '-' && digits !== '0' ? `-${digits}` : digits;
}

/** A value Python `int()` might read with non-ASCII digits, which this parser does not. */
function mayBeOrganizationId(value: string): boolean {
  return /^\s*[+-]?[\p{Nd}_]+\s*$/u.test(value);
}

/**
 * The explicit, OR and excluded organization IDs of the filters, read like the backend does, or
 * `undefined` when the backend would deny: an explicit or OR value that is not an ID or not in the
 * scope, or an excluded value that it might read as an ID while this parser cannot.
 */
function readOrganizationIds(filters: IFilterState, organizations: Map<string, boolean>) {
  const explicit = (filters.organization ?? []).map(parseOrganizationId);
  const orIds = (filters.or__organization ?? []).map(parseOrganizationId);
  const inScope = (list: (string | undefined)[]): list is string[] =>
    list.every((id) => id !== undefined && organizations.has(id));
  if (!inScope(explicit) || !inScope(orIds)) return undefined;
  // Excluded values that are not IDs are dropped, as the backend does.
  const excludedValues = filters.excluded_organization ?? [];
  const excluded = excludedValues.map(parseOrganizationId);
  if (excludedValues.some((value, i) => !excluded[i] && mayBeOrganizationId(value))) {
    return undefined;
  }
  return { explicit, orIds, excluded };
}

/**
 * Whether the user may save the given filters: as a new report (the current filters) or to an
 * existing one (its stored filters, see canManageSavedReport). Mirrors the metrics-service edit
 * gate (`resolve_edit_coverage` in `apps/dashboard_reports/saved_report_scope.py`), so the UI does
 * not offer what the backend rejects, except organizations the backend cannot map:
 * - unknown keys (including the legacy `<field>__all` key), organization searches and
 *   organizations outside the scope deny;
 * - organization IDs are compared as integers, like the backend;
 * - `select_all_*` uses the DRF boolean values;
 * - `or__*` is handled although the UI never writes it, as stored filters may come from the API.
 */
export function canEditSavedReport(
  status: IAutomationDashboardCollectionStatus,
  isSuperuser: boolean,
  input: IFilterState | string | undefined
): boolean {
  if (status.scope === undefined || status.scope === 'global') return isSuperuser;
  if (status.scope !== 'organization' || !status.organizations?.length) return false;

  const filters = readFilters(input);
  if (!filters || Object.keys(filters).some((key) => !knownKeys.has(key))) return false;
  if (filters.search_organization?.some((term) => term.trim())) return false;

  const organizations = new Map(status.organizations.map((org) => [String(org.id), org.can_edit]));
  const ids = readOrganizationIds(filters, organizations);
  if (!ids) return false;
  const { explicit, orIds } = ids;

  const selectAll = /^(1|true|yes|on|t|y)$/i.test(
    filters.select_all_organization?.at(-1)?.trim() ?? ''
  );
  const covered = explicit.length && !selectAll ? explicit : [...organizations.keys()];
  const hasOtherOr = fields.some(
    (field) => field !== 'organization' && filters[`or__${field}`]?.some((value) => value.trim())
  );
  const excluded = new Set(ids.excluded);
  const remaining = covered.filter(
    (id) => !excluded.has(id) && (hasOtherOr || !orIds.length || orIds.includes(id))
  );
  return remaining.length > 0 && remaining.every((id) => organizations.get(id) === true);
}

/**
 * Whether the user may update or delete the given saved report. The backend lets organization
 * editors change only reports whose filters are a JSON string, the only shape the UI replays;
 * a report created through the API may hold a raw object instead.
 */
export function canManageSavedReport(
  status: IAutomationDashboardCollectionStatus,
  isSuperuser: boolean,
  savedFilters: unknown
): boolean {
  return canEditSavedReport(
    status,
    isSuperuser,
    typeof savedFilters === 'string' ? savedFilters : undefined
  );
}
