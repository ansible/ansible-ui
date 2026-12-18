import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { PageDashboardContext } from '@ansible/ansible-ui-framework';
import { DashboardMainTableCard } from './DashboardMainTableCard';
import {
  buildMainTableView,
  buildProps,
  mockDetails,
  mockRefresh,
  renderCard,
  Wrapper,
} from './DashboardMainTableCard.testUtils';

// ─── Hoisted mocks ────────────────────────────────────────────────────────────

const { mockUseAwxActiveUser } = vi.hoisted(() => ({
  mockUseAwxActiveUser: vi.fn(),
}));

vi.mock('../../../common/useAwxActiveUser', () => ({
  useAwxActiveUser: mockUseAwxActiveUser,
}));

const { mockUsePlatformActiveUser } = vi.hoisted(() => ({
  mockUsePlatformActiveUser: vi.fn(),
}));

vi.mock('@ansible/platform-ui/main/PlatformActiveUserProvider', () => ({
  usePlatformActiveUser: mockUsePlatformActiveUser,
}));

// ─── MSW server ───────────────────────────────────────────────────────────────

const server = setupServer(
  http.put(/template_metadata\/1\//, () =>
    HttpResponse.json({
      time_taken_manually_execute_minutes: 42,
      time_taken_create_automation_minutes: 60,
    })
  ),
  http.put(/subscription_costs/, async ({ request }) => HttpResponse.json(await request.json()))
);

