import '@testing-library/jest-dom/vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { BulkActionDialogProps } from '@ansible/ansible-ui-framework/PageDialogs/BulkActionDialog';
import { HubRoute } from '../../../main/HubRoutes';
import { HubAddUserRoles } from './HubAddUserRoles';

type ResourceRolePair = {
  resource?: { id: number; name: string; pulp_href?: string; namespace?: { id: number } };
  role: { id: number; name: string };
};

type AssignRolesBulkOpts = BulkActionDialogProps<ResourceRolePair>;

const { mockProgressDialog, mockPostRequest, mockPageNavigate } = vi.hoisted(() => ({
  mockProgressDialog: vi.fn<(opts: AssignRolesBulkOpts) => void | Promise<void>>(),
  mockPostRequest: vi.fn(() => Promise.resolve({})),
  mockPageNavigate: vi.fn(),
}));

vi.mock('@ansible/ansible-ui-framework', async () => {
  const actual = await vi.importActual<typeof import('@ansible/ansible-ui-framework')>(
    '@ansible/ansible-ui-framework'
  );
  return {
    ...actual,
    LoadingPage: () => <div>loading</div>,
    PageWizard: (props: {
      onSubmit: (data: {
        resourceType: string;
        resources: ResourceRolePair['resource'][];
        hubRoles: ResourceRolePair['role'][];
      }) => Promise<void>;
      onCancel?: () => void;
    }) => (
      <div>
        <button
          type="button"
          data-testid="run-system-submit"
          onClick={() =>
            void props.onSubmit({
              resourceType: 'system',
              resources: [],
              hubRoles: [{ id: 1, name: 'SystemRole' }],
            })
          }
        >
          system-submit
        </button>
        <button
          type="button"
          data-testid="run-resource-submit"
          onClick={() =>
            void props.onSubmit({
              resourceType: 'galaxy.namespace',
              resources: [{ id: 5, name: 'ns', pulp_href: '/pulp/namespaces/5/' }],
              hubRoles: [{ id: 2, name: 'NsRole' }],
            })
          }
        >
          resource-submit
        </button>
        <button
          type="button"
          data-testid="run-ee-submit"
          onClick={() =>
            void props.onSubmit({
              resourceType: 'galaxy.containernamespace',
              resources: [
                {
                  id: 8,
                  name: 'ee',
                  namespace: { id: 42 },
                } as ResourceRolePair['resource'],
              ],
              hubRoles: [{ id: 3, name: 'EERole' }],
            })
          }
        >
          ee-submit
        </button>
        <button type="button" data-testid="run-cancel" onClick={() => props.onCancel?.()}>
          cancel
        </button>
      </div>
    ),
    useGetPageUrl: () => () => '/users',
    usePageNavigate: () => mockPageNavigate,
  };
});

vi.mock('../../../common/useHubBulkActionDialog', () => ({
  useHubBulkActionDialog: () => mockProgressDialog,
}));

vi.mock('@ansible/common-ui/crud/Data', async () => {
  const actual = await vi.importActual<typeof import('@ansible/common-ui/crud/Data')>(
    '@ansible/common-ui/crud/Data'
  );
  return {
    ...actual,
    postRequest: mockPostRequest,
  };
});

vi.mock('@ansible/common-ui/crud/useGet', () => ({
  useGet: () => ({
    data: { id: 7, username: 'hub-user' },
    isLoading: false,
  }),
}));

function renderWithRoute(ui: React.ReactElement) {
  return render(
    <MemoryRouter initialEntries={['/user/7/roles/add-roles']}>
      <Routes>
        <Route path="/user/:id/roles/add-roles" element={ui} />
      </Routes>
    </MemoryRouter>
  );
}

describe('HubAddUserRoles submit', () => {
  it('opens bulk dialog for system role assignment and navigates on close', async () => {
    const user = userEvent.setup();
    renderWithRoute(<HubAddUserRoles id="7" />);

    await waitFor(() => expect(screen.getByTestId('run-system-submit')).toBeInTheDocument());
    await user.click(screen.getByTestId('run-system-submit'));

    expect(mockProgressDialog).toHaveBeenCalledTimes(1);
    const dialogOptions = mockProgressDialog.mock.calls[0][0] as AssignRolesBulkOpts;
    expect(dialogOptions.items).toEqual([{ role: { id: 1, name: 'SystemRole' } }]);
    expect(dialogOptions.actionColumns).toHaveLength(1);

    dialogOptions.onComplete?.([]);
    dialogOptions.onClose?.('success', [], [], []);
    expect(mockPageNavigate).toHaveBeenCalledWith(HubRoute.UserRoles, { params: { id: '7' } });
  });

  it('posts execution environment assignments using namespace id', async () => {
    const user = userEvent.setup();
    mockPostRequest.mockClear();
    renderWithRoute(<HubAddUserRoles id="7" />);
    await user.click(await screen.findByTestId('run-ee-submit'));
    const dialogOptions = mockProgressDialog.mock.calls[0][0] as AssignRolesBulkOpts;
    await dialogOptions.actionFn(dialogOptions.items[0], new AbortController().signal);
    expect(mockPostRequest).toHaveBeenCalled();
  });

  it('posts role assignments for resource-scoped roles', async () => {
    const user = userEvent.setup();
    mockProgressDialog.mockClear();
    mockPostRequest.mockClear();

    renderWithRoute(<HubAddUserRoles id="7" />);

    await user.click(await screen.findByTestId('run-resource-submit'));

    const dialogOptions = mockProgressDialog.mock.calls[0][0] as AssignRolesBulkOpts;
    await dialogOptions.actionFn(dialogOptions.items[0], new AbortController().signal);

    expect(mockPostRequest).toHaveBeenCalled();
  });

  it('navigates back on cancel', async () => {
    const user = userEvent.setup();
    renderWithRoute(<HubAddUserRoles id="7" userRolesRoute="/custom/roles" />);

    await user.click(await screen.findByTestId('run-cancel'));
    expect(mockPageNavigate).toHaveBeenCalledWith('/custom/roles', { params: { id: '7' } });
  });
});
