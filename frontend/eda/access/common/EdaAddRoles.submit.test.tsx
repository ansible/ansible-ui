import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { BulkActionDialogProps } from '@ansible/ansible-ui-framework/PageDialogs/BulkActionDialog';
import { EdaAddRoles } from './EdaAddRoles';

type ResourceRolePair = {
  resource: { id: number; name: string };
  role: { id: number; name: string };
};

type AssignRolesBulkOpts = BulkActionDialogProps<ResourceRolePair>;

const { mockProgressDialog, mockPostRequest, mockOnClose } = vi.hoisted(() => ({
  mockProgressDialog: vi.fn<(opts: AssignRolesBulkOpts) => void | Promise<void>>(),
  mockPostRequest: vi.fn(() => Promise.resolve({})),
  mockOnClose: vi.fn(),
}));

vi.mock('@ansible/ansible-ui-framework', async () => {
  const actual = await vi.importActual<typeof import('@ansible/ansible-ui-framework')>(
    '@ansible/ansible-ui-framework'
  );
  return {
    ...actual,
    PageWizard: (props: {
      onSubmit: (data: {
        resourceType: string;
        resources: ResourceRolePair['resource'][];
        edaRoles: ResourceRolePair['role'][];
      }) => Promise<void>;
    }) => (
      <div>
        <button
          type="button"
          data-testid="run-submit"
          onClick={() =>
            void props.onSubmit({
              resourceType: 'eda.project',
              resources: [
                { id: 9, name: 'Proj A' },
                { id: 10, name: 'Proj B' },
              ],
              edaRoles: [
                { id: 4, name: 'Viewer' },
                { id: 5, name: 'Admin' },
              ],
            })
          }
        >
          submit
        </button>
      </div>
    ),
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

describe('EdaAddRoles submit', () => {
  it('posts user role assignments through the bulk dialog', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <EdaAddRoles id="12" type="user" resourceName="eda-user" onClose={mockOnClose} />
      </MemoryRouter>
    );

    await user.click(screen.getByTestId('run-submit'));
    expect(mockProgressDialog).toHaveBeenCalled();
    const dialogOptions = mockProgressDialog.mock.calls[0][0] as AssignRolesBulkOpts;
    expect(dialogOptions.items).toHaveLength(4);
    expect(dialogOptions.actionColumns).toHaveLength(2);
    expect(dialogOptions.keyFn(dialogOptions.items[0])).toBe('9_4');
    for (const item of dialogOptions.items) {
      await dialogOptions.actionFn(item, new AbortController().signal);
    }
    expect(mockPostRequest).toHaveBeenCalledTimes(4);

    dialogOptions.onComplete?.([]);
    dialogOptions.onClose?.('success', [], [], []);
    expect(mockOnClose).toHaveBeenCalled();
  });

  it('posts team role assignments when type is team', async () => {
    const user = userEvent.setup();
    mockPostRequest.mockClear();
    render(
      <MemoryRouter>
        <EdaAddRoles id="7" type="team" resourceName="eda-team" onClose={mockOnClose} />
      </MemoryRouter>
    );

    await user.click(screen.getByTestId('run-submit'));
    const dialogOptions = mockProgressDialog.mock.calls[0][0] as AssignRolesBulkOpts;
    await dialogOptions.actionFn(dialogOptions.items[0], new AbortController().signal);
    expect(mockPostRequest).toHaveBeenCalled();
  });
});
