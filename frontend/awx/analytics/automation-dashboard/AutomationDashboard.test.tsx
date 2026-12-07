import { vi, test, afterEach, describe, expect } from 'vitest';
import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SWRConfig } from 'swr';
import {
  IToolbarFilter,
  PageAlertToasterProvider,
  PageDashboardContext,
  ToolbarFilterType,
} from '@ansible/ansible-ui-framework';
import { AutomationDashboard } from './AutomationDashboard';
import { DashboardToolbar } from './components/DashboardToolbar';
import { useAutomationDashboardToolbar } from './components';
import { DEFAULT_NUMBER_LOCALE } from './constants/common';
import { useAutomationDashboardView } from './views/useAutomationDashboardView';
import { useAutomationDashboardToolbarActions } from './common/useAutomationDashboardToolbarActions';
import type { AutomationDashboardAsyncFilter } from './common/useAutomationDashboardAsyncOptions';
import type {
  IAutomationDashboardView,
  IDashboardDetails,
  IJobTemplate,
  DashboardChartCardProps,
  DashboardValueCardProps,
} from './types';

// ─── Mocks ────────────────────────────────────────────────────────────────────

vi.mock('./components', async () => {
  const { ToolbarFilterType } = await import('@ansible/ansible-ui-framework');
  const periodFilter = {
    type: ToolbarFilterType.DateRange,
    key: 'period',
    label: 'Period',
    query: 'period',
    options: [{ label: 'Last 7 days', value: 'last_7_days' }],
    placeholder: 'Filter by period',
    isRequired: true,
  };
  return {
    useAutomationDashboardPeriodFilter: vi.fn(() => periodFilter),
    useAutomationDashboardToolbar: vi.fn(() => []),
    DashboardValueCard: ({
      id,
      title,
      value,
      valueSuffix,
      linkText,
      to,
      width,
    }: DashboardValueCardProps) => (
      <div data-testid={id} data-width={width}>
        <span>{title}</span>
        <span>
          {typeof value === 'number' ? value.toLocaleString(DEFAULT_NUMBER_LOCALE) : value}
          {valueSuffix ? ` ${valueSuffix}` : ''}
        </span>
        {linkText && (to ? <a href={to}>{linkText}</a> : <span>{linkText}</span>)}
      </div>
    ),
    DashboardChartCard: ({ id, title, width }: DashboardChartCardProps) => (
      <div data-testid={id} data-width={width}>
        {title}
      </div>
    ),
    // Show empty-state copy only when the dashboard passes an empty ranking list.
    DashboardTableCard: ({
      id,
      title,
      items,
      emptyStateTitle,
      emptyStateDescription,
    }: {
      id: string;
      title: string;
      items?: unknown[];
      emptyStateTitle?: string;
      emptyStateDescription?: string;
    }) => (
      <div data-testid={id}>
        <span>{title}</span>
        {(!items || items.length === 0) && emptyStateTitle && (
          <span data-testid={`${id}-empty-title`}>{emptyStateTitle}</span>
        )}
        {(!items || items.length === 0) && emptyStateDescription && (
          <span data-testid={`${id}-empty-desc`}>{emptyStateDescription}</span>
        )}
      </div>
    ),
    DashboardMainTableCard: ({ toolbarFilters }: { toolbarFilters?: IToolbarFilter[] }) => (
      <div
        data-testid="dashboard-main-table-card"
        data-toolbar-filter-keys={toolbarFilters?.map((filter) => filter.key).join(',') ?? ''}
      />
    ),
  };
});

// Call-through spy: the toolbar renders as usual, the test only inspects the arguments.
vi.mock('./common/useAutomationDashboardToolbarActions', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('./common/useAutomationDashboardToolbarActions')>();
  return {
    ...actual,
    useAutomationDashboardToolbarActions: vi.fn(actual.useAutomationDashboardToolbarActions),
  };
});

// The real toolbar, recorded to check the props passed to it.
vi.mock('./components/DashboardToolbar', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./components/DashboardToolbar')>();
  return { DashboardToolbar: vi.fn(actual.DashboardToolbar) };
});

