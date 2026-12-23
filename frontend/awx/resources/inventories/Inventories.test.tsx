import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { MemoryRouter } from 'react-router-dom';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { awxAPI } from '../../common/api/awx-utils';
import { Inventories } from './Inventories';

const mockInventories = {
  count: 2,
  next: null,
  previous: null,
  results: [
    {
      id: 1,
      type: 'inventory',
      name: 'Demo Inventory',
      kind: '',
      description: 'Demo inventory',
      has_inventory_sources: false,
      summary_fields: {
        user_capabilities: { edit: true, delete: true, copy: true },
        organization: { id: 1, name: 'Default' },
      },
    },
    {
      id: 2,
      type: 'inventory',
      name: 'Test Inventory',
      kind: '',
      description: 'Test inventory',
      has_inventory_sources: true,
      summary_fields: {
        user_capabilities: { edit: true, delete: true, copy: false },
        organization: { id: 1, name: 'Default' },
      },
    },
  ],
};

const server = setupServer(
  http.options(awxAPI`/inventories/`, () => {
    return HttpResponse.json({
      actions: {},
    });
  }),
  http.get(awxAPI`/inventories/`, () => {
    return HttpResponse.json(mockInventories);
  })
);

beforeAll(() => server.listen({ onUnhandledRequest: 'warn' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('Inventories', () => {
  it.each([true, false])(
    'offers project inventory creation only on compatible controllers (supported: %s)',
    async (supported) => {
      const user = userEvent.setup();
      const fields = supported ? { project_inventory_path: { type: 'string' } } : {};
      server.use(
        http.options(awxAPI`/inventories/`, () =>
          HttpResponse.json({ actions: { POST: fields, GET: {} } })
        )
      );
      render(
        <MemoryRouter>
          <Inventories />
        </MemoryRouter>
      );
      await screen.findByText('Demo Inventory');
      await user.click(await screen.findByRole('button', { name: /create inventory/i }));
      expect(await screen.findByText('Create smart inventory')).toBeInTheDocument();
      expect(Boolean(screen.queryByText('Create project inventory'))).toBe(supported);
    }
  );

  it('should render inventories list', async () => {
    render(
      <MemoryRouter>
        <Inventories />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Inventories')).toBeInTheDocument();
    });
  });

  it('should show empty state when no inventories exist', async () => {
    server.use(
      http.get(awxAPI`/inventories/`, () => HttpResponse.json({ count: 0, results: [] })),
      http.options(awxAPI`/inventories/`, () =>
        HttpResponse.json({ actions: { POST: {}, GET: {} } })
      )
    );
    render(
      <MemoryRouter>
        <Inventories />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/There are currently no inventories added/i)).toBeInTheDocument();
    });
  });

  it('should display inventories in table', async () => {
    render(
      <MemoryRouter>
        <Inventories />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Demo Inventory')).toBeInTheDocument();
      expect(screen.getByText('Test Inventory')).toBeInTheDocument();
    });
  });

  it('should show inventory names in the table after the list loads', async () => {
    render(
      <MemoryRouter>
        <Inventories />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('grid')).toBeInTheDocument();
      expect(screen.getByText('Demo Inventory')).toBeInTheDocument();
    });
  });
});
