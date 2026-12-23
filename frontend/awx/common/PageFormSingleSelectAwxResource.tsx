import {
  ITableColumn,
  IToolbarFilter,
  usePageDialog,
  QueryParams,
} from '@ansible/ansible-ui-framework';
import { SingleSelectDialog } from '@ansible/ansible-ui-framework/PageDialogs/SingleSelectDialog';
import { PageFormAsyncSingleSelect } from '@ansible/ansible-ui-framework/PageForm/Inputs/PageFormAsyncSingleSelect';
import {
  PageAsyncQueryErrorText,
  PageAsyncSelectOptionsFn,
} from '@ansible/ansible-ui-framework/PageInputs/PageAsyncSelectOptions';
import { useID } from '@ansible/ansible-ui-framework/hooks/useID';
import { RequestError } from '@ansible/common-ui/crud/RequestError';
import { requestGet } from '@ansible/common-ui/crud/Data';
import { useGetItem } from '@ansible/common-ui/crud/useGet';
import { Spinner } from '@patternfly/react-core';
import { ReactNode, useCallback, useMemo } from 'react';
import { FieldPath, FieldValues, PathValue, useFormContext, useWatch } from 'react-hook-form';
import { AwxItemsResponse } from './AwxItemsResponse';
import { AwxResourceWithOrganization, formatAwxResourceLabel } from './formatAwxResourceLabel';
import { useAwxView } from './useAwxView';
import { AllResources } from '../resources/templates/WorkflowVisualizer/types';

type ResourceType = {
  resource: AllResources;
};

export function PageFormSingleSelectAwxResource<
  Resource extends AwxResourceWithOrganization,
  FormData extends FieldValues = FieldValues,
  Name extends FieldPath<FormData> = FieldPath<FormData>,
  Value extends number = PathValue<FormData, Name>,
>(
  props: Readonly<{
    id?: string;
    name: Name;
    label: string;
    isRequired?: boolean;
    isDisabled?: string;
    url: string;
    toolbarFilters?: IToolbarFilter[];
    tableColumns: ITableColumn<Resource>[];
    defaultSelection?: Value[];
    placeholder: string;
    queryPlaceholder: string;
    queryErrorText: PageAsyncQueryErrorText;
    helperText?: string;
    additionalControls?: React.ReactNode;
    labelHelp?: string;
    queryParams?: QueryParams;
    summaryFieldsPath?: string;
    noResultsMessage?: React.ReactNode;
    enableBrowse?: boolean;
    formatLabel?: (item: Resource) => string;
  }>
) {
  const id = useID(props);
  const formatLabel = props.formatLabel ?? formatAwxResourceLabel;
  const resourceObject = useWatch<ResourceType, 'resource'>({
    name: 'resource',
  });
  const queryOptions = useCallback<PageAsyncSelectOptionsFn<PathValue<FormData, Name>>>(
    async (options) => {
      try {
        const baseUrl = props.url.split('?')[0];
        const queryString = props.url.split('?')[1];
        const urlSearchParams = new URLSearchParams(queryString);
        urlSearchParams.delete('page_size');
        urlSearchParams.set('page_size', '10');
        urlSearchParams.delete('order_by');
        urlSearchParams.set('order_by', 'name');
        if (props.queryParams) {
          for (const [key, value] of Object.entries(props.queryParams)) {
            if (Array.isArray(value)) {
              for (const subVal of value) {
                urlSearchParams.append(key, subVal);
              }
              continue;
            }
            urlSearchParams.set(key, value);
          }
        }
        if (options.next) urlSearchParams.set('name__gt', options.next.toString());
        if (options.search) urlSearchParams.set('search', options.search);
        const response = await requestGet<AwxItemsResponse<Resource>>(
          baseUrl + '?' + decodeURIComponent(urlSearchParams.toString()),
          options.signal
        );
        return {
          remaining: response.count - response.results.length,
          options:
            response.results?.map((resource) => ({
              label: formatLabel(resource),
              value: resource.id as PathValue<FormData, Name>,
              description: resource.description,
            })) ?? [],
          next: response.results[response.results.length - 1]?.name,
        };
      } catch (error) {
        if (options.signal?.aborted) {
          return {
            remaining: 0,
            options: [],
            next: 0,
          };
        }
        throw error;
      }
    },
    [props.url, props.queryParams, formatLabel]
  );

  const [_, setDialog] = usePageDialog();

  const { setValue } = useFormContext<FormData>();
  const value = useWatch<FormData>({ name: props.name });
  const openSelectDialog = useCallback(
    (onSelect: (resource: Resource) => void) => {
      setDialog(
        <SelectResource<Resource>
          title={props.label}
          url={props.url}
          onSelect={onSelect}
          toolbarFilters={props.toolbarFilters}
          tableColumns={props.tableColumns}
          defaultSelection={value ? [{ id: value }] : []}
          queryParams={props.queryParams}
        />
      );
    },
    [
      props.label,
      props.tableColumns,
      props.toolbarFilters,
      props.url,
      setDialog,
      value,
      props.queryParams,
    ]
  );

  const fallbackName = (
    resourceObject?.summary_fields as Record<string, { name: string }> | undefined
  )?.[props.summaryFieldsPath ?? '']?.name;

  const queryLabel = useCallback(
    (selectedValue: Value) => (
      <AsyncFormattedAwxResourceLabel<Resource>
        url={props.url.split('?')[0]}
        id={selectedValue as unknown as number}
        formatLabel={formatLabel}
        resourceName={fallbackName}
      />
    ),
    [formatLabel, fallbackName, props.url]
  );

  return (
    <PageFormAsyncSingleSelect<FormData, Name>
      id={id}
      name={props.name}
      label={props.label}
      queryOptions={queryOptions}
      placeholder={props.placeholder}
      queryPlaceholder={props.queryPlaceholder}
      queryErrorText={props.queryErrorText}
      isRequired={props.isRequired}
      isDisabled={props.isDisabled}
      helperText={props.helperText}
      labelHelp={props.labelHelp}
      onBrowse={
        props.enableBrowse === false
          ? undefined
          : () =>
              openSelectDialog((resource) =>
                setValue(props.name, resource.id as PathValue<FormData, Name>)
              )
      }
      queryLabel={queryLabel}
      additionalControls={props.additionalControls}
      noResultsMessage={props.noResultsMessage}
    />
  );
}

