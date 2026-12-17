import '@testing-library/jest-dom/vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { BulkActionDialogProps } from '@ansible/ansible-ui-framework/PageDialogs/BulkActionDialog';
import { PlatformRoute } from '../../../main/PlatformRoutes';
import { PlatformOrganizationManageTeamRoles } from './PlatformOrganizationManageTeamRoles';

type TeamAndPlatformRole = {
  team: { id: number; name: string };
  platformRole: { id: number; name: string; remove?: boolean; roleAssignmentId?: number };
};

type BulkOpts = BulkActionDialogProps<TeamAndPlatformRole>;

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
    selectedRoles: [{ id: 3, name: 'Organization Auditor', roleAssignmentId: 200 }],
  },
  platformViewState: {
    selectedItems: [
      { id: 3, name: 'Organization Auditor', roleAssignmentId: 200 },
      { id: 4, name: 'Organization Admin' },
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
    useGetPageUrl: () => () => '/org',
    usePageNavigate: () => mockPageNavigate,
  };
});

vi.mock('@ansible/awx-ui/common/useAwxBulkActionDialog', () => ({
  useAwxBulkActionDialog: () => mockProgressDialog,
}));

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
const mockTeam = { id: 20, name: 'Platform Team' };

vi.mock('@ansible/common-ui/crud/useGet', () => ({
  useGet: (url: string) => {
    if (url.includes('/organizations/')) {
      return { data: mockOrganization, isLoading: false };
    }
    if (url.includes('/teams/')) {
      return { data: mockTeam, isLoading: false };
    }
    return { data: { count: 0, results: [] }, isLoading: false };
  },
}));

vi.mock('../hooks/useGetOrganizationRolesForTeam', () => ({
  useGetOrganizationRolesForTeam: () => ({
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

describe('PlatformOrganizationManageTeamRoles submit', () => {
  function renderPage() {
    return render(
      <MemoryRouter initialEntries={['/access/organizations/1/teams/20/manage-roles']}>
        <Routes>
          <Route
            path="/access/organizations/:id/teams/:teamId/manage-roles"
            element={<PlatformOrganizationManageTeamRoles />}
          />
        </Routes>
      </MemoryRouter>
    );
  }

  it('opens bulk dialog with add/remove items and runs actionFn', async () => {
    const user = userEvent.setup();
    renderPage();

    await waitFor(() => expect(screen.getByRole('button', { name: 'Save roles' })).toBeVisible());
    await user.click(screen.getByRole('button', { name: 'Save roles' }));

    await waitFor(() => expect(mockProgressDialog).toHaveBeenCalled());
    const dialogOptions = mockProgressDialog.mock.calls[0][0] as BulkOpts;

    for (const item of dialogOptions.items) {
      await dialogOptions.actionFn(item, new AbortController().signal);
    }
    expect(mockPostRequest).toHaveBeenCalled();

    dialogOptions.onComplete?.([]);
    dialogOptions.onClose?.('success', [], [], []);
    expect(mockPageNavigate).toHaveBeenCalledWith(PlatformRoute.OrganizationTeams, {
      params: { id: '1' },
    });
  });

  it('navigates without bulk dialog when there are no role changes', async () => {
    platformViewState.selectedItems = [
      { id: 3, name: 'Organization Auditor', roleAssignmentId: 200 },
    ];
    const user = userEvent.setup();
    mockProgressDialog.mockClear();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Save roles' }));
    await waitFor(() => {
      expect(mockProgressDialog).not.toHaveBeenCalled();
      expect(mockPageNavigate).toHaveBeenCalledWith(PlatformRoute.OrganizationTeams, {
        params: { id: '1' },
      });
    });
    platformViewState.selectedItems = [
      { id: 3, name: 'Organization Auditor', roleAssignmentId: 200 },
      { id: 4, name: 'Organization Admin' },
    ];
  });

  it('navigates to teams on cancel', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(mockPageNavigate).toHaveBeenCalledWith(PlatformRoute.OrganizationTeams, {
      params: { id: 1, teamId: 20 },
    });
  });
});
