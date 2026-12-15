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
  const explicit = filters.organization ?? [];
  const orIds = filters.or__organization ?? [];
  if ([...explicit, ...orIds].some((id) => !organizations.has(id))) return false;

  const selectAll = /^(1|true|yes|on|t|y)$/i.test(
    filters.select_all_organization?.at(-1)?.trim() ?? ''
  );
  const covered = explicit.length && !selectAll ? explicit : [...organizations.keys()];
  const hasOtherOr = fields.some(
    (field) => field !== 'organization' && filters[`or__${field}`]?.some((value) => value.trim())
  );
  const excluded = new Set(filters.excluded_organization);
  const remaining = covered.filter(
    (id) => !excluded.has(id) && (hasOtherOr || !orIds.length || orIds.includes(id))
  );
  return remaining.length > 0 && remaining.every((id) => organizations.get(id) === true);
}
