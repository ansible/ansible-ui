import {
  ISelected,
  ITableColumn,
  IToolbarFilter,
  IView,
  useSelected,
  useView,
  QueryParams,
  buildQueryString,
} from '@ansible/ansible-ui-framework';
import { getItemKey, useFetcher } from '@ansible/common-ui/crud/Data';
import { RequestError } from '@ansible/common-ui/crud/RequestError';
import { useIsMountedRef } from '@ansible/ansible-ui-framework/components/useIsMounted';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import useSWR from 'swr';
import { EdaItemsResponse } from './EdaItemsResponse';

/** Poll cadence for EDA views while a listed item is in a transient state. */
export const EDA_POLL_INTERVAL_MS = 5000;

/**
 * Builds an SWR refreshInterval that keeps an EDA list revalidating while any
 * listed item matches pollWhile, and stops polling once everything settled
 * (AAP-103745: statuses used to go stale until a full page reload).
 */
export function edaListPollInterval<T>(
  pollWhile: (item: T) => boolean
): (latest?: EdaItemsResponse<T>) => number {
  return (latest) => ((latest?.results ?? []).some(pollWhile) ? EDA_POLL_INTERVAL_MS : 0);
}

/** Single-item variant of edaListPollInterval, for detail pages. */
export function edaItemPollInterval<T>(pollWhile: (item: T) => boolean): (latest?: T) => number {
  return (latest) => (latest && pollWhile(latest) ? EDA_POLL_INTERVAL_MS : 0);
}

export type IEdaView<T extends { id: number | string }> = IView &
  ISelected<T> & {
    itemCount: number | undefined;
    pageItems: T[] | undefined;
    refresh: () => Promise<void>;
    selectItemsAndRefresh: (items: T[]) => void;
    unselectItemsAndRefresh: (items: T[]) => void;
    updateItem: (item: T) => void;
  };

export function useEdaView<T extends { id: number | string }>(options: {
  url: string;
  viewPage?: number;
  viewPerPage?: number;
  toolbarFilters?: IToolbarFilter[];
  tableColumns?: ITableColumn<T>[];
  queryParams?: QueryParams;
  disableQueryString?: boolean;
  defaultSort?: string | undefined;
  defaultSortDirection?: 'asc' | 'desc' | undefined;
  defaultSelection?: T[];
  /** Keep revalidating while any listed item matches (opt-in, AAP-103745). */
  pollWhile?: (item: T) => boolean;
}): IEdaView<T> {
  let { url } = options;
  const { toolbarFilters, tableColumns, disableQueryString } = options;

  let defaultSort: string | undefined = options.defaultSort;
  let defaultSortDirection: 'asc' | 'desc' | undefined = options.defaultSortDirection;

  // If a column is defined with defaultSort:true use that column to set the default sort, otherwise use the first column
  if (tableColumns && tableColumns.length) {
    const defaultSortColumn = tableColumns.find((column) => column.defaultSort) ?? tableColumns[0];
    defaultSort = defaultSortColumn?.sort;
    defaultSortDirection = defaultSortColumn?.defaultSortDirection;
  }

  const view = useView({
    defaultValues: { sort: defaultSort, sortDirection: defaultSortDirection },
    disableQueryString,
  });
  const itemCountRef = useRef<{ itemCount: number | undefined }>({ itemCount: undefined });

  const mountedRef = useIsMountedRef();
  const queryString = buildQueryString(view, toolbarFilters ?? [], options.queryParams ?? {});
  const [lastQueryString, setLastQueryString] = useState(queryString);
  useEffect(() => {
    if (mountedRef.current) {
      setLastQueryString(queryString);
    }
  }, [mountedRef, queryString]);

  if (mountedRef.current) {
    url += queryString;
  } else {
    url += lastQueryString;
  }
  const fetcher = useFetcher();
  const pollWhile = options.pollWhile;
  const swrConfiguration = useMemo(
    () => (pollWhile ? { refreshInterval: edaListPollInterval(pollWhile) } : undefined),
    [pollWhile]
  );
  const response = useSWR<EdaItemsResponse<T>>(url, fetcher, swrConfiguration);
  const { data, mutate } = response;
  const refresh = useCallback(async () => {
    await mutate().finally(() => {});
  }, [mutate]);

  // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
  let error: Error | undefined = response.error;
  if (error instanceof RequestError) {
    if (error.statusCode === 404 && view.page > 1) {
      view.setPage(1);
      error = undefined;
    }
  }

  const selection = useSelected(data?.results ?? [], getItemKey, options.defaultSelection);

  if (data?.count !== undefined) {
    itemCountRef.current.itemCount = data?.count;
  }

  const selectItemsAndRefresh = useCallback(
    (items: T[]) => {
      selection.selectItems(items);
      void refresh();
    },
    [refresh, selection]
  );

  const unselectItemsAndRefresh = useCallback(
    (items: T[]) => {
      selection.unselectItems(items);
      void refresh();
    },
    [refresh, selection]
  );

  const [items, setItems] = useState<T[] | undefined>(undefined);

  useEffect(() => {
    setItems(data?.results);
  }, [data?.results]);

  const updateItem = useCallback(
    (item: T) => {
      if (!item) return;
      const index = items?.findIndex((i) => getItemKey(i) === getItemKey(item));
      if (index !== undefined && index !== -1) {
        const newItems = [...(items || [])];
        newItems[index] = item;
        setItems(newItems);
      }
    },
    [items]
  );

  return useMemo(() => {
    return {
      refresh,
      itemCount: itemCountRef.current.itemCount,
      pageItems: items,
      updateItem,
      error,
      ...view,
      ...selection,
      selectItemsAndRefresh,
      unselectItemsAndRefresh,
    };
  }, [
    items,
    updateItem,
    error,
    refresh,
    selectItemsAndRefresh,
    selection,
    unselectItemsAndRefresh,
    view,
  ]);
}
