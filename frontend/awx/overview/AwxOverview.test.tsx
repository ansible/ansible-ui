import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { MemoryRouter } from 'react-router-dom';
import { SWRConfig, useSWRConfig } from 'swr';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { awxAPI } from '../common/api/awx-utils';
import { AwxOverview } from './AwxOverview';

vi.mock('./hooks/useManagedAwxDashboard', () => ({
  useManagedAwxDashboard: () => ({
    openManageDashboard: vi.fn(),
    managedResources: [{ id: 'counts', name: 'Counts' }],
  }),
}));

vi.mock('./cards/AwxCountsCard', () => ({
  AwxCountsCard: ({ data }: { data: { inventories: { total: number } } }) => (
    <div>Inventory total {data.inventories.total}</div>
  ),
}));

const mockDashboardData = {
  inventories: {
    url: '',
    total: 4,
    total_with_inventory_source: 0,
    job_failed: 0,
    inventory_failed: 0,
  },
  inventory_sources: { ec2: { url: '', failures_url: '', label: '', total: 0, failed: 0 } },
  groups: { url: '', total: 0, inventory_failed: 0 },
  hosts: { url: '', failures_url: '', total: 0, failed: 0 },
  projects: { url: '', failures_url: '', total: 0, failed: 0 },
  scm_types: {
    git: { url: '', label: '', failures_url: '', total: 0, failed: 0 },
    svn: { url: '', label: '', failures_url: '', total: 0, failed: 0 },
    archive: { url: '', label: '', failures_url: '', total: 0, failed: 0 },
  },
  users: { url: '', total: 0 },
  organizations: { url: '', total: 0 },
  teams: { url: '', total: 0 },
  credentials: { url: '', total: 0 },
  job_templates: { url: '', total: 0 },
};

const server = setupServer(
  http.get(
    ({ request }) => request.url.includes('/dashboard/'),
    () => HttpResponse.json(mockDashboardData)
  )
);

beforeAll(() => server.listen({ onUnhandledRequest: 'warn' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function RefreshDashboardButton() {
  const { mutate } = useSWRConfig();
  return <button onClick={() => void mutate(awxAPI`/dashboard/`)}>Refresh dashboard</button>;
}

describe('AwxOverview', () => {
  it('should render Welcome to dashboard content', async () => {
    render(
      <MemoryRouter>
        <AwxOverview />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Welcome to/)).toBeInTheDocument();
    });
  });

  it('should render an error state when the dashboard request fails', async () => {
    const handler = vi.fn(() => new HttpResponse(null, { status: 500 }));
    server.use(http.get(({ request }) => request.url.includes('/dashboard/'), handler));

    render(
      <MemoryRouter>
        <AwxOverview />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Overview request failed: 500')).toBeInTheDocument();
    });
  });

  it('shows a refresh error while keeping the last successful dashboard data', async () => {
    const user = userEvent.setup();
    const handler = vi.fn(() => HttpResponse.json(mockDashboardData));
    server.use(http.get(({ request }) => request.url.includes('/dashboard/'), handler));

    const view = render(
      <MemoryRouter>
        <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
          <AwxOverview />
          <RefreshDashboardButton />
        </SWRConfig>
      </MemoryRouter>
    );

    expect(await screen.findByText('Inventory total 4')).toBeInTheDocument();
    server.use(
      http.get(
        ({ request }) => request.url.includes('/dashboard/'),
        () => HttpResponse.json({}, { status: 500 })
      )
    );

    await user.click(screen.getByRole('button', { name: 'Refresh dashboard' }));

    expect(await screen.findByText('Overview request failed: 500')).toBeInTheDocument();
    expect(screen.getByText('Inventory total 4')).toBeInTheDocument();
    view.unmount();
  });
});
