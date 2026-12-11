import { render, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { MemoryRouter } from 'react-router-dom';
import { SWRConfig } from 'swr';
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
      </SWRConfig>
    </MemoryRouter>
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
});
