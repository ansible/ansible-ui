import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { BulkActionDialogProps } from '@ansible/ansible-ui-framework/PageDialogs/BulkActionDialog';
import { PlatformRoute } from '../../../main/PlatformRoutes';
import { PlatformOrganizationTeamsAddRoles } from './PlatformOrganizationTeamsAddRoles';

type DialogItem =
  | {
      team: { id: number; name: string; summary_fields: { resource: { ansible_id: string } } };
      awxRole: { id: number; name: string };
    }
  | {
      team: { id: number; name: string; summary_fields: { resource: { ansible_id: string } } };
      edaRole: { id: number; name: string };
    };

type BulkOpts = BulkActionDialogProps<DialogItem>;

const { mockProgressDialog, mockPostRequest, mockPageNavigate, clearCacheByKeyMock } = vi.hoisted(
  () => ({
    mockProgressDialog: vi.fn<(opts: BulkOpts) => void | Promise<void>>(),
    mockPostRequest: vi.fn(() => Promise.resolve({})),
    mockPageNavigate: vi.fn(),
    clearCacheByKeyMock: vi.fn(),
  })
);

vi.mock('@ansible/ansible-ui-framework', async () => {
  const actual = await vi.importActual<typeof import('@ansible/ansible-ui-framework')>(
    '@ansible/ansible-ui-framework'
  );
  return {
    ...actual,
    LoadingPage: () => <div role="progressbar" />,
    PageWizard: (props: {
      onSubmit: (data: {
        teams: DialogItem['team'][];
        awxRoles: { id: number; name: string }[];
        edaRoles: { id: number; name: string }[];
      }) => Promise<void>;
      onCancel?: () => void;
    }) => (
      <div>
        <button
          type="button"
          data-testid="run-submit"
          onClick={() =>
            void props.onSubmit({
              teams: [
                {
                  id: 1,
                  name: 'Team',
                  summary_fields: { resource: { ansible_id: 'team-ansible-id' } },
                },
              ],
              awxRoles: [{ id: 10, name: 'AWX Role' }],
              edaRoles: [{ id: 11, name: 'EDA Role' }],
            })
          }
        >
          submit
        </button>
        <button type="button" data-testid="run-cancel" onClick={() => props.onCancel?.()}>
          cancel
        </button>
      </div>
    ),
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
  };
});

vi.mock('@ansible/common-ui/crud/useGet', () => ({
  useGet: () => ({
    data: {
      id: 1,
      name: 'Org',
      summary_fields: { resource: { ansible_id: 'org-ansible-id' } },
    },
    isLoading: false,
  }),
}));

vi.mock('@ansible/common-ui/useInvalidateCache/useInvalidateCache', () => ({
  useClearCache: () => ({ clearCacheByKey: clearCacheByKeyMock }),
}));

function renderWithRoute() {
  return render(
    <MemoryRouter initialEntries={['/access/organizations/1/teams/assign-organization-roles']}>
      <Routes>
        <Route
          path="/access/organizations/:id/teams/assign-organization-roles"
          element={<PlatformOrganizationTeamsAddRoles />}
        />
      </Routes>
    </MemoryRouter>
  );
}

describe('PlatformOrganizationTeamsAddRoles submit', () => {
  it('assigns AWX and EDA organization roles to teams', async () => {
    const user = userEvent.setup();
    renderWithRoute();

    await user.click(screen.getByTestId('run-submit'));
    const dialogOptions = mockProgressDialog.mock.calls[0][0] as BulkOpts;
    expect(dialogOptions.items).toHaveLength(2);

    for (const item of dialogOptions.items) {
      await dialogOptions.actionFn(item, new AbortController().signal);
    }
    expect(mockPostRequest).toHaveBeenCalledTimes(2);

    dialogOptions.onClose?.('success', [], [], []);
    expect(clearCacheByKeyMock).toHaveBeenCalled();
    expect(mockPageNavigate).toHaveBeenCalledWith(PlatformRoute.OrganizationTeams, {
      params: { id: '1' },
    });
  });

  it('navigates to teams on cancel', async () => {
    const user = userEvent.setup();
    renderWithRoute();
    await user.click(screen.getByTestId('run-cancel'));
    expect(mockPageNavigate).toHaveBeenCalledWith(PlatformRoute.OrganizationTeams, {
      params: { id: '1' },
    });
  });
});