vi.mock('./views/useAutomationDashboardView', () => ({
  QUERY_PARAMS: { tz: 'UTC' },
  useAutomationDashboardView: vi.fn(() => mockView),
}));

vi.mock('@ansible/ansible-ui-framework', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@ansible/ansible-ui-framework')>();
  return {
    ...actual,
    PageLayout: ({ children }: { children: React.ReactNode }) => <>{children}</>,
    PageToolbar: () => null,
    PageHeader: ({ title, controls }: { title: string; controls?: React.ReactNode }) => (
      <div>
        <h1>{title}</h1>
        <div>{controls}</div>
      </div>
    ),
    useGetPageUrl: vi.fn(() => (route: string) => `/mock/${route}`),
    usePageDialog: vi.fn(() => [undefined, vi.fn()]),
    usePageAlertToaster: vi.fn(() => ({ addAlert: vi.fn() })),
  };
});

vi.mock('@ansible/ansible-ui-framework/components/LoadingState', () => ({
  LoadingState: () => <div data-testid="loading-state">Loading...</div>,
}));

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const mockJobTemplate: IJobTemplate = {
  id: 1,
  template_name: 'Demo Template',
  runs: 10,
  num_hosts: 3,
  time_taken_manually_execute_minutes: 30,
  time_taken_create_automation_minutes: 60,
  elapsed: '300',
  elapsed_str: '00:05:00',
  automated_costs: 100,
  manual_costs: 200,
  savings: 100,
  time_savings: 1800,
  time_savings_str: '00:30:00',
};

const mockDetails: IDashboardDetails = {
  total_number_of_successful_jobs: 42,
  total_number_of_failed_jobs: 7,
  total_number_of_unique_hosts: 15,
  cost_of_automated_execution: 500,
  cost_of_manual_automation: 1000,
  total_hours_of_automation: 88,
  total_saving: 500,
  total_time_saving: 50,
  total_number_of_host_job_runs: 20,
  total_number_of_job_runs: 30,
  top_projects: [{ id: 1, name: 'Project Alpha', execution_count: 10 }],
  top_users: [{ id: 1, name: 'Alice', execution_count: 5 }],
  job_chart: { kind: 'day', items: [{ label: '2024-01-01', value: 3 }] },
  host_chart: { kind: 'day', items: [{ label: '2024-01-01', value: 2 }] },
};

const mockMainTableView: IAutomationDashboardView['mainTableView'] = {
  page: 1,
  setPage: vi.fn(),
  perPage: 10,
  setPerPage: vi.fn(),
  sort: 'template_name',
  setSort: vi.fn(),
  sortDirection: 'asc',
  setSortDirection: vi.fn(),
  filterState: {},
  setFilterState: vi.fn(),
  clearAllFilters: vi.fn(),
  selectedItems: [],
  selectItem: vi.fn(),
  selectItems: vi.fn(),
  unselectItem: vi.fn(),
  unselectItems: vi.fn(),
  isSelected: vi.fn(() => false),
  selectAll: vi.fn(),
  unselectAll: vi.fn(),
  allSelected: false,
  keyFn: (item: IJobTemplate) => item.id,
  itemCount: 1,
  pageItems: [mockJobTemplate],
  refresh: vi.fn(),
  selectItemsAndRefresh: vi.fn(),
  unselectItemsAndRefresh: vi.fn(),
  limitFiltersToOneOrOperation: true,
  updateItem: vi.fn(),
  upsertItem: vi.fn(),
  listUrl: '',
} as unknown as IAutomationDashboardView['mainTableView'];

const mockView: IAutomationDashboardView = {
  mainTableView: mockMainTableView,
  details: mockDetails,
  detailsError: undefined,
  detailsLoading: false,
  costState: {
    id: 1,
    monthly_subscription_cost: 100,
    engineer_avg_hourly_rate: 50,
    include_template_creation_time_in_costs: true,
  },
  setCostState: vi.fn(),
  loading: false,
  refresh: vi.fn(),
  exportCsv: vi.fn(),
  isFilterStateDefault: true,
  registerClearCallback: vi.fn(),
  replaceFilterState: vi.fn(),
  filterResetCount: 0,
};

