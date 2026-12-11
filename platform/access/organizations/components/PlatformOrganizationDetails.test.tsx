import '@testing-library/jest-dom/vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { awxAPI } from '@ansible/awx-ui/common/api/awx-utils';
import { gatewayAPI } from '../../../utils/gateway-api-utils';
import mockOrganization from './fixtures/organization.fixture.json';
import { PlatformOrganizationDetails } from './PlatformOrganizationDetails';

const organizationWithAwxResource = {
  ...mockOrganization,
  summary_fields: {
    ...mockOrganization.summary_fields,
    resource: {
      ansible_id: 'ansible-org-details',
      resource_type: 'shared.organization',
    },
  },
};

const controllerOrganization = {
  id: 100,
  name: 'Test Organization',
  custom_virtualenv: 'venv/custom',
  max_hosts: 50,
  opa_query_path: 'policy/rule',
  summary_fields: {
    default_environment: { id: 3, name: 'Default EE', image: 'ee:latest' },
  },
};

const mockHasAwxService = vi.hoisted(() => ({ enabled: false }));

vi.mock('../../../main/GatewayServices', () => ({
  useHasAwxService: () => mockHasAwxService.enabled,
}));

const mockUseAwxConfig = vi.hoisted(() =>
  vi.fn((): { license_info: { license_type: string } } => ({
    license_info: { license_type: 'open' },
  }))
);

vi.mock('@ansible/awx-ui/common/useAwxConfig', () => ({
  useAwxConfig: mockUseAwxConfig,
}));

describe('PlatformOrganizationDetails', () => {
  const server = setupServer(
    http.get(gatewayAPI`/organizations/1/`, () => HttpResponse.json(mockOrganization))
  );

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterEach(() => {
    server.resetHandlers();
    mockHasAwxService.enabled = false;
  });
  afterAll(() => server.close());

  it('shows a loading state while organization details are loading', () => {
    server.use(http.get(gatewayAPI`/organizations/1/`, () => new Promise(() => {})));

    render(
      <MemoryRouter initialEntries={['/access/organizations/1/details']}>
        <Routes>
          <Route
            path="/access/organizations/:id/details"
            element={<PlatformOrganizationDetails />}
          />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('renders organization detail fields from gateway data', async () => {
    render(
      <MemoryRouter initialEntries={['/access/organizations/1/details']}>
        <Routes>
          <Route
            path="/access/organizations/:id/details"
            element={<PlatformOrganizationDetails />}
          />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Test Organization')).toBeInTheDocument();
      expect(screen.getByText('Test organization description')).toBeInTheDocument();
    });
  });

  it('renders controller organization fields when AWX is enabled', async () => {
    mockHasAwxService.enabled = true;
    mockUseAwxConfig.mockReturnValue({
      license_info: { license_type: 'enterprise' },
    });
    server.use(
      http.get(gatewayAPI`/organizations/1/`, () => HttpResponse.json(organizationWithAwxResource)),
      http.get(awxAPI`/organizations/`, ({ request }) => {
        const url = new URL(request.url);
        if (url.searchParams.get('resource__ansible_id') === 'ansible-org-details') {
          return HttpResponse.json({ count: 1, results: [controllerOrganization] });
        }
        return HttpResponse.json({ count: 0, results: [] });
      }),
      http.get(awxAPI`/organizations/100/galaxy_credentials/`, () =>
        HttpResponse.json({ results: [{ id: 10, name: 'Galaxy Cred', kind: 'galaxy' }] })
      ),
      http.get(awxAPI`/organizations/100/instance_groups/`, () =>
        HttpResponse.json({ results: [{ id: 1, name: 'Default IG' }] })
      )
    );

    render(
      <MemoryRouter initialEntries={['/access/organizations/1/details']}>
        <Routes>
          <Route
            path="/access/organizations/:id/details"
            element={<PlatformOrganizationDetails />}
          />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Instance groups')).toBeInTheDocument();
      expect(screen.getByText('Default IG')).toBeInTheDocument();
      expect(screen.getByText('Galaxy credentials')).toBeInTheDocument();
      expect(screen.getByText('Galaxy Cred')).toBeInTheDocument();
      expect(screen.getByText('Max hosts')).toBeInTheDocument();
      expect(screen.getByText('50')).toBeInTheDocument();
      expect(screen.getByText('Policy enforcement')).toBeInTheDocument();
      expect(screen.getByText('policy/rule')).toBeInTheDocument();
    });
  });
});
