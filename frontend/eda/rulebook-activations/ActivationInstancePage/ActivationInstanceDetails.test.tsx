/* eslint-disable @typescript-eslint/no-unsafe-call*/
/* eslint-disable @typescript-eslint/no-unsafe-member-access*/
/* eslint-disable @typescript-eslint/no-unsafe-return*/
/* eslint-disable @typescript-eslint/no-unsafe-assignment*/
import { getAllByText, render, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { edaAPI } from '../../common/eda-utils';
import { ActivationInstanceDetails } from './ActivationInstanceDetails';
import activationInstanceResp from './mocks/ActivationInstance.json';
import activationInstanceLogs from './mocks/ActivationInstanceLogs.json';

const mockDeleteLogs = vi.hoisted(() => vi.fn());
vi.mock('../hooks/useDeleteLogs', () => ({ useDeleteLogs: () => mockDeleteLogs }));

const mockActiveUser = vi.hoisted(() => ({ activeEdaUser: { is_superuser: true } }));
vi.mock('../../common/useEdaActiveUser', () => ({ useEdaActiveUser: () => mockActiveUser }));

function timeout(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const restHandlers = [
  http.get(edaAPI`/activations/1/`, () => {
    return HttpResponse.json({ id: 1, name: 'activation', status: 'completed' });
  }),
  http.get(edaAPI`/activation-instances/1/`, () => {
    return HttpResponse.json(activationInstanceResp);
  }),
  http.get(edaAPI`/activation-instances/1/logs`, ({ request }) => {
    const url = new URL(request.url);
    const search = url.searchParams.get('log');

    if (search) {
      const results = activationInstanceLogs.results.filter((line) => {
        return line.log === search;
      });
      return HttpResponse.json({
        count: 1,
        next: null,
        previous: null,
        page_size: 10,
        page: 1,
        results: results,
      });
    } else {
      return HttpResponse.json(activationInstanceLogs);
    }
  }),
];

describe('ActivationInstanceDetails', () => {
  const server = setupServer(...restHandlers);
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  afterEach(() => {
    server.resetHandlers();
  });

  test('should render the details page with logger showing correct info and number of lines', async () => {
    const { getByText, container } = render(
      <MemoryRouter initialEntries={['/rulebook-activations/1/history/1/details']}>
        <Routes>
          <Route
            path={`/rulebook-activations/:id/history/:instanceId/details`}
            element={<ActivationInstanceDetails />}
          />
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => {
      const grid = container.querySelector('.output-grid');
      expect(grid).toBeInTheDocument();
      const rows = grid?.querySelectorAll('.output-grid-row');
      expect(rows?.length).toBe(10);
      expect(getByText('Pulling image quay.io/ansible/ansible-rulebook:main')).toBeInTheDocument();
      expect(
        getAllByText(container, new Date(1743599903 * 1000).toLocaleString())[0]
      ).toBeInTheDocument();
    });
  });

  test('should search and find correct number of results', async () => {
    const { container, getByRole } = render(
      <MemoryRouter initialEntries={['/rulebook-activations/1/history/1/details']}>
        <Routes>
          <Route
            path={`/rulebook-activations/:id/history/:instanceId/details`}
            element={<ActivationInstanceDetails />}
          />
        </Routes>
      </MemoryRouter>
    );

    // Wait for initial grid to render
    await waitFor(() => {
      const grid = container.querySelector('.output-grid');
      expect(grid).toBeInTheDocument();
    });

    // Find and type in search input
    const searchInput = getByRole('textbox');
    await userEvent.type(searchInput, 'Pulling image quay.io/ansible/ansible-rulebook:main');

    // Wait for debounce and filtered results
    await timeout(500);

    await waitFor(() => {
      const grid = container.querySelector('.output-grid');
      const rows = grid?.querySelectorAll('.output-grid-row');
      expect(rows?.length).toBe(1);
      if (rows?.length === 1) {
        expect(
          within(rows[0] as HTMLElement).getByText(
            'Pulling image quay.io/ansible/ansible-rulebook:main'
          )
        ).toBeInTheDocument();
      }
    });
  });

  describe('Delete logs', () => {
    afterEach(() => {
      mockActiveUser.activeEdaUser.is_superuser = true;
    });

    function renderDetails() {
      return render(
        <MemoryRouter initialEntries={['/rulebook-activations/1/history/1/details']}>
          <Routes>
            <Route
              path={`/rulebook-activations/:id/history/:instanceId/details`}
              element={<ActivationInstanceDetails />}
            />
          </Routes>
        </MemoryRouter>
      );
    }

    test('deletes the logs of this instance for a superuser', async () => {
      const user = userEvent.setup();
      const { findByRole } = renderDetails();
      await user.click(await findByRole('button', { name: 'Delete logs' }));
      expect(mockDeleteLogs).toHaveBeenCalledWith([
        {
          id: activationInstanceResp.id,
          name: activationInstanceResp.name,
          scope: 'instance',
        },
      ]);
    });

    test('is absent for non-superusers', async () => {
      mockActiveUser.activeEdaUser.is_superuser = false;
      const { findByRole, queryByRole } = renderDetails();
      await findByRole('textbox');
      expect(queryByRole('button', { name: 'Delete logs' })).not.toBeInTheDocument();
    });

    test('is absent while the activation is being deleted', async () => {
      server.use(
        http.get(edaAPI`/activations/1/`, () =>
          HttpResponse.json({ id: 1, name: 'activation', status: 'deleting' })
        )
      );
      const { findByRole, queryByRole } = renderDetails();
      await findByRole('textbox');
      // let the activation request settle before asserting absence
      await timeout(100);
      expect(queryByRole('button', { name: 'Delete logs' })).not.toBeInTheDocument();
    });
  });
});
