import { render, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { SWRConfig, useSWRConfig } from 'swr';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { awxAPI } from '../../common/api/awx-utils';
import { SubscriptionUsageChart } from './SubscriptionUsageChart';

vi.mock('@ansible/ansible-ui-framework/PageDashboard/usePageChartColors', () => ({
  usePageChartColors: () => ({ blueColor: '#0000ff', redColor: '#ff0000' }),
}));

vi.mock('@ansible/ansible-ui-framework/PageDashboard/PageDashboardChart', () => ({
  PageDashboardChart: ({ groups }: { groups: { label: string }[] }) => (
    <div data-testid="usage-chart">{groups.map((group) => group.label).join(',')}</div>
  ),
}));

const server = setupServer(
  http.get(awxAPI`/host_metric_summary_monthly/*`, () =>
    HttpResponse.json({
      results: [
        {
          id: 1,
          date: '2024-03-01',
          license_capacity: 100,
          license_consumed: 80,
          hosts_added: 1,
          hosts_deleted: 0,
          indirectly_managed_hosts: 0,
        },
      ],
    })
  )
);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function renderChart(period: string) {
  return render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <SubscriptionUsageChart period={{ dateRange: [period] }} />
      <RefreshSubscriptionChartButton />
    </SWRConfig>
  );
}

function RefreshSubscriptionChartButton() {
  const { mutate } = useSWRConfig();
  return (
    <button
      onClick={() =>
        void mutate(
          (key) => typeof key === 'string' && key.includes('/host_metric_summary_monthly/')
        )
      }
    >
      Refresh subscription chart
    </button>
  );
}

describe('SubscriptionUsageChart', () => {
  it('renders chart groups after data loads', async () => {
    renderChart('year');
    await waitFor(() => expect(screen.getByTestId('usage-chart')).toBeInTheDocument());
    expect(screen.getByTestId('usage-chart')).toHaveTextContent('Subscriptions consumed');
  });

  it('shows an error state when subscription data fails to load', async () => {
    server.use(
      http.get(awxAPI`/host_metric_summary_monthly/*`, () => HttpResponse.json({}, { status: 500 }))
    );
    renderChart('year');

    expect(await screen.findByText('Subscription usage request failed: 500')).toBeInTheDocument();
    expect(screen.queryByTestId('usage-chart')).not.toBeInTheDocument();
  });

  it('keeps the chart when a refresh fails after data loaded', async () => {
    renderChart('year');
    await waitFor(() => expect(screen.getByTestId('usage-chart')).toBeInTheDocument());

    server.use(
      http.get(awxAPI`/host_metric_summary_monthly/*`, () => HttpResponse.json({}, { status: 500 }))
    );
    screen.getByRole('button', { name: 'Refresh subscription chart' }).click();

    expect(await screen.findByText('Subscription usage request failed: 500')).toBeInTheDocument();
    expect(screen.getByTestId('usage-chart')).toBeInTheDocument();
  });

  it('supports alternate date range filters', async () => {
    renderChart('two_years');
    await waitFor(() => expect(screen.getByTestId('usage-chart')).toBeInTheDocument());
  });

  it('renders chart labels with no plotted values when API returns no rows', async () => {
    server.use(
      http.get(awxAPI`/host_metric_summary_monthly/*`, () => HttpResponse.json({ results: [] }))
    );
    renderChart('year');
    await waitFor(() => expect(screen.getByTestId('usage-chart')).toBeInTheDocument());
    expect(screen.getByTestId('usage-chart')).toHaveTextContent('Subscriptions consumed');
    expect(screen.getByTestId('usage-chart')).toHaveTextContent('Subscription capacity');
  });

  it('requests subscription usage data for a three-year period', async () => {
    renderChart('three_years');
    await waitFor(() => expect(screen.getByTestId('usage-chart')).toBeInTheDocument());
    expect(screen.getByTestId('usage-chart')).toHaveTextContent('Subscriptions consumed');
  });
});
