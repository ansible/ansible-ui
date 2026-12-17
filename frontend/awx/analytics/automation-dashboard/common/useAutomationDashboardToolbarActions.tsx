import {
  IFilterState,
  IPageAction,
  IPageActionButton,
  IToolbarFilter,
  PageActionSelection,
  PageActionType,
} from '@ansible/ansible-ui-framework';
import { ButtonVariant } from '@patternfly/react-core';
import { PencilAltIcon, PlusCircleIcon, TrashIcon } from '@patternfly/react-icons';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { AutomationDashboardDateRangeFilterPresets } from '../constants';
import { IDashboardFilterSet, IJobTemplate } from '../types';
import { useCreateToolbarFilterSet } from './useCreateToolbarFilterSet';
import { useRemoveToolbarFilterSet } from './useRemoveToolbarFilterSet';
import { useUpdateToolbarFilterSet } from './useUpdateToolbarFilterSet';
import { useAwxActiveUser } from '../../../common/useAwxActiveUser';
import { getSelectionFilterKeys, normalizeSelectionState } from '../utils/filterSelection';
import { hasValidRequiredFilters } from '../utils/queryString';
import { canEditSavedReport } from '../utils/canEditSavedReport';
import { useAutomationDashboardCollectionStatus } from './useAutomationDashboardCollectionStatus';

/**
 * A report action rendered in the dashboard's own report actions dropdown, which can show
 * secondary description text under the item label.
 */
export interface IDashboardReportAction extends IPageActionButton {
  description?: string;
}

/** Returns true when filterState is empty or equals the default (period = last 7 days only). */
function isDefaultFilterState(filterState: IFilterState | undefined): boolean {
  if (!filterState) return true;
  const activeEntries = Object.entries(filterState).filter(([, v]) => v && v.length > 0);
  if (activeEntries.length === 0) return true;
  return (
    activeEntries.length === 1 &&
    activeEntries[0][0] === 'period' &&
    activeEntries[0][1]?.length === 1 &&
    (activeEntries[0][1][0] as AutomationDashboardDateRangeFilterPresets) ===
      AutomationDashboardDateRangeFilterPresets.last_7_days
  );
}

function getSaveDisabledReason(
  superuserDisabledReason: string | undefined,
  validFilters: boolean,
  filterState: IFilterState | undefined,
  t: (key: string) => string
): string | undefined {
  if (superuserDisabledReason) return superuserDisabledReason;
  if (!validFilters) return t('Enter a valid custom date range before saving');
  if (isDefaultFilterState(filterState)) return t('Modify filters before saving as a report');
  return undefined;
}

function getEditDisabledReason(
  superuserDisabledReason: string | undefined,
  validFilters: boolean,
  t: (key: string) => string
): string | undefined {
  if (superuserDisabledReason) return superuserDisabledReason;
  if (!validFilters) return t('Enter a valid custom date range before updating');
  return undefined;
}

export function useAutomationDashboardToolbarActions(props: {
  filterState?: IFilterState;
  toolbarFilters?: IToolbarFilter[];
  /** The custom start date is being edited and is not complete yet (not in filterState). */
  isStartDateIncomplete?: boolean;
  selectedFilterSet?: IDashboardFilterSet;
  onDelete: (deletedFilterSet: IDashboardFilterSet) => void;
  onSave: (filterSet: IDashboardFilterSet) => void;
}) {
  const { t } = useTranslation();
  const { activeAwxUser } = useAwxActiveUser();
  const { collectionStatus } = useAutomationDashboardCollectionStatus();
  const { toolbarFilters, isStartDateIncomplete, selectedFilterSet, onDelete, onSave } = props;
  // Values that select nothing (e.g. an exclusion without a selection, the mark of an earlier
  // version) are neither saved nor counted as modified filters.
  const filterState = useMemo(
    () =>
      props.filterState &&
      normalizeSelectionState(props.filterState, getSelectionFilterKeys(toolbarFilters)),
    [props.filterState, toolbarFilters]
  );
  const createToolbarFilterSet = useCreateToolbarFilterSet(onSave);
  const updateToolbarFilterSet = useUpdateToolbarFilterSet(onSave);
  const removeToolbarFilterSet = useRemoveToolbarFilterSet((deleted) => {
    if (deleted.length > 0) onDelete(deleted[0]);
  });
  const validFilters =
    !isStartDateIncomplete && hasValidRequiredFilters(toolbarFilters, filterState);

  const isSuperuser = !!activeAwxUser?.is_superuser;
  const canSaveCurrent = canEditSavedReport(collectionStatus, isSuperuser, filterState);
  const canManageSelected = canEditSavedReport(
    collectionStatus,
    isSuperuser,
    selectedFilterSet?.filters
  );
  const saveDenied =
    collectionStatus.scope === 'organization'
      ? t('You need edit access to every organization covered by these filters.')
      : t('Only administrators can save reports');
  const deleteDenied =
    collectionStatus.scope === 'organization'
      ? t('You need edit access to every organization covered by this report.')
      : t('Only administrators can delete reports');

  const saveDisabledReason = getSaveDisabledReason(
    canSaveCurrent ? undefined : saveDenied,
    validFilters,
    filterState,
    t
  );

  // Editing a report's name and/or persisting the current filter state to it is
  // valid regardless of the default/non-default filter state, but the current
  // filter state must still be valid to be persisted.
  const editDisabledReason = getEditDisabledReason(
    canSaveCurrent && canManageSelected ? undefined : saveDenied,
    validFilters,
    t
  );
  const deleteDisabledReason = canManageSelected ? undefined : deleteDenied;

  return useMemo<IPageAction<IJobTemplate>[]>(() => {
    const createAction: IDashboardReportAction = {
      type: PageActionType.Button,
      icon: PlusCircleIcon,
      selection: PageActionSelection.None,
      label: t('Create new report'),
      isDisabled: saveDisabledReason,
      onClick: () => (filterState ? createToolbarFilterSet(filterState) : {}),
    };

    if (!selectedFilterSet) {
      return [{ ...createAction, variant: ButtonVariant.primary, isPinned: true }];
    }

    const createReportAction: IDashboardReportAction = {
      ...createAction,
      description: t('Save the current filter set as a new report'),
    };
    const updateReportAction: IDashboardReportAction = {
      type: PageActionType.Button,
      icon: PencilAltIcon,
      selection: PageActionSelection.None,
      label: t('Update report'),
      description: t("Replace this report's saved filters with the current view"),
      isDisabled: editDisabledReason,
      onClick: () => (filterState ? updateToolbarFilterSet(selectedFilterSet, filterState) : {}),
    };

    return [
      {
        type: PageActionType.Dropdown,
        icon: PlusCircleIcon,
        variant: ButtonVariant.primary,
        isPinned: true,
        selection: PageActionSelection.None,
        label: t('Report actions'),
        actions: [
          createReportAction,
          updateReportAction,
          { type: PageActionType.Seperator },
          {
            type: PageActionType.Button,
            selection: PageActionSelection.None,
            label: t('Delete report'),
            onClick: () => removeToolbarFilterSet(selectedFilterSet),
            icon: TrashIcon,
            isDisabled: deleteDisabledReason,
            isDanger: true,
          },
        ],
      },
    ];
  }, [
    selectedFilterSet,
    t,
    saveDisabledReason,
    editDisabledReason,
    deleteDisabledReason,
    filterState,
    createToolbarFilterSet,
    updateToolbarFilterSet,
    removeToolbarFilterSet,
  ]);
}