// ─── Test wrapper ─────────────────────────────────────────────────────────────

function testWrapper(gridColumns?: number) {
  const dashboard =
    gridColumns === undefined ? (
      <AutomationDashboard />
    ) : (
      <PageDashboardContext.Provider value={{ columns: gridColumns }}>
        <AutomationDashboard />
      </PageDashboardContext.Provider>
    );
  return (
    <MemoryRouter>
      <SWRConfig
        value={{ dedupingInterval: 0, provider: () => new Map(), shouldRetryOnError: false }}
      >
        <PageAlertToasterProvider>{dashboard}</PageAlertToasterProvider>
      </SWRConfig>
    </MemoryRouter>
  );
}

describe('AutomationDashboard', () => {
  afterEach(() => {
    vi.clearAllMocks();
    // Restore the default so a per-test override cannot leak into later tests.
    vi.mocked(useAutomationDashboardToolbar).mockReturnValue([]);
  });

  test('should render without crashing', () => {
    render(testWrapper());
  });

  test('should render all dashboard card labels', () => {
    const { getByText } = render(testWrapper());

    // Value cards
    expect(getByText('Successful jobs')).toBeInTheDocument();
    expect(getByText('Failed jobs')).toBeInTheDocument();
    expect(getByText('Hosts automated')).toBeInTheDocument();
    expect(getByText('Hours of automation')).toBeInTheDocument();

    // Table cards
    expect(getByText('Top 5 projects')).toBeInTheDocument();
    expect(getByText('Top 5 users')).toBeInTheDocument();

    // Chart cards
    expect(getByText('Number of hosts jobs are running on')).toBeInTheDocument();
    expect(getByText('Number of times jobs were run')).toBeInTheDocument();

    // Main table card placeholder (internals covered by DashboardMainTableCard.test.tsx)
    expect(screen.getByTestId('dashboard-main-table-card')).toBeInTheDocument();
  });

  test('should pass the period and toolbar filters through to DashboardMainTableCard and the view', () => {
    const mockToolbarFilters: AutomationDashboardAsyncFilter[] = [
      {
        type: ToolbarFilterType.AsyncMultiSelect,
        key: 'template',
        label: 'Template',
        query: 'template',
        queryOptions: vi.fn(),
        queryLabel: (value: string) => value,
      },
    ];
    vi.mocked(useAutomationDashboardToolbar).mockReturnValue(mockToolbarFilters);

    render(testWrapper());

    expect(screen.getByTestId('dashboard-main-table-card')).toHaveAttribute(
      'data-toolbar-filter-keys',
      'period,template'
    );
    const viewFilters = vi.mocked(useAutomationDashboardView).mock.calls.at(-1)?.[0].toolbarFilters;
    expect(viewFilters?.map((filter) => filter.key)).toEqual(['period', 'template']);
  });

  test('should pass the filter state replacement of the view to the toolbar', () => {
    const replaceFilterState = vi.fn();
    vi.mocked(useAutomationDashboardView).mockReturnValueOnce({
      ...mockView,
      replaceFilterState,
      filterResetCount: 3,
    });

    render(testWrapper());

    expect(vi.mocked(DashboardToolbar).mock.calls.at(-1)?.[0]).toMatchObject({
      replaceFilterState,
      filterResetCount: 3,
    });
  });

  test.each([
    ['all', 'The data shown is from the previous filters.'],
    ['some', 'Some of the data shown is from the previous filters.'],
    ['none', undefined],
  ] as const)(
    'should show an alert below the filters when the filters are too large (previous data: %s)',
    (previousData, previousDataText) => {
      vi.mocked(useAutomationDashboardView).mockReturnValueOnce({
        ...mockView,
        filtersTooLarge: { previousData },
      });

      render(testWrapper());

      const alert = screen.getByTestId('filters-too-large-alert');
      expect(alert).toHaveTextContent('The filters are too large');
      // Announced by screen readers when it appears.
      expect(alert).toHaveAttribute('aria-live', 'polite');
      if (previousDataText) expect(alert).toHaveTextContent(previousDataText);
      else expect(alert).not.toHaveTextContent('previous filters');
    }
  );

  test('should not show the filters too large alert otherwise', () => {
    render(testWrapper());

    expect(screen.queryByTestId('filters-too-large-alert')).not.toBeInTheDocument();
  });

  test('should validate the report actions against the same filters as the view, period included', () => {
    vi.mocked(useAutomationDashboardToolbar).mockReturnValue([
      {
        type: ToolbarFilterType.AsyncMultiSelect,
        key: 'template',
        label: 'Template',
        query: 'template',
        queryOptions: vi.fn(),
        queryLabel: (value: string) => value,
      },
    ]);

    render(testWrapper());

    const viewFilters = vi.mocked(useAutomationDashboardView).mock.calls.at(-1)?.[0].toolbarFilters;
    const actionFilters = vi
      .mocked(useAutomationDashboardToolbarActions)
      .mock.calls.at(-1)?.[0].toolbarFilters;
    expect(actionFilters).toBe(viewFilters);
    expect(actionFilters?.map((filter) => filter.key)).toEqual(['period', 'template']);
  });

  // ─── Value card data ───────────────────────────────────────────────────────

  test('should display metric values from details', () => {
    render(testWrapper());
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
    expect(screen.getByText('15')).toBeInTheDocument();
    expect(screen.getByText('88 h')).toBeInTheDocument();
  });

  test('should not render "h" suffix when total_hours_of_automation is 0', () => {
    vi.mocked(useAutomationDashboardView).mockReturnValueOnce({
      ...mockView,
      details: { ...mockDetails, total_hours_of_automation: 0 },
    });
    render(testWrapper());
    expect(screen.getByText('Hours of automation')).toBeInTheDocument();
    expect(screen.queryByText('88 h')).not.toBeInTheDocument();
    expect(screen.queryByText(/0 h/)).not.toBeInTheDocument();
  });

  test('should display no jobs have been run when details are undefined', () => {
    vi.mocked(useAutomationDashboardView).mockReturnValueOnce({ ...mockView, details: undefined });
    render(testWrapper());
    const zeros = screen.getAllByText('No jobs have been run.');
    expect(zeros.length).toBeGreaterThanOrEqual(3);
  });

  test('should render links for successful and failed job value cards', () => {
    render(testWrapper());
    expect(screen.getByText('See all successful jobs')).toBeInTheDocument();
    expect(screen.getByText('See all failed jobs')).toBeInTheDocument();
  });

  // ─── Table card empty states ────────────────────────────────────────────────

  test('should pass the "no data yet" empty-state copy to table cards when itemCount is 0', () => {
    vi.mocked(useAutomationDashboardView).mockReturnValueOnce({
      ...mockView,
      details: { ...mockDetails, top_projects: [], top_users: [] },
      mainTableView: { ...mockMainTableView, itemCount: 0 },
    });
    render(testWrapper());
    expect(screen.getByTestId('top-projects-card-empty-title')).toHaveTextContent(
      'No project data yet'
    );
    expect(screen.getByTestId('top-projects-card-empty-desc')).toHaveTextContent(
      'Project data will appear after your first automation runs.'
    );
    expect(screen.getByTestId('top-users-card-empty-title')).toHaveTextContent('No user data yet');
    expect(screen.getByTestId('top-users-card-empty-desc')).toHaveTextContent(
      'User data will appear after your first automation runs.'
    );
  });

  test('should pass the "no items to rank" empty-state copy to table cards when itemCount > 0', () => {
    vi.mocked(useAutomationDashboardView).mockReturnValueOnce({
      ...mockView,
      details: { ...mockDetails, top_projects: [], top_users: [] },
      mainTableView: { ...mockMainTableView, itemCount: 5 },
    });
    render(testWrapper());
    expect(screen.getByTestId('top-projects-card-empty-title')).toHaveTextContent(
      'No projects to rank'
    );
    expect(screen.getByTestId('top-projects-card-empty-desc')).toHaveTextContent(
      'Automation data exists, but no runs are currently associated with projects.'
    );
    expect(screen.getByTestId('top-users-card-empty-title')).toHaveTextContent('No users to rank');
    expect(screen.getByTestId('top-users-card-empty-desc')).toHaveTextContent(
      'Automation data exists, but no runs are currently attributed to individual users.'
    );
  });

  test('should pass filterState to table cards when filters are not default', () => {
    vi.mocked(useAutomationDashboardView).mockReturnValueOnce({
      ...mockView,
      isFilterStateDefault: false,
    });
    render(testWrapper());
    expect(screen.getByTestId('top-projects-card')).toBeInTheDocument();
    expect(screen.getByTestId('top-users-card')).toBeInTheDocument();
  });

  test('should preserve dashboard filters in Controller job links', () => {
    vi.mocked(useAutomationDashboardView).mockReturnValueOnce({
      ...mockView,
      mainTableView: {
        ...mockMainTableView,
        filterState: {
          period: ['custom', '2026-11-01', '2026-11-02'],
          label: ['11'],
          organization: ['21'],
          template: ['31'],
          project: ['41'],
        },
      },
    });

    render(testWrapper());

    const successfulJobsUrl = new URL(
      screen.getByRole('link', { name: 'See all successful jobs' }).getAttribute('href') ?? '',
      'https://example.test'
    );
    expect(successfulJobsUrl.searchParams.get('status')).toBe('successful');
    expect(successfulJobsUrl.searchParams.get('labels__id')).toBe('11');
    expect(successfulJobsUrl.searchParams.get('organization')).toBe('21');
    expect(successfulJobsUrl.searchParams.get('type')).toBe('job');
    expect(successfulJobsUrl.searchParams.get('unified_job_template')).toBe('31');
    expect(successfulJobsUrl.searchParams.get('finished__gte')).toBeTruthy();
    expect(successfulJobsUrl.searchParams.get('finished__lte')).toBeTruthy();
    expect(successfulJobsUrl.searchParams.get('unified_job_template__project')).toBeNull();

    const failedJobsUrl = new URL(
      screen.getByRole('link', { name: 'See all failed jobs' }).getAttribute('href') ?? '',
      'https://example.test'
    );
    expect(failedJobsUrl.searchParams.get('status')).toBe('failed');
    expect(failedJobsUrl.searchParams.get('labels__id')).toBe('11');
  });

  // ─── Grid column layout ────────────────────────────────────────────────────
  // The column count itself is measured by useDashboardGridColumns (covered in its own test)
  // and supplied via PageDashboardContext. Here we only check how AutomationDashboard maps it
  // to the value-card and chart-card widths.

  test('should render value cards at md width when the grid is narrow', () => {
    render(testWrapper(8)); // below WIDE_LAYOUT_MIN_COLUMNS (16)

    expect(screen.getByTestId('successful-jobs-card')).toHaveAttribute('data-width', 'md');
  });

  test('should render value cards at xs width when the grid is within the wide-layout range', () => {
    render(testWrapper(20)); // between 16 and 31

    expect(screen.getByTestId('successful-jobs-card')).toHaveAttribute('data-width', 'xs');
  });

  test('should render value cards at md width again when the grid is wider than the range', () => {
    render(testWrapper(40)); // above WIDE_LAYOUT_MAX_COLUMNS (31)

    expect(screen.getByTestId('successful-jobs-card')).toHaveAttribute('data-width', 'md');
  });

  test('should render chart cards at md width up to WIDE_LAYOUT_MAX_COLUMNS', () => {
    render(testWrapper(31));

    expect(screen.getByTestId('host-chart-card')).toHaveAttribute('data-width', 'md');
    expect(screen.getByTestId('job-chart-card')).toHaveAttribute('data-width', 'md');
  });

  test('should render chart cards at xl width when the grid is wider than WIDE_LAYOUT_MAX_COLUMNS', () => {
    render(testWrapper(32));

    expect(screen.getByTestId('host-chart-card')).toHaveAttribute('data-width', 'xl');
    expect(screen.getByTestId('job-chart-card')).toHaveAttribute('data-width', 'xl');
  });
});
