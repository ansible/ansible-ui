import '@testing-library/jest-dom/vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { BulkActionDialogProps } from '@ansible/ansible-ui-framework/PageDialogs/BulkActionDialog';
import { PlatformRoute } from '../../../main/PlatformRoutes';
import { PlatformOrganizationManageUserRoles } from './PlatformOrganizationManageUserRoles';

type UserAndPlatformRole = {
  user: { id: number; username: string };
  platformRole: { id: number; name: string; remove?: boolean; roleAssignmentId?: number };
};

type BulkOpts = BulkActionDialogProps<UserAndPlatformRole>;

const {
  mockProgressDialog,
  mockPostRequest,
  mockDeleteRequest,
  mockPageNavigate,
  orgRolesState,
  platformViewState,
} = vi.hoisted(() => ({
  mockProgressDialog: vi.fn<(opts: BulkOpts) => void | Promise<void>>(),
  mockPostRequest: vi.fn(() => Promise.resolve({})),
  mockDeleteRequest: vi.fn(() => Promise.resolve({})),
  mockPageNavigate: vi.fn(),
  orgRolesState: {
    selectedRoles: [{ id: 2, name: 'Organization Member', roleAssignmentId: 100 }],
  },
  platformViewState: {
    selectedItems: [
      { id: 1, name: 'Organization Admin' },
      { id: 2, name: 'Organization Member', roleAssignmentId: 100 },
    ] as { id: number; name: string; roleAssignmentId?: number }[],
  },
}));

vi.mock('@ansible/ansible-ui-framework', async () => {
  const actual = await vi.importActual<typeof import('@ansible/ansible-ui-framework')>(
    '@ansible/ansible-ui-framework'
  );
  return {
    ...actual,
    LoadingPage: () => <div role="progressbar" />,
    useBulkActionDialog: () => mockProgressDialog,
    usePageNavigate: () => mockPageNavigate,
    useGetPageUrl: () => () => '/org',
  };
});

vi.mock('@ansible/common-ui/crud/Data', async () => {
  const actual = await vi.importActual<typeof import('@ansible/common-ui/crud/Data')>(
    '@ansible/common-ui/crud/Data'
  );
  return {
    ...actual,
    postRequest: mockPostRequest,
    requestDelete: mockDeleteRequest,
  };
});

const mockOrganization = { id: 1, name: 'Test Organization' };
const mockUser = { id: 10, username: 'test-user1' };
vi.mock('@ansible/common-ui/crud/useGet', () => ({
  useGet: (url: string) => {
    if (url.includes('/organizations/')) {
      return { data: mockOrganization, isLoading: false };
    }
    if (url.includes('/users/')) {
      return { data: mockUser, isLoading: false };
    }
    return { data: { count: 0, results: [] }, isLoading: false };
  },
}));

vi.mock('../hooks/useGetOrganizationRolesForUser', () => ({
  useGetOrganizationRolesForUser: () => ({
    selectedRoles: orgRolesState.selectedRoles,
    isLoading: false,
  }),
}));

vi.mock('../../../hooks/usePlatformView', () => ({
  usePlatformView: () => ({
    selectedItems: platformViewState.selectedItems,
    unselectAll: vi.fn(),
    selectItems: vi.fn(),
  }),
}));

vi.mock(
  '@ansible/common-ui/access/indirect-roles/components/ResourceUserIndirectRolesPanel',
  () => ({
    ResourceUserIndirectRolesPanel: () => null,
  })
);

