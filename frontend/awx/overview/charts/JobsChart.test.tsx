import { render, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { MemoryRouter } from 'react-router-dom';
import { SWRConfig, useSWRConfig } from 'swr';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { JobsChart } from './JobsChart';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      key === 'Jobs chart request failed: {{status}}'
        ? `Localized jobs error ${String(options?.status)}`
        : key,
  }),
}));

vi.mock('@ansible/ansible-ui-framework/PageDashboard/usePageChartColors', () => ({
  usePageChartColors: () => ({
    successfulColor: '#000',
    failedColor: '#000',
    errorColor: '#000',
    canceledColor: '#000',
  }),
}));

vi.mock('@ansible/ansible-ui-framework/PageDashboard/PageDashboardChart', () => ({
  PageDashboardChartVariantE: { stackedAreaChart: 'stackedAreaChart' },
  PageDashboardChart: () => <div data-testid="jobs-chart" />,
}));

vi.mock('@ansible/ansible-ui-framework/PageNavigation/useGetPageUrl', () => ({
  useGetPageUrl: () => () => '/jobs',
}));

vi.mock('@ansible/ansible-ui-framework/components/EmptyStateError', () => ({
  EmptyStateError: ({ message }: { message?: string }) => <div>{message}</div>,
}));

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function renderChart() {
  return render(
    <MemoryRouter>
      <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
        <JobsChart />
        <RefreshJobsChartButton />
      </SWRConfig>
    </MemoryRouter>
  );
}

function RefreshJobsChartButton() {
  const { mutate } = useSWRConfig();
  return (
    <button
      onClick={() =>
        void mutate((key) => typeof key === 'string' && key.includes('/dashboard/graphs/jobs/'))
      }
    >
      Refresh jobs chart
    </button>
  );
}

describe('JobsChart', () => {
  it('shows a translated error when the jobs request fails', async () => {
    server.use(
      http.get(
        ({ request }) => request.url.includes('/dashboard/graphs/jobs/'),
        () => HttpResponse.json({}, { status: 500 })
      )
    );

    renderChart();

    expect(await screen.findByText('Localized jobs error 500')).toBeInTheDocument();
  });

  it('keeps the chart when a refresh fails after data loaded', async () => {
    server.use(
      http.get(
        ({ request }) => request.url.includes('/dashboard/graphs/jobs/'),
        () => HttpResponse.json({ jobs: { successful: [], failed: [], canceled: [], error: [] } })
      )
    );
    renderChart();
    expect(await screen.findByTestId('jobs-chart')).toBeInTheDocument();

    server.use(
      http.get(
        ({ request }) => request.url.includes('/dashboard/graphs/jobs/'),
        () => HttpResponse.json({}, { status: 500 })
      )
    );
    screen.getByRole('button', { name: 'Refresh jobs chart' }).click();

    expect(await screen.findByText('Localized jobs error 500')).toBeInTheDocument();
    expect(screen.getByTestId('jobs-chart')).toBeInTheDocument();
  });
});
