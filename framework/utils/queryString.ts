import {
  IFilterState,
  IToolbarFilter,
  IView,
  ToolbarFilterType,
  QueryParams,
} from '@ansible/ansible-ui-framework';
import { DateRangeFilterPresets } from '@ansible/ansible-ui-framework/PageToolbar/PageToolbarFilters/ToolbarDateRangeFilter';
import {
  MILLISECONDS_PER_DAY,
  MILLISECONDS_PER_HOUR,
  MILLISECONDS_PER_MONTH,
  MILLISECONDS_PER_WEEK,
} from './dateRangeOffsets';

export function buildQueryString(
  view: IView,
  toolbarFilters: IToolbarFilter[],
  queryParams: QueryParams
) {
  const { page, perPage, sort, sortDirection, filterState } = view;

  const query = new URLSearchParams([
    ...paramsToSearchObj(queryParams),
    ...filtersToSearchObj(toolbarFilters, filterState),
  ]);

  if (sort && query.get('order_by') === null) {
    query.append('order_by', sortDirection === 'desc' ? `-${sort}` : sort);
  }
  query.append('page', page.toString());
  query.append('page_size', perPage.toString());

  return `?${query.toString()}`;
}

export function paramsToSearchObj(queryParams: QueryParams) {
  const params = new URLSearchParams();

  Object.entries(queryParams).forEach(([key, value = '']) => {
    if (Array.isArray(value)) {
      value.forEach((subval) => {
        params.append(key, subval);
      });
    } else {
      params.append(key, value);
    }
  });

  return params;
}

function shouldAppendFilterValue(
  toolbarFilter: IToolbarFilter | undefined,
  value: string | string[] | undefined
): value is string | string[] {
  if (value === undefined || value === null) return false;
  if (Array.isArray(value)) return value.length > 0;
  if (value !== '') return true;
  return Boolean(toolbarFilter?.preserveEmptyValue);
}

export function filtersToSearchObj(toolbarFilters: IToolbarFilter[], filterState: IFilterState) {
  const params = new URLSearchParams();

  for (const key in filterState) {
    const toolbarFilter = toolbarFilters?.find((filter) => filter.key === key);
    const [param, value] = getFilterParam(filterState, toolbarFilter);
    if (param && shouldAppendFilterValue(toolbarFilter, value)) {
      appendFilterValues(params, param, value);
    }
    // Support for Activity Stream needing two values
    if (param === 'or__object1__in' && value) {
      appendFilterValues(params, 'or__object2__in', Array.isArray(value) ? value[0] : value);
    }
  }

  return params;
}

function appendFilterValues(params: URLSearchParams, param: string, value: string | string[]) {
  if (Array.isArray(value)) {
    value.forEach((val) => params.append(param, val));
    return;
  }
  params.append(param, value);
}

function getFilterParam(
  filterState: IFilterState,
  filter?: IToolbarFilter
): [string | undefined, string | string[] | undefined] {
  if (!filter) {
    return [undefined, undefined];
  }

  let values = filterState[filter.key];
  if (values) values = values.filter((value) => value !== null);

  if (!values?.length) {
    return [undefined, undefined];
  }
  const firstValue = values[0] ?? '';

  const activityStreamParam = getActivityStreamParam(filter, values, firstValue);
  if (activityStreamParam) return activityStreamParam;
  if (filter.query === 'object1__in') return [undefined, undefined];

  if (filter.query === 'search') {
    return [filter.query, values];
  }

  const dateRangeParam = getDateRangeParam(filter, values);
  if (dateRangeParam) return dateRangeParam;

  return getMultiValueFilterParam(filter, values, firstValue);
}

function getMultiValueFilterParam(
  filter: IToolbarFilter,
  values: string[],
  firstValue: string
): [string, string | string[]] {
  if (values.length === 1) {
    return [filter.query, firstValue];
  }

  if ('useAndOperator' in filter && filter.useAndOperator) {
    // In a few cases such as the labels filter, we want to use an AND operator which needs a chain__ prefix
    return [`chain__${filter.query}`, values];
  }

  return [`or__${filter.query}`, values];
}

function getActivityStreamParam(
  filter: IToolbarFilter,
  values: string[],
  firstValue: string
): [string, string] | undefined {
  if (filter.query !== 'object1__in') return undefined;
  if (values.length !== 1 || !values.some((value) => value !== '')) return undefined;
  return ['or__object1__in', firstValue.replaceAll('+', ',')];
}

function getDateRangeParam(
  filter: IToolbarFilter,
  values: string[]
): [string | undefined, string | undefined] | undefined {
  if (filter.type !== ToolbarFilterType.DateRange) return undefined;

  const name = `${filter.query}__gte`;
  const date = new Date(Date.now());
  date.setSeconds(0);
  date.setMilliseconds(0);
  const offsets: Partial<Record<DateRangeFilterPresets, number>> = {
    [DateRangeFilterPresets.LastHour]: MILLISECONDS_PER_HOUR,
    [DateRangeFilterPresets.Last24Hours]: MILLISECONDS_PER_DAY,
    [DateRangeFilterPresets.LastWeek]: MILLISECONDS_PER_WEEK,
    [DateRangeFilterPresets.LastMonth]: MILLISECONDS_PER_MONTH,
  };
  const offset = Object.prototype.hasOwnProperty.call(offsets, values[0])
    ? offsets[values[0] as DateRangeFilterPresets]
    : undefined;
  return offset === undefined
    ? [undefined, undefined]
    : [name, new Date(date.getTime() - offset).toISOString()];
}
