/* eslint-disable i18next/no-literal-string */
import { PageDialogProvider } from '@ansible/ansible-ui-framework';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { FormProvider, useForm } from 'react-hook-form';
import { MemoryRouter } from 'react-router-dom';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { PageFormSingleSelectAwxResource } from './PageFormSingleSelectAwxResource';

type MockResource = {
  id: number;
  name: string;
  description?: string | null;
  summary_fields?: { organization?: { name?: string } | null };
};

const server = setupServer(
  http.get(
    ({ request }) => {
      const url = new URL(request.url);
      return (
        url.pathname.includes('/api/v2/inventories/') &&
        !/\/inventories\/\d+\/?$/.test(url.pathname)
      );
    },
    () =>
      HttpResponse.json({
        count: 2,
        results: [
          {
            id: 1,
            name: 'Inventory A',
            description: 'Desc A',
            summary_fields: { organization: { name: 'OrgA' } },
          },
          { id: 2, name: 'Inventory B' },
        ],
        next: null,
      })
  ),
  http.get(
    ({ request }) => /\/api\/v2\/inventories\/1\/?$/.test(new URL(request.url).pathname),
    () =>
      HttpResponse.json({
        id: 1,
        name: 'Inventory A',
        summary_fields: { organization: { name: 'OrgA' } },
      })
  )
);

function TestWrapper({ children }: { children: React.ReactNode }) {
  const methods = useForm();
  return (
    <MemoryRouter>
      <PageDialogProvider>
        <FormProvider {...methods}>{children}</FormProvider>
      </PageDialogProvider>
    </MemoryRouter>
  );
}

