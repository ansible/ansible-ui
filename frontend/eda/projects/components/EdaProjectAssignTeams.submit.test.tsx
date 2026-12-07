import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { BulkActionDialogProps } from '@ansible/ansible-ui-framework/PageDialogs/BulkActionDialog';
import { EdaRoute } from '../../main/EdaRoutes';
import { EdaProjectAssignTeams } from './EdaProjectAssignTeams';

type TeamRolePair = {
  team: { id: number; name: string };
  role: { id: number; name: string };
};

type BulkOpts = BulkActionDialogProps<TeamRolePair>;

const { mockProgressDialog, mockPostRequest, mockPageNavigate } = vi.hoisted(() => ({
  mockProgressDialog: vi.fn<(opts: BulkOpts) => void | Promise<void>>(),
  mockPostRequest: vi.fn(() => Promise.resolve({})),
  mockPageNavigate: vi.fn(),
}));

vi.mock('@ansible/ansible-ui-framework', async () => {
  const actual = await vi.importActual<typeof import('@ansible/ansible-ui-framework')>(
    '@ansible/ansible-ui-framework'
  );
  return {
    ...actual,
    LoadingPage: () => <div role="progressbar" />,
    PageWizard: (props: {
      onSubmit: (data: {
        teams: TeamRolePair['team'][];
        platformRoles: TeamRolePair['role'][];
      }) => Promise<void>;
      onCancel?: () => void;
    }) => (
      <div>
        <button
          type="button"
          data-testid="run-submit"
          onClick={() =>
            void props.onSubmit({
              teams: [{ id: 3, name: 'Team A' }],
              platformRoles: [{ id: 8, name: 'Viewer' }],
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
    useGetPageUrl: () => () => '/projects',
    usePageNavigate: () => mockPageNavigate,
  };
});

vi.mock('../../common/useEdaBulkActionDialog', () => ({
  useEdaBulkActionDialog: () => mockProgressDialog,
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
    data: { id: 10, name: 'Test Project' },
    isLoading: false,
  }),
}));

describe('EdaProjectAssignTeams submit', () => {
  function renderWithRoute() {
    return render(
      <MemoryRouter initialEntries={['/projects/10/team-access/assign-teams']}>
        <Routes>
          <Route
            path="/projects/:id/team-access/assign-teams"
            element={<EdaProjectAssignTeams />}
          />
        </Routes>
      </MemoryRouter>
    );
  }

  it('posts team role assignments and navigates on close', async () => {
    const user = userEvent.setup();
    renderWithRoute();

    await user.click(screen.getByTestId('run-submit'));
    const dialogOptions = mockProgressDialog.mock.calls[0][0] as BulkOpts;
    await dialogOptions.actionFn(dialogOptions.items[0], new AbortController().signal);
    expect(mockPostRequest).toHaveBeenCalled();

    dialogOptions.onComplete?.([]);
    dialogOptions.onClose?.('success', [], [], []);
    expect(mockPageNavigate).toHaveBeenCalledWith(EdaRoute.ProjectTeamAccess, {
      params: { id: '10' },
    });
  });

  it('navigates on cancel', async () => {
    const user = userEvent.setup();
    renderWithRoute();
    await user.click(screen.getByTestId('run-cancel'));
    expect(mockPageNavigate).toHaveBeenCalledWith(EdaRoute.ProjectTeamAccess, {
      params: { id: 10 },
    });
  });
});
