import { ComponentClass, Dispatch, SetStateAction } from 'react';
import {
  IFilterState,
  IToolbarFilter,
  PageDashboardCardWidth,
} from '@ansible/ansible-ui-framework';
import { IAutomationDashboardBaseView } from '../common/useAutomationDashboardBaseView';

// ─── Dashboard Data Models (API shapes) ──────────────────────────────────────

export interface IDashboardTableItem {
  id: number;
  name: string;
  execution_count: number;
}

export interface IDashboardChartItem {
  label: string;
  value: number;
}

export interface IDashboardChart {
  kind: 'hour' | 'day' | 'month' | 'year';
  items: IDashboardChartItem[];
}

export interface IJobTemplate {
  id: number;
  template_name: string;
  runs: number;
  num_hosts: number;
  time_taken_manually_execute_minutes: number;
  time_taken_create_automation_minutes: number;
  elapsed: string;
  elapsed_str: string;
  automated_costs: number;
  manual_costs: number;
  savings: number;
  time_savings: number;
  time_savings_str: string;
}

export interface ISubscriptionCosts {
  id: number;
  monthly_subscription_cost: number;
  engineer_avg_hourly_rate: number;
  include_template_creation_time_in_costs: boolean;
}

export interface IDashboardDetails {
  total_number_of_successful_jobs: number | null;
  total_number_of_failed_jobs: number | null;
  total_number_of_unique_hosts: number | null;
  cost_of_automated_execution: number | null;
  cost_of_manual_automation: number | null;
  total_hours_of_automation: number | null;
  total_saving: number | null;
  total_time_saving: number | null;
  total_number_of_host_job_runs: number | null;
  total_number_of_job_runs: number | null;
  top_projects: IDashboardTableItem[];
  top_users: IDashboardTableItem[];
  job_chart: IDashboardChart;
  host_chart: IDashboardChart;
}

export interface IDashboardFilterSet {
  id: number;
  name: string;
  filters: string;
  is_default: boolean;
}

export interface IAutomationDashboardCollectionStatus {
  enabled: boolean | null;
  /** ISO 8601 string as returned by the API (useFetcher applies no date reviver), or null. */
  last_sync?: string | null;
  show_dashboard: boolean | null;
  show_leaderboard: boolean | null;
  scope?: 'global' | 'organization' | 'none';
  organizations?: { id: number; name: string | null; can_edit: boolean }[];
}

// ─── Toolbar ─────────────────────────────────────────────────────────────────

export interface AutomationDashboardToolbarFiltersProps
  extends Readonly<{
    filterableFields: string[];
  }> {}

export interface AsyncKeyOptions {
  /** Display label for the filter (also used as an i18n key). */
  label: string;
  /** API endpoint path used to load select options asynchronously. */
  apiPath: string;
  /** Key used as the option label. Defaults to `'name'`. */
  labelKey?: string;
  /** Key used as the option value. Defaults to `'id'`. */
  valueKey?: string;
}

// ─── Component Prop Types ─────────────────────────────────────────────────────

type DashboardCommonCardProps = {
  id: string;
  title: string;
  help?: string;
  error?: Error;
  errorStateTitle: string;
  width?: PageDashboardCardWidth;
};

type DashboardCardValueProps = {
  value: string | number;
  valueSuffix?: string;
};

export type DashboardValueCardProps = Readonly<
  DashboardCommonCardProps &
    DashboardCardValueProps & {
      linkText?: string;
      to?: string;
    }
>;

export type DashboardDetailsCardProps = Readonly<
  DashboardCommonCardProps &
    DashboardCardValueProps & {
      formatAsCurrency?: boolean;
    }
>;

export type DashboardTableCardProps = DashboardCommonCardProps & {
  firstColumnHeader: string;
  items?: IDashboardTableItem[];
  loading: boolean;
  clearAllFilters: () => void;
  filterState: IFilterState | undefined;
  emptyStateTitle?: string;
  emptyStateDescription?: string;
};

export type DashboardChartCardProps = DashboardCommonCardProps & {
  variant: 'barChart' | 'lineChart';
  summaryValue?: number;
  data: IDashboardChart;
  /** Label shown in the chart legend for the data series. Defaults to a generic "Count" label. */
  legendLabel?: string;
};

/** Lets the owner of a field send or drop a value whose debounced onChange has not fired yet. */
export interface IPendingEditHandle {
  /** Hands a pending value to onChange right away. */
  flush: () => void;
  /** Drops a pending value, so it is not sent later, not even on unmount. */
  discard: () => void;
}

export type DashboardTableInputFieldProps = {
  id: string;
  value: number | undefined;
  onChange: (value: number) => void;
  type?: 'number' | 'integer';
  min?: number;
  max?: number;
  label?: string;
  labelHelp?: string;
  fullWidth?: boolean;
  readOnly?: boolean;
  /** Why a `readOnly` (disabled) field cannot be edited. Shown as helper text below the field. */
  disabledReason?: string;
  error?: string;
  /** Registers the field's pending edit with its owner; returns the unregister function. */
  registerPendingEdit?: (handle: IPendingEditHandle) => () => void;
};

export type DashboardTableToolbarProps = {
  costState: ISubscriptionCosts | undefined;
  setCostState: Dispatch<SetStateAction<ISubscriptionCosts | undefined>> | undefined;
  refresh: () => Promise<void>;
};

// ─── View Type ────────────────────────────────────────────────────────────────

export type IAutomationDashboardView = {
  mainTableView: IAutomationDashboardBaseView<IJobTemplate>;
  details: IDashboardDetails | undefined;
  detailsError: Error | undefined;
  detailsLoading: boolean;
  costState: ISubscriptionCosts | undefined;
  setCostState: Dispatch<SetStateAction<ISubscriptionCosts | undefined>>;
  loading: boolean;
  refresh: () => Promise<void>;
  exportCsv: (reportType: ReportType) => Promise<void>;
  isFilterStateDefault: boolean;
  registerClearCallback: (callback: () => void) => void;
  /** Replaces the filter state as a whole; it cancels running bulk actions of the filters. */
  replaceFilterState: (filterState: IFilterState) => void;
  /** Changes with every `replaceFilterState`. */
  filterResetCount: number;
  /**
   * Set when the API rejected a request as too large (too many filter values); its data is not
   * updated. `previousData` tells whether all, some or none of the dashboard's data (the table,
   * the cards) is still the data of the previous request.
   */
  filtersTooLarge?: { previousData: 'all' | 'some' | 'none' };
  toolbarFilters?: IToolbarFilter[];
  topCardsWidth?: PageDashboardCardWidth;
};

// ─── Export Types ─────────────────────────────────────────────────────────────

export type ReportType = 'summary' | 'roi' | 'trends';

// ─── Main Table Actions Type ─────────────────────────────────────────────────────
export type IAutomationDashboardMainTableActions = {
  title: string;
  icon: ComponentClass;
  /** When set, the export is disabled and this explains why in its tooltip. */
  exportDisabledReason?: string;
  onExport: (reportType: ReportType) => Promise<void>;
  /** Shows the "Set template defaults" action; only admins with table results may use it. */
  canSetTemplateValues?: boolean;
  /** When set, "Set template defaults" is disabled and this explains why in its tooltip. */
  setTemplateValuesDisabledReason?: string;
  onSetTemplateValues?: () => void;
};