describe('PageFormSingleSelectAwxResource', () => {
  beforeAll(() => {
    server.listen({ onUnhandledRequest: 'bypass' });
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: () => null,
        setItem: () => undefined,
        removeItem: () => undefined,
        clear: () => undefined,
      },
    });
  });
  afterEach(() => server.resetHandlers());
  afterAll(() => server.close());

  it('should render label', async () => {
    render(
      <TestWrapper>
        <PageFormSingleSelectAwxResource<MockResource>
          name="inventory"
          label="Inventory"
          url="/api/v2/inventories/"
          tableColumns={[{ header: 'Name', cell: (r) => r.name }]}
          placeholder="Select inventory"
          queryPlaceholder="Loading..."
          queryErrorText="Error loading"
        />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByText('Inventory')).toBeInTheDocument();
    });
  });

  it('should render placeholder', async () => {
    render(
      <TestWrapper>
        <PageFormSingleSelectAwxResource<MockResource>
          name="inventory"
          label="Inventory"
          url="/api/v2/inventories/"
          tableColumns={[{ header: 'Name', cell: (r) => r.name }]}
          placeholder="Select inventory"
          queryPlaceholder="Loading..."
          queryErrorText="Error loading"
        />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByText('Select inventory')).toBeInTheDocument();
    });
  });

  it('should show query error when the list request fails', async () => {
    const user = userEvent.setup();
    server.use(
      http.get(
        ({ request }) => request.url.includes('/api/v2/inventories/'),
        () => new HttpResponse(null, { status: 403 })
      )
    );

    render(
      <TestWrapper>
        <PageFormSingleSelectAwxResource<MockResource>
          name="inventory"
          label="Inventory"
          url="/api/v2/inventories/"
          tableColumns={[{ header: 'Name', cell: (r) => r.name }]}
          placeholder="Select inventory"
          queryPlaceholder="Loading..."
          queryErrorText="Error loading inventories"
        />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByLabelText('Inventory')).toBeInTheDocument();
    });

    await user.click(screen.getByLabelText('Inventory'));

    await waitFor(() => {
      expect(screen.getByText('Error loading inventories')).toBeInTheDocument();
    });
  });

  it('should show custom empty message when the list returns no results', async () => {
    const user = userEvent.setup();
    server.use(
      http.get(
        ({ request }) => request.url.includes('/api/v2/inventories/'),
        () =>
          HttpResponse.json({
            count: 0,
            results: [],
          })
      )
    );

    render(
      <TestWrapper>
        <PageFormSingleSelectAwxResource<MockResource>
          name="inventory"
          label="Inventory"
          url="/api/v2/inventories/"
          tableColumns={[{ header: 'Name', cell: (r) => r.name }]}
          placeholder="Select inventory"
          queryPlaceholder="Loading..."
          queryErrorText="Error loading inventories"
          noResultsMessage="No options currently available."
        />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByLabelText('Inventory')).toBeInTheDocument();
    });

    await user.click(screen.getByLabelText('Inventory'));

    await waitFor(() => {
      expect(screen.getByText('No options currently available.')).toBeInTheDocument();
    });
  });

  it('should omit browse when enableBrowse is false', async () => {
    const user = userEvent.setup();

    render(
      <TestWrapper>
        <PageFormSingleSelectAwxResource<MockResource>
          name="inventory"
          label="Inventory"
          url="/api/v2/inventories/"
          tableColumns={[{ header: 'Name', cell: (r) => r.name }]}
          placeholder="Select inventory"
          queryPlaceholder="Loading..."
          queryErrorText="Error loading inventories"
          enableBrowse={false}
        />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByLabelText('Inventory')).toBeInTheDocument();
    });

    await user.click(screen.getByLabelText('Inventory'));

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Browse' })).not.toBeInTheDocument();
    });
  });

  it('should append array queryParams to list requests', async () => {
    const user = userEvent.setup();
    const requestUrls: string[] = [];
    server.use(
      http.get(
        ({ request }) => request.url.includes('/api/v2/inventories/'),
        ({ request }) => {
          requestUrls.push(request.url);
          return HttpResponse.json({
            count: 0,
            results: [],
          });
        }
      )
    );

    render(
      <TestWrapper>
        <PageFormSingleSelectAwxResource<MockResource>
          name="inventory"
          label="Inventory"
          url="/api/v2/inventories/"
          queryParams={{ organization: ['1', '2'] }}
          tableColumns={[{ header: 'Name', cell: (r) => r.name }]}
          placeholder="Select inventory"
          queryPlaceholder="Loading..."
          queryErrorText="Error loading inventories"
        />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByLabelText('Inventory')).toBeInTheDocument();
    });

    await user.click(screen.getByLabelText('Inventory'));

    await waitFor(() => {
      expect(requestUrls.length).toBeGreaterThan(0);
    });

    const params = new URL(requestUrls[0]).searchParams;
    expect(params.getAll('organization')).toEqual(['1', '2']);
  });

  it('loads inventory options when the select is opened', async () => {
    const user = userEvent.setup();
    render(
      <TestWrapper>
        <PageFormSingleSelectAwxResource<MockResource>
          name="inventory"
          label="Inventory"
          url="/api/v2/inventories/"
          tableColumns={[{ header: 'Name', cell: (r) => r.name }]}
          placeholder="Select inventory"
          queryPlaceholder="Loading..."
          queryErrorText="Error loading inventories"
        />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByLabelText('Inventory')).toBeInTheDocument();
    });

    await user.click(screen.getByLabelText('Inventory'));

    await waitFor(() => {
      expect(screen.getByText('Inventory A | OrgA')).toBeInTheDocument();
      expect(screen.getByText('Inventory B')).toBeInTheDocument();
    });
  });

  it('keeps organization in the selected label', async () => {
    function PreselectedWrapper() {
      const methods = useForm({ defaultValues: { inventory: 1 } });
      return (
        <MemoryRouter>
          <PageDialogProvider>
            <FormProvider {...methods}>
              <PageFormSingleSelectAwxResource<MockResource>
                name="inventory"
                label="Inventory"
                url="/api/v2/inventories/"
                tableColumns={[{ header: 'Name', cell: (r) => r.name }]}
                placeholder="Select inventory"
                queryPlaceholder="Loading..."
                queryErrorText="Error loading inventories"
              />
            </FormProvider>
          </PageDialogProvider>
        </MemoryRouter>
      );
    }

    render(<PreselectedWrapper />);

    await waitFor(() => {
      expect(screen.getByText('Inventory A | OrgA')).toBeInTheDocument();
    });
  });

  it('uses formatLabel for async options', async () => {
    const user = userEvent.setup();
    render(
      <TestWrapper>
        <PageFormSingleSelectAwxResource<MockResource>
          name="inventory"
          label="Inventory"
          url="/api/v2/inventories/"
          tableColumns={[{ header: 'Name', cell: (r) => r.name }]}
          placeholder="Select inventory"
          queryPlaceholder="Loading..."
          queryErrorText="Error loading inventories"
          formatLabel={(resource) => `Label ${resource.name}`}
        />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByLabelText('Inventory')).toBeInTheDocument();
    });

    await user.click(screen.getByLabelText('Inventory'));

    await waitFor(() => {
      expect(screen.getByText('Label Inventory A')).toBeInTheDocument();
    });
  });

  it('opens browse dialog for inventory selection', async () => {
    const user = userEvent.setup();
    render(
      <TestWrapper>
        <PageFormSingleSelectAwxResource<MockResource>
          name="inventory"
          label="Inventory"
          url="/api/v2/inventories/"
          tableColumns={[{ header: 'Name', cell: (r) => r.name }]}
          placeholder="Select inventory"
          queryPlaceholder="Loading..."
          queryErrorText="Error loading inventories"
        />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByLabelText('Inventory')).toBeInTheDocument();
    });

    await user.click(screen.getByLabelText('Inventory'));
    await user.click(screen.getByRole('button', { name: 'Browse' }));

    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });
  });
});