function AsyncFormattedAwxResourceLabel<Resource extends AwxResourceWithOrganization>(props: {
  url: string;
  id: number | undefined;
  formatLabel: (resource: Resource) => string;
  resourceName?: string;
}): ReactNode {
  const { data, isLoading, error } = useGetItem<Resource>(props.url, props.id, {
    refreshInterval: 0,
  });

  if (props.id === undefined) return null;
  if (isLoading) return <Spinner size="md" />;

  if (error) {
    if (error.name === 'RequestError') {
      const requestError = error as RequestError;
      if (requestError.statusCode === 404) {
        return props.id.toString();
      }
      if (requestError.statusCode === 403) {
        return props.resourceName;
      }
      return error.message;
    }
  }

  if (!data) {
    return props.id.toString();
  }

  return props.formatLabel(data);
}

function SelectResource<Resource extends AwxResourceWithOrganization>(
  props: Readonly<{
    title: string;
    url: string;
    onSelect: (resource: Resource) => void;
    defaultSelection?: { id: number }[];
    toolbarFilters?: IToolbarFilter[];
    tableColumns: ITableColumn<Resource>[];
    queryParams?: QueryParams;
  }>
) {
  const urlSearchParams = useMemo(() => new URLSearchParams(props.url.split('?')[1]), [props.url]);

  const queryParams = useMemo(() => {
    const query: QueryParams = {};
    urlSearchParams.forEach((value, key) => (query[key] = value));
    return query;
  }, [urlSearchParams]);

  const view = useAwxView<Resource>({
    url: props.url.split('?')[0],
    toolbarFilters: props.toolbarFilters,
    tableColumns: props.tableColumns,
    disableQueryString: true,
    defaultSelection: props.defaultSelection as Resource[],
    queryParams: props.queryParams ?? queryParams,
  });
  return (
    <SingleSelectDialog<Resource>
      title={props.title}
      onSelect={props.onSelect}
      toolbarFilters={props.toolbarFilters ?? []}
      tableColumns={props.tableColumns}
      view={view}
    />
  );
}