describe('PlatformOrganizationManageUserRoles submit', () => {
  it('opens bulk dialog when roles change and supports add/remove actions', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/access/organizations/1/users/10/manage-roles']}>
        <Routes>
          <Route
            path="/access/organizations/:id/users/:userId/manage-roles"
            element={<PlatformOrganizationManageUserRoles />}
          />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByRole('button', { name: 'Save roles' })).toBeVisible());
    mockProgressDialog.mockClear();
    await user.click(screen.getByRole('button', { name: 'Save roles' }));

    await waitFor(() => expect(mockProgressDialog).toHaveBeenCalled());
    const dialogOptions = mockProgressDialog.mock.calls[0][0] as BulkOpts;

    const removeItem = dialogOptions.items.find((item) => item.platformRole.remove);
    const addItem = dialogOptions.items.find((item) => !item.platformRole.remove);
    if (removeItem) {
      await dialogOptions.actionFn(removeItem, new AbortController().signal);
      expect(mockDeleteRequest).toHaveBeenCalled();
    }
    if (addItem) {
      await dialogOptions.actionFn(addItem, new AbortController().signal);
      expect(mockPostRequest).toHaveBeenCalled();
    }

    dialogOptions.onComplete?.([]);
    dialogOptions.onClose?.('success', [], [], []);
    expect(mockPageNavigate).toHaveBeenCalledWith(PlatformRoute.OrganizationUsers, {
      params: { id: '1' },
    });
  });

  it('navigates without bulk dialog when there are no role changes', async () => {
    platformViewState.selectedItems = [
      { id: 2, name: 'Organization Member', roleAssignmentId: 100 },
    ];
    const user = userEvent.setup();
    mockProgressDialog.mockClear();
    mockPageNavigate.mockClear();

    render(
      <MemoryRouter initialEntries={['/access/organizations/1/users/10/manage-roles']}>
        <Routes>
          <Route
            path="/access/organizations/:id/users/:userId/manage-roles"
            element={<PlatformOrganizationManageUserRoles />}
          />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByRole('button', { name: 'Save roles' })).toBeVisible());
    await user.click(screen.getByRole('button', { name: 'Save roles' }));

    await waitFor(() => {
      expect(mockProgressDialog).not.toHaveBeenCalled();
      expect(mockPageNavigate).toHaveBeenCalledWith(PlatformRoute.OrganizationUsers, {
        params: { id: '1' },
      });
    });

    platformViewState.selectedItems = [
      { id: 1, name: 'Organization Admin' },
      { id: 2, name: 'Organization Member', roleAssignmentId: 100 },
    ];
  });

  it('navigates back to organization users when cancel is clicked', async () => {
    const user = userEvent.setup();
    mockPageNavigate.mockClear();
    render(
      <MemoryRouter initialEntries={['/access/organizations/1/users/10/manage-roles']}>
        <Routes>
          <Route
            path="/access/organizations/:id/users/:userId/manage-roles"
            element={<PlatformOrganizationManageUserRoles />}
          />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByRole('button', { name: 'Cancel' })).toBeVisible());
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(mockPageNavigate).toHaveBeenCalledWith(PlatformRoute.OrganizationUsers, {
      params: { id: 1, userId: 10 },
    });
  });

  it('assigns all selected roles when there were no initial assignments', async () => {
    orgRolesState.selectedRoles = [];
    platformViewState.selectedItems = [{ id: 5, name: 'Organization Admin' }];

    const user = userEvent.setup();
    mockProgressDialog.mockClear();
    render(
      <MemoryRouter initialEntries={['/access/organizations/1/users/10/manage-roles']}>
        <Routes>
          <Route
            path="/access/organizations/:id/users/:userId/manage-roles"
            element={<PlatformOrganizationManageUserRoles />}
          />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByRole('button', { name: 'Save roles' })).toBeVisible());
    await user.click(screen.getByRole('button', { name: 'Save roles' }));
    await waitFor(() => expect(mockProgressDialog).toHaveBeenCalled());

    orgRolesState.selectedRoles = [{ id: 2, name: 'Organization Member', roleAssignmentId: 100 }];
    platformViewState.selectedItems = [
      { id: 1, name: 'Organization Admin' },
      { id: 2, name: 'Organization Member', roleAssignmentId: 100 },
    ];
  });
});