beforeAll(() => server.listen({ onUnhandledRequest: 'warn' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

// ─── Helpers ──────────────────────────────────────────────────────────────────

// Triggers a debounce-based save: types a value and waits for the debounce (600 ms) to fire.
// Note: tab/blur does NOT trigger the save — the PUT is sent by the debounce after typing stops.
async function triggerInputSave(value = '50') {
  const user = userEvent.setup();
  renderCard();
  const input = screen.getByTestId('time_taken_manually_execute_minutes_1');
  await user.clear(input);
  await user.type(input, value);
  return { user, input };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('DashboardMainTableCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRefresh.mockResolvedValue(undefined);
    mockUseAwxActiveUser.mockReturnValue({ activeAwxUser: { is_superuser: true } });
    mockUsePlatformActiveUser.mockReturnValue({});
  });

  // --- Value cards grid (AAP-85026) ---

  describe('value cards grid', () => {
    function renderWithPageColumns(columns: number) {
      const card = (pageColumns: number) => (
        <PageDashboardContext.Provider value={{ columns: pageColumns }}>
          <DashboardMainTableCard {...buildProps()} />
        </PageDashboardContext.Provider>
      );
      const result = render(card(columns), { wrapper: Wrapper });
      const getGridColumns = () =>
        (screen.getByTestId('cost-manual-automation-card').parentElement as HTMLElement).style
          .gridTemplateColumns;
      const getCardSpan = () => screen.getByTestId('ad-main-table-card').style.gridColumn;
      return { ...result, card, getGridColumns, getCardSpan };
    }

    test('should take the column count from the page context, not from a measurement', () => {
      // The test DOM reports no element widths, so the count can only come from the context.
      const { getGridColumns } = renderWithPageColumns(10);
      expect(getGridColumns()).toBe('repeat(10, 1fr)');
    });

    test('should span exactly the page columns, so the card cannot overflow a narrow page', () => {
      // Spanning more columns than the page has adds empty tracks whose gaps widen the card.
      const { getCardSpan } = renderWithPageColumns(4);
      expect(getCardSpan()).toBe('span 4');
    });

    test('should cap the column count at the columns the card spans', () => {
      const { getGridColumns, getCardSpan } = renderWithPageColumns(49);
      expect(getGridColumns()).toBe('repeat(32, 1fr)');
      expect(getCardSpan()).toBe('span 32');
    });

    test('should follow the page column count when it changes', () => {
      const { getGridColumns, getCardSpan, rerender, card } = renderWithPageColumns(10);
      // Above the card's own 24-column limit, so only the explicit span can give 28.
      rerender(card(28));
      expect(getGridColumns()).toBe('repeat(28, 1fr)');
      expect(getCardSpan()).toBe('span 28');
    });
  });

  // --- Value cards ---

  test('should render all four value cards by title', () => {
    renderCard();
    expect(screen.getByText('Cost of manual automation')).toBeInTheDocument();
    expect(screen.getByText('Cost of automated execution')).toBeInTheDocument();
    expect(screen.getByText('Total savings/cost avoided')).toBeInTheDocument();
    expect(screen.getByText('Total hours saved/avoided')).toBeInTheDocument();
  });

  test('should display details values in value cards', () => {
    renderCard();
    expect(
      within(screen.getByTestId('cost-manual-automation-card')).getByText('$1,000.00')
    ).toBeInTheDocument();
    expect(
      within(screen.getByTestId('cost-automated-execution-card')).getByText('$500.00')
    ).toBeInTheDocument();
    expect(
      within(screen.getByTestId('total-savings-card')).getByText('$500.00')
    ).toBeInTheDocument();
    expect(
      within(screen.getByTestId('total-hours-saved-card')).getByText(/50 h/)
    ).toBeInTheDocument();
  });

  test('should render parent title in the card header at xl size', () => {
    renderCard();
    expect(screen.getByText('Cost calculation')).toHaveClass('pf-m-xl');
  });

  test('should render nested KPI titles as description list labels rather than card headers', () => {
    renderCard();
    // Only the parent card renders a PageDashboardCard header title.
    expect(screen.getAllByTestId('card-title')).toHaveLength(1);
    expect(screen.getByText('Cost of manual automation')).not.toHaveClass('pf-m-xl');
  });

  test('should display 0 in value cards when details has zero values', () => {
    renderCard(
      buildProps({
        details: {
          ...mockDetails,
          cost_of_manual_automation: 0,
          total_saving: 0,
        },
      })
    );
    expect(
      within(screen.getByTestId('cost-manual-automation-card')).getByText('$0.00')
    ).toBeInTheDocument();
    expect(within(screen.getByTestId('total-savings-card')).getByText('$0.00')).toBeInTheDocument();
  });

  test('should display - in all value cards when details is undefined', () => {
    renderCard(buildProps({ details: undefined }));
    expect(
      within(screen.getByTestId('cost-manual-automation-card')).getByText('-')
    ).toBeInTheDocument();
    expect(
      within(screen.getByTestId('cost-automated-execution-card')).getByText('-')
    ).toBeInTheDocument();
    expect(within(screen.getByTestId('total-savings-card')).getByText('-')).toBeInTheDocument();
    expect(within(screen.getByTestId('total-hours-saved-card')).getByText('-')).toBeInTheDocument();
  });

  test('should not render "h" suffix when total_time_saving is 0', () => {
    renderCard(
      buildProps({
        details: {
          ...mockDetails,
          total_time_saving: 0,
        },
      })
    );
    expect(
      within(screen.getByTestId('total-hours-saved-card')).getByText('0', { exact: true })
    ).toBeInTheDocument();
    expect(
      within(screen.getByTestId('total-hours-saved-card')).queryByText(/0\s*h/)
    ).not.toBeInTheDocument();
  });

  test('should show table columns when loading is false', () => {
    renderCard();
    expect(screen.getByRole('columnheader', { name: /Template Name/i })).toBeInTheDocument();
    expect(document.querySelector('.pf-v6-c-skeleton')).not.toBeInTheDocument();
  });

  // --- Table columns ---

  test('should render all base column headers', () => {
    renderCard();
    expect(screen.getByRole('columnheader', { name: /Template Name/i })).toBeInTheDocument();
    expect(
      screen.getByRole('columnheader', { name: /Number of job executions/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('columnheader', { name: /Time taken to manually execute/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Running time/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Time savings/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Automated cost/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Manual cost/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /^Savings$/i })).toBeInTheDocument();
  });

  test('should show "time taken to create automation" column when include_template_creation_time_in_costs is true', () => {
    renderCard(
      buildProps({
        costState: {
          id: 1,
          monthly_subscription_cost: 100,
          engineer_avg_hourly_rate: 50,
          include_template_creation_time_in_costs: true,
        },
      })
    );
    expect(
      screen.getByRole('columnheader', { name: /Time taken to create automation/i })
    ).toBeInTheDocument();
  });

  test('should hide "time taken to create automation" column when include_template_creation_time_in_costs is false', () => {
    renderCard();
    expect(
      screen.queryByRole('columnheader', { name: /Time taken to create automation/i })
    ).not.toBeInTheDocument();
  });

  test('should hide "time taken to create automation" column when costState is undefined', () => {
    renderCard(buildProps({ costState: undefined }));
    expect(
      screen.queryByRole('columnheader', { name: /Time taken to create automation/i })
    ).not.toBeInTheDocument();
  });

  test('shows a viewer without access to cost settings the creation time read-only and no cost controls', () => {
    mockUseAwxActiveUser.mockReturnValue({ activeAwxUser: { is_superuser: false } });
    renderCard(buildProps({ costState: undefined }));
    expect(
      screen.getByRole('columnheader', { name: /Time taken to create automation/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: '60' })).toBeInTheDocument();
    expect(screen.queryByTestId('time_taken_create_automation_minutes_1')).not.toBeInTheDocument();
    expect(screen.queryByTestId('switch-time-taken-automation-toggle')).not.toBeInTheDocument();
    expect(screen.queryByText(/Monthly AAP cost/)).not.toBeInTheDocument();
  });

  test('keeps the cost controls while the user is still loading', () => {
    mockUseAwxActiveUser.mockReturnValue({ activeAwxUser: undefined });
    renderCard(buildProps({ costState: undefined }));
    expect(screen.getByTestId('switch-time-taken-automation-toggle')).toBeInTheDocument();
  });

  test.each([
    { name: 'no platform user', activePlatformUser: undefined },
    { name: 'a platform administrator', activePlatformUser: { is_superuser: true } },
  ])('keeps the cost controls disabled when the user failed to load, with $name', (access) => {
    mockUseAwxActiveUser.mockReturnValue({ activeAwxUser: null });
    mockUsePlatformActiveUser.mockReturnValue({ activePlatformUser: access.activePlatformUser });
    renderCard(buildProps({ costState: undefined }));
    expect(screen.getByTestId('switch-time-taken-automation-toggle')).toBeDisabled();
  });

  test.each([
    {
      name: 'a system auditor',
      awxUser: { is_superuser: false, is_system_auditor: true },
      platformUser: undefined,
    },
    {
      name: 'a platform auditor',
      awxUser: { is_superuser: false, is_system_auditor: false },
      platformUser: { is_superuser: false, is_platform_auditor: true },
    },
  ])('shows $name the cost controls read-only, with the creation time setting', (access) => {
    mockUseAwxActiveUser.mockReturnValue({ activeAwxUser: access.awxUser });
    mockUsePlatformActiveUser.mockReturnValue({ activePlatformUser: access.platformUser });
    renderCard();
    expect(screen.getByTestId('switch-time-taken-automation-toggle')).toBeDisabled();
    expect(
      screen.queryByRole('columnheader', { name: /Time taken to create automation/i })
    ).not.toBeInTheDocument();
  });

  // --- Sorting ---

  test('should call setSort when a sortable column header is clicked', async () => {
    const user = userEvent.setup();
    const setSort = vi.fn();
    renderCard(buildProps({ mainTableView: buildMainTableView({ setSort }) }));

    await user.click(screen.getByRole('button', { name: /Number of job executions/i }));

    expect(setSort).toHaveBeenCalledWith('runs');
  }, 15000);

  test('should call setSortDirection to desc when the active sort column is clicked again', async () => {
    const user = userEvent.setup();
    const setSortDirection = vi.fn();
    renderCard(
      buildProps({
        mainTableView: buildMainTableView({ sort: 'template_name', setSortDirection }),
      })
    );

    await user.click(screen.getByRole('button', { name: /Template Name/i }));

    expect(setSortDirection).toHaveBeenCalledWith('desc');
  }, 15000);

  // --- Cell rendering ---

  test('should render cell values from pageItems', () => {
    renderCard();
    expect(screen.getByText('Test Template')).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();
    expect(screen.getByText('00:30:00')).toBeInTheDocument();
  });

  test('should render elapsed_str (not raw elapsed) in the Running time column', () => {
    renderCard();
    expect(screen.getByText('00:30:00')).toBeInTheDocument();
    expect(screen.queryByText('1800')).not.toBeInTheDocument();
  });

  test('should render time_savings_str (not raw time_savings) in the Time savings column', () => {
    renderCard();
    expect(screen.getByText('01:00:00')).toBeInTheDocument();
    expect(screen.queryByText('3600')).not.toBeInTheDocument();
  });

  test('should format automated_costs, manual_costs and savings as currency', () => {
    renderCard();
    // automated_costs (100) and savings (100) both render as $100.00
    expect(screen.getAllByText('$100.00')).toHaveLength(2);
    expect(screen.getByText('$200.00')).toBeInTheDocument();
  });

  test('should render input for time_taken_manually_execute_minutes column', () => {
    renderCard();
    expect(screen.getByTestId('time_taken_manually_execute_minutes_1')).toBeInTheDocument();
  });

  test('should render input for time_taken_create_automation_minutes when column is visible', () => {
    renderCard(
      buildProps({
        costState: {
          id: 1,
          monthly_subscription_cost: 100,
          engineer_avg_hourly_rate: 50,
          include_template_creation_time_in_costs: true,
        },
      })
    );
    expect(screen.getByTestId('time_taken_create_automation_minutes_1')).toBeInTheDocument();
  });

  // --- Superuser vs non-superuser cell rendering ---

  test('should show plain value for time_taken_manually_execute_minutes when not superuser', () => {
    mockUseAwxActiveUser.mockReturnValue({ activeAwxUser: { is_superuser: false } });
    renderCard();
    expect(screen.queryByTestId('time_taken_manually_execute_minutes_1')).not.toBeInTheDocument();
    expect(screen.getByText('30')).toBeInTheDocument();
  });

  test('should show plain value for time_taken_create_automation_minutes when not superuser and column is visible', () => {
    mockUseAwxActiveUser.mockReturnValue({ activeAwxUser: { is_superuser: false } });
    renderCard(
      buildProps({
        costState: {
          id: 1,
          monthly_subscription_cost: 100,
          engineer_avg_hourly_rate: 50,
          include_template_creation_time_in_costs: true,
        },
      })
    );
    expect(screen.queryByTestId('time_taken_create_automation_minutes_1')).not.toBeInTheDocument();
    expect(screen.getByText('60')).toBeInTheDocument();
  });

  // --- Toolbar row ---

  test('should disable export CSV button when loading is true', async () => {
    const user = userEvent.setup();
    renderCard(buildProps({ loading: true }));
    const exportButton = screen.getByTestId('export-as-csv');
    expect(exportButton).toHaveAttribute('aria-disabled', 'true');
    await user.hover(exportButton);
    expect(await screen.findByText('Report data is loading.')).toBeInTheDocument();
  });

  test('should enable export CSV button for superuser with data', () => {
    renderCard();
    expect(screen.getByTestId('export-as-csv')).not.toHaveAttribute('aria-disabled', 'true');
  });

  test('should disable export CSV when itemCount is 0', async () => {
    const user = userEvent.setup();
    renderCard(buildProps({ mainTableView: buildMainTableView({ itemCount: 0, pageItems: [] }) }));
    const exportButton = screen.getByTestId('export-as-csv');
    expect(exportButton).toHaveAttribute('aria-disabled', 'true');
    await user.hover(exportButton);
    expect(await screen.findByText('No data available to export.')).toBeInTheDocument();
  });

  test('should disable export CSV when a required toolbar filter is missing a value', async () => {
    const user = userEvent.setup();
    renderCard(buildProps({ mainTableView: buildMainTableView({ filterState: {} }) }));
    const exportButton = screen.getByTestId('export-as-csv');
    expect(exportButton).toHaveAttribute('aria-disabled', 'true');
    await user.hover(exportButton);
    expect(
      await screen.findByText('Select values for all required filters to export.')
    ).toBeInTheDocument();
  });

  test('should disable export CSV when mainTableView itemCount is undefined', () => {
    renderCard(
      buildProps({
        mainTableView: buildMainTableView({ itemCount: undefined as unknown as number }),
      })
    );
    expect(screen.getByTestId('export-as-csv')).toHaveAttribute('aria-disabled', 'true');
  });

  test('should call exportCsv with reportType when dropdown option is selected', async () => {
    const user = userEvent.setup();
    const exportCsv = vi.fn().mockResolvedValue(undefined);
    renderCard(buildProps({ exportCsv }));

    await user.click(screen.getByTestId('export-as-csv'));
    await user.click(screen.getByRole('menuitem', { name: 'Summary' }));

    await waitFor(() => expect(exportCsv).toHaveBeenCalledWith('summary'));
  });

  test('lets a viewer without access to cost settings export a CSV', async () => {
    mockUseAwxActiveUser.mockReturnValue({ activeAwxUser: { is_superuser: false } });
    const user = userEvent.setup();
    const exportCsv = vi.fn().mockResolvedValue(undefined);
    renderCard(buildProps({ costState: undefined, exportCsv }));
    await user.click(screen.getByTestId('export-as-csv'));
    await user.click(screen.getByRole('menuitem', { name: 'Summary' }));
    expect(exportCsv).toHaveBeenCalledWith('summary');
  });

  test('waits for cost settings before an administrator can export a CSV', async () => {
    const user = userEvent.setup();
    renderCard(buildProps({ costState: undefined }));
    const exportButton = screen.getByTestId('export-as-csv');
    expect(exportButton).toHaveAttribute('aria-disabled', 'true');
    await user.hover(exportButton);
    expect(await screen.findByText('Cost settings are not available.')).toBeInTheDocument();
  });

  // --- Empty state ---

  test('should render empty state when pageItems is empty', () => {
    renderCard(buildProps({ mainTableView: buildMainTableView({ itemCount: 0, pageItems: [] }) }));
    expect(screen.getByText('No automation data yet')).toBeInTheDocument();
  });

  test('should show default empty state when isFilterStateDefault is true, even if a filter is set', () => {
    renderCard(
      buildProps({
        isFilterStateDefault: true,
        mainTableView: buildMainTableView({
          itemCount: 0,
          pageItems: [],
          filterState: { template_name: ['Test'] },
        }),
      })
    );
    expect(screen.getByText('No automation data yet')).toBeInTheDocument();
    expect(screen.queryByText('No results found')).not.toBeInTheDocument();
  });

  test('should show filtered no-results state instead of default empty state when isFilterStateDefault is false', () => {
    const clearAllFilters = vi.fn();
    renderCard(
      buildProps({
        isFilterStateDefault: false,
        mainTableView: buildMainTableView({
          itemCount: 0,
          pageItems: [],
          filterState: { template_name: ['Test'] },
          clearAllFilters,
        }),
      })
    );
    expect(screen.queryByText('No automation data yet')).not.toBeInTheDocument();
    expect(screen.getByText('No results found')).toBeInTheDocument();
  });

  // --- onTableInputChange: success ---

  test('should not show success alert after successful save', async () => {
    await triggerInputSave();
    await waitFor(() => expect(mockRefresh).toHaveBeenCalled());
    expect(
      screen.queryByText(/Template metadata for Test Template updated successfully/i)
    ).not.toBeInTheDocument();
  });

  test('should call refresh after successful put', async () => {
    await triggerInputSave();
    await waitFor(() => expect(mockRefresh).toHaveBeenCalled());
  });

  test('should show warning alert when refresh fails after successful put', async () => {
    mockRefresh.mockRejectedValueOnce(new Error('Network error'));
    await triggerInputSave();
    await waitFor(() =>
      expect(screen.getByText(/Update saved but failed to refresh view/i)).toBeInTheDocument()
    );
  });

  test('should not trigger put when value is unchanged', async () => {
    const user = userEvent.setup();
    let putCalled = false;
    server.use(
      http.put(/template_metadata\/1\//, () => {
        putCalled = true;
        return HttpResponse.json({});
      })
    );
    renderCard();

    const input = screen.getByTestId('time_taken_manually_execute_minutes_1');
    await user.click(input);
    await user.tab(); // blur without typing — no debounce scheduled, value=30 unchanged

    await new Promise((r) => setTimeout(r, 700));
    expect(putCalled).toBe(false);
  });

  // --- onTableInputChange: network error ---

  test('should show danger alert on network error', async () => {
    server.use(http.put(/template_metadata\/1\//, () => HttpResponse.error()));
    await triggerInputSave();
    await waitFor(() =>
      expect(
        screen.getByText(/Failed to update template metadata for Test Template/i)
      ).toBeInTheDocument()
    );
    expect(mockRefresh).not.toHaveBeenCalled();
  });

  // --- onTableInputChange: validation error (RequestError 422) ---

  test('should show danger alert and render field error on 422 response', async () => {
    server.use(
      http.put(/template_metadata\/1\//, () =>
        HttpResponse.json(
          { time_taken_manually_execute_minutes: ['Value too large.'] },
          { status: 422 }
        )
      )
    );
    await triggerInputSave();
    await waitFor(() =>
      expect(
        screen.getByText(/Failed to update template metadata for Test Template/i)
      ).toBeInTheDocument()
    );
    await waitFor(() => expect(screen.getByText('Value too large.')).toBeInTheDocument());
  });

  test('should clear field error on next successful save after 422', async () => {
    server.use(
      http.put(
        /template_metadata\/1\//,
        () =>
          HttpResponse.json(
            { time_taken_manually_execute_minutes: ['Too large'] },
            { status: 422 }
          ),
        { once: true }
      )
    );
    const { user, input } = await triggerInputSave();
    await waitFor(() => expect(screen.getByText('Too large')).toBeInTheDocument());

    await user.clear(input);
    await user.type(input, '50');
    await waitFor(() => expect(screen.queryByText('Too large')).not.toBeInTheDocument());
  });

  // --- onTableInputChange: rapid consecutive edits (AAP-87021) ---

  test('should serialize rapid edits of one row and send both latest time values', async () => {
    const bodies: Record<string, number>[] = [];
    let releaseFirstPut!: () => void;
    const firstPutGate = new Promise<void>((resolve) => {
      releaseFirstPut = resolve;
    });
    server.use(
      http.put(/template_metadata\/1\//, async ({ request }) => {
        const body = (await request.json()) as Record<string, number>;
        bodies.push(body);
        if (bodies.length === 1) {
          await firstPutGate;
        }
        return HttpResponse.json(body);
      })
    );
    const mainTableView = buildMainTableView();
    renderCard(
      buildProps({
        mainTableView,
        costState: {
          id: 1,
          monthly_subscription_cost: 100,
          engineer_avg_hourly_rate: 50,
          include_template_creation_time_in_costs: true,
        },
      })
    );
    const user = userEvent.setup();

    const manualInput = screen.getByTestId('time_taken_manually_execute_minutes_1');
    await user.clear(manualInput);
    await user.type(manualInput, '50');
    await waitFor(() => expect(bodies).toHaveLength(1));

    // Edit the other column of the same row while the first PUT is in flight.
    const createInput = screen.getByTestId('time_taken_create_automation_minutes_1');
    await user.clear(createInput);
    await user.type(createInput, '90');
    await new Promise((r) => setTimeout(r, 700));
    expect(bodies).toHaveLength(1);

    releaseFirstPut();
    await waitFor(() => expect(bodies).toHaveLength(2));
    expect(bodies[1]).toEqual({
      time_taken_manually_execute_minutes: 50,
      time_taken_create_automation_minutes: 90,
    });

    await waitFor(() => expect(mainTableView.updateItem).toHaveBeenCalledTimes(1));
    expect(mainTableView.updateItem).toHaveBeenCalledWith(
      expect.objectContaining({
        time_taken_manually_execute_minutes: 50,
        time_taken_create_automation_minutes: 90,
      })
    );
  });
});
