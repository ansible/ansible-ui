import { IFilterState, IToolbarFilter, ToolbarFilterType } from '@ansible/ansible-ui-framework';
import { isValidDate, yyyyMMddFormat } from '@patternfly/react-core';

function isIsoDateString(value: string): boolean {
  const date = new Date(`${value}T00:00:00`);
  return isValidDate(date) && yyyyMMddFormat(date) === value;
}

export function isRequiredFilterValid(filter: IToolbarFilter, filterState: IFilterState): boolean {
  if (!('isRequired' in filter) || !filter.isRequired) return true;

  const values = filterState[filter.key];
  if (!values || values.length === 0) return false;

  // Custom date range requires 2 values: ['custom', 'start_date']
  // (end_date will default to the current date)
  // or 3 values: ['custom', 'start_date', 'end_date']
  // In both cases, start_date must not be after end_date — ISO date strings
  // compare correctly with simple string comparison.
  if (filter.type === ToolbarFilterType.DateRange && values[0] === 'custom') {
    if (values.length === 2) {
      if (!isIsoDateString(values[1])) return false;
      return values[1] <= yyyyMMddFormat(new Date());
    }
    if (values.length === 3) {
      if (!isIsoDateString(values[1]) || !isIsoDateString(values[2])) return false;
      return values[1] <= values[2];
    }
    return false;
  }

  return true;
}

export function hasValidRequiredFilters(
  toolbarFilters?: IToolbarFilter[],
  filterState?: IFilterState
): boolean {
  if (!toolbarFilters) return true;
  return toolbarFilters.every((filter) => isRequiredFilterValid(filter, filterState ?? {}));
}

export function getPeriodFilterParam(filterState: IFilterState, filter: IToolbarFilter) {
  let values = filterState[filter.key];
  if (values) values = values.filter((value) => value !== null);
  if (!values?.length) {
    return undefined;
  }
  if (values[0] === 'custom') {
    if (values.length === 2) {
      return [
        [filter.query, values[0]],
        ['start_date', values[1]],
        // No end date means "until today": the same local date isRequiredFilterValid compares
        // against. The API rejects start_date > end_date, so a UTC date could fall before a
        // start date that is valid locally (east of UTC, between local and UTC midnight).
        ['end_date', yyyyMMddFormat(new Date())],
      ];
    }
    if (values.length === 3) {
      return [
        [filter.query, values[0]],
        ['start_date', values[1]],
        ['end_date', values[2]],
      ];
    }
    return undefined;
  } else {
    return [[filter.query, values[0]]];
  }
}
