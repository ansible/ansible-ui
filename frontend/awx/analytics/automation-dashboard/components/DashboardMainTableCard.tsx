import {
  ITableColumn,
  PageDashboardCard,
  PageDashboardContext,
  PageTable,
} from '@ansible/ansible-ui-framework';
import { useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { TFunction } from 'i18next';
import { IAutomationDashboardView, IJobTemplate } from '../types';
import { DashboardTableInputField } from './DashboardTableInputField';
import { DashboardTableToolbarRow } from './DashboardTableToolbarRow';
import { currencyFormatter } from '../../utilities/currencyFormatter';
import { useAwxActiveUser } from '../../../common/useAwxActiveUser';
import { AwxUser } from '../../../interfaces/User';
import { CardBody } from '@patternfly/react-core';
import styled from 'styled-components';
import { ExportIcon } from '@patternfly/react-icons';
import { DashboardMainTableActions } from './DashboardMainTableActions';
import { hasValidRequiredFilters } from '../utils/queryString';
import { DashboardDetailsCard } from './DashboardDetailsCard';
import {
  IJobTemplateModify,
  TEMPLATE_TIME_MAX_MINUTES,
  TEMPLATE_TIME_MIN_MINUTES,
  useTemplateTimesSave,
} from '../views/useTemplateTimesSave';
import { useSetTemplateValuesDialog } from '../common/useSetTemplateValuesDialog';
import { useCanReadCostSettings } from '../views/useGetReportSubscriptionCosts';

/** Fixed width (px) for time-input columns to keep editable fields consistently sized. */
const TIME_COLUMN_WIDTH = 212;

/**
 * The main table card spans at most 32 dashboard grid columns: the full row on most screens,
 * and 32 of the columns on very wide ones (the page grid can have more than 32 columns).
 * The value cards grid inside the card uses the same column count.
 */
const MAIN_TABLE_MAX_SPAN = 32;

const TdWrapper = styled.div`
  padding-block-start: var(--pf-t--global--spacer--control--vertical--default);
  padding-block-end: var(--pf-t--global--spacer--control--vertical--default);
`;

/** Explains why the export is unavailable, or undefined when it can be used. */
function getExportUnavailableReason(
  t: TFunction,
  state: {
    loading: boolean;
    hasItems: boolean;
    missingRequiredCostSettings: boolean;
    filtersValid: boolean;
  }
) {
  if (state.loading) return t('Report data is loading.');
  if (!state.filtersValid) return t('Select values for all required filters to export.');
  if (!state.hasItems) return t('No data available to export.');
  if (state.missingRequiredCostSettings) return t('Cost settings are not available.');
  return undefined;
}

/** Keeps the bulk update off while the table may show stale data or invalid filters. */
function getSetTemplateValuesDisabledReason(
  t: TFunction,
  state: { loading: boolean; filtersValid: boolean }
) {
  if (state.loading) return t('Report data is loading.');
  if (!state.filtersValid) return t('Select values for all required filters.');
  return undefined;
}

/** Only admins may set template values, and only when the table has results. */
function canSetTemplateValues(user: AwxUser | null | undefined, hasItems: boolean) {
  return !!user?.is_superuser && hasItems;
}

export function DashboardMainTableCard(props: IAutomationDashboardView) {
  const {
    mainTableView,
    details,
    costState,
    setCostState,
    refresh,
    exportCsv,
    loading,
    detailsError,
    isFilterStateDefault,
    toolbarFilters,
    topCardsWidth,
  } = props;
  const { t } = useTranslation();
  const { activeAwxUser } = useAwxActiveUser();
  const canReadCostSettings = useCanReadCostSettings();
  // Without the cost settings it is unknown whether creation time is included in the costs, so
  // such users see its column (read-only) and not the cost controls, which would show no values.
  // Only a known user: a failed /me/ poll (null) must not unmount the controls mid-edit.
  const hideCostControls = !!activeAwxUser && !canReadCostSettings;

  // The card spans `columns` page columns and its inner grid has the same count, taken from the
  // column count the page already measured before the first paint. Measuring the card separately
  // rendered one column count first and corrected it a frame later (AAP-85026). Spanning more
  // columns than the page has would add empty tracks whose gaps make the card overflow.
  const { columns: pageColumns } = useContext(PageDashboardContext);
  const columns = Math.min(pageColumns, MAIN_TABLE_MAX_SPAN);
  const filtersValid = hasValidRequiredFilters(toolbarFilters, mainTableView.filterState);
  const hasItems = (mainTableView.itemCount ?? 0) > 0;
  const templateTimes = useTemplateTimesSave(mainTableView, refresh);
  const { errors, onTableInputChange, registerPendingEdit, editVersion } = templateTimes;
  const openSetTemplateValuesDialog = useSetTemplateValuesDialog(refresh, templateTimes);

  const tableInputField = (columnKey: keyof IJobTemplateModify, item: IJobTemplate) => (
    <div style={{ width: `${TIME_COLUMN_WIDTH}px` }}>
      <DashboardTableInputField
        // Remounts after a bulk update, dropping any unsaved or invalid local edit
        key={`${columnKey}_${item.id}_${editVersion}`}
        id={`${columnKey}_${item.id}`}
        min={TEMPLATE_TIME_MIN_MINUTES}
        max={TEMPLATE_TIME_MAX_MINUTES}
        type={'integer'}
        value={item[columnKey]}
        onChange={(value: number) => onTableInputChange(item, columnKey, value)}
        registerPendingEdit={registerPendingEdit}
        error={errors?.[item.id]?.[columnKey]}
      />
    </div>
  );

  const timeTakenCreateAutomationColumn: ITableColumn<IJobTemplate> = {
    id: 'time_taken_create_automation',
    maxWidth: TIME_COLUMN_WIDTH,
    minWidth: TIME_COLUMN_WIDTH,
    header: t('Time taken to create automation (min)'),
    helpText: t(
      'Time taken to create the automation for the job template. This is used to calculate the total time spent on automation, which includes both the time taken to create the automation and the time taken to execute it.'
    ),
    cell: (item) =>
      activeAwxUser?.is_superuser
        ? tableInputField('time_taken_create_automation_minutes', item)
        : tableCell('time_taken_create_automation_minutes', item, TIME_COLUMN_WIDTH),
  };
  const currencyColumnKeys: Set<keyof IJobTemplate> = new Set([
    'automated_costs',
    'manual_costs',
    'savings',
  ]);
  const tableCell = (
    columnKey: keyof IJobTemplate,
    item: IJobTemplate,
    maxWidth?: number | undefined
  ) => (
    <TdWrapper
      style={{
        maxWidth: maxWidth ?? 'unset',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
      }}
    >
      {currencyColumnKeys.has(columnKey)
        ? currencyFormatter(item[columnKey] as number)
        : item[columnKey]}
    </TdWrapper>
  );

  const tableColumns: ITableColumn<IJobTemplate>[] = [
    {
      id: 'template_name',
      header: t('Template Name'),
      cell: (item) => tableCell('template_name', item, 250),
      defaultSort: true,
      defaultSortDirection: 'asc',
      sort: 'template_name',
      maxWidth: 250,
    },
    {
      id: 'num_job_executions',
      header: t('Number of job executions'),
      cell: (item) => tableCell('runs', item),
      sort: 'runs',
      maxWidth: 190,
      minWidth: 190,
    },
    {
      id: 'time_taken_manually_execute',
      header: t('Time taken to manually execute (min)'),
      maxWidth: TIME_COLUMN_WIDTH,
      minWidth: TIME_COLUMN_WIDTH,
      cell: (item) =>
        activeAwxUser?.is_superuser
          ? tableInputField('time_taken_manually_execute_minutes', item)
          : tableCell('time_taken_manually_execute_minutes', item, TIME_COLUMN_WIDTH),
    },
    ...(hideCostControls || costState?.include_template_creation_time_in_costs
      ? [timeTakenCreateAutomationColumn]
      : []),
    {
      id: 'elapsed',
      header: t('Running time'),
      cell: (item) => tableCell('elapsed_str', item),
      sort: 'elapsed',
    },
    {
      id: 'time_savings',
      header: t('Time savings'),
      cell: (item) => tableCell('time_savings_str', item),
      sort: 'time_savings',
    },
    {
      id: 'automated_costs',
      header: t('Automated cost'),
      cell: (item) => tableCell('automated_costs', item),
      sort: 'automated_costs',
    },
    {
      id: 'manual_costs',
      header: t('Manual cost'),
      cell: (item) => tableCell('manual_costs', item),
      sort: 'manual_costs',
    },
    {
      id: 'savings',
      header: t('Savings'),
      cell: (item) => tableCell('savings', item),
      sort: 'savings',
    },
  ];

  const tableActions = (
    <DashboardMainTableActions
      title={t('Export as CSV')}
      icon={ExportIcon}
      exportDisabledReason={getExportUnavailableReason(t, {
        loading,
        hasItems,
        missingRequiredCostSettings: canReadCostSettings && !costState,
        filtersValid,
      })}
      onExport={exportCsv}
      canSetTemplateValues={canSetTemplateValues(activeAwxUser, hasItems)}
      setTemplateValuesDisabledReason={getSetTemplateValuesDisabledReason(t, {
        loading,
        filtersValid,
      })}
      onSetTemplateValues={openSetTemplateValuesDialog}
    ></DashboardMainTableActions>
  );

  return (
    <PageDashboardCard
      id={'ad-main-table-card'}
      title={t('Cost calculation')}
      width="xxl"
      canCollapse={false}
      disableBodyPadding
      style={{ gridColumn: `span ${columns}` }}
      headerControls={tableActions}
    >
      <CardBody>
        {!hideCostControls && (
          <DashboardTableToolbarRow
            costState={costState}
            setCostState={setCostState}
            refresh={refresh}
          ></DashboardTableToolbarRow>
        )}
        <div style={{ display: 'grid', gap: 16, gridTemplateColumns: `repeat(${columns}, 1fr)` }}>
          <DashboardDetailsCard
            id="cost-manual-automation-card"
            title={t('Cost of manual automation')}
            help={t('Total cost if all jobs were run manually')}
            value={details?.cost_of_manual_automation ?? '-'}
            formatAsCurrency={true}
            error={detailsError}
            errorStateTitle={t('Error loading manual automation cost')}
            width={topCardsWidth}
          ></DashboardDetailsCard>
          <DashboardDetailsCard
            id="cost-automated-execution-card"
            title={t('Cost of automated execution')}
            help={t('Total cost of running jobs on AAP')}
            value={details?.cost_of_automated_execution ?? '-'}
            formatAsCurrency={true}
            error={detailsError}
            errorStateTitle={t('Error loading automated execution cost')}
            width={topCardsWidth}
          ></DashboardDetailsCard>
          <DashboardDetailsCard
            id="total-savings-card"
            title={t('Total savings/cost avoided')}
            help={t('Difference between manual and automated cost')}
            value={details?.total_saving ?? '-'}
            formatAsCurrency={true}
            error={detailsError}
            errorStateTitle={t('Error loading total savings')}
            width={topCardsWidth}
          ></DashboardDetailsCard>
          <DashboardDetailsCard
            id="total-hours-saved-card"
            title={t('Total hours saved/avoided')}
            help={t('Time saved by automation vs manual execution')}
            value={details?.total_time_saving ?? '-'}
            valueSuffix={details?.total_time_saving ? 'h' : undefined}
            error={detailsError}
            errorStateTitle={t('Error loading total hours saved')}
            width={topCardsWidth}
          ></DashboardDetailsCard>
        </div>
      </CardBody>
      <CardBody>
        <PageTable<IJobTemplate>
          keyFn={(item) => item.id}
          disableBodyPadding
          tableColumns={tableColumns}
          errorStateTitle={t('Error loading data.')}
          compact
          emptyStateTitle={t('No automation data yet')}
          emptyStateDescription={t('Dashboard data will appear after your first automation runs.')}
          disableLastRowBorder
          {...mainTableView}
          filterState={isFilterStateDefault ? undefined : mainTableView.filterState}
        />
      </CardBody>
    </PageDashboardCard>
  );
}
