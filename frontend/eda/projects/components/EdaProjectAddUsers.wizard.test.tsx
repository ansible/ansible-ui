import '@testing-library/jest-dom/vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { PageWizardStep } from '@ansible/ansible-ui-framework';
import { EdaProjectAddUsers } from './EdaProjectAddUsers';

const wizardCapture = vi.hoisted(() => ({
  steps: [] as PageWizardStep[],
}));

const useGetState = vi.hoisted(() => ({
  isLoading: false,
  data: { id: 10, name: 'Test Project' },
}));

vi.mock('@ansible/ansible-ui-framework', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@ansible/ansible-ui-framework')>();
  return {
    ...actual,
    PageWizard: (props: { steps: PageWizardStep[] }) => {
      wizardCapture.steps = props.steps;
      return <div data-testid="wizard-capture" />;
    },
    useGetPageUrl: () => () => '/projects',
    usePageNavigate: () => vi.fn(),
  };
});

vi.mock('../../common/useEdaBulkActionDialog', () => ({
  useEdaBulkActionDialog: () => vi.fn(),
}));

vi.mock('@ansible/common-ui/crud/useGet', () => ({
  useGet: () => ({
    data: useGetState.isLoading ? undefined : useGetState.data,
    isLoading: useGetState.isLoading,
  }),
}));

describe('EdaProjectAddUsers wizard', () => {
  function renderWithRoute() {
    return render(
      <MemoryRouter initialEntries={['/projects/10/user-access/add-users']}>
        <Routes>
          <Route path="/projects/:id/user-access/add-users" element={<EdaProjectAddUsers />} />
        </Routes>
      </MemoryRouter>
    );
  }

  it('shows loading page while project loads', () => {
    useGetState.isLoading = true;
    renderWithRoute();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    useGetState.isLoading = false;
  });

  it('validates users and roles steps', async () => {
    renderWithRoute();
    await waitFor(() => expect(screen.getByTestId('wizard-capture')).toBeInTheDocument());

    const usersStep = wizardCapture.steps.find((step) => step.id === 'users');
    const rolesStep = wizardCapture.steps.find((step) => step.id === 'platformRoles');
    if (!usersStep || !('validate' in usersStep)) {
      throw new Error('expected users step validate');
    }
    if (!rolesStep || !('validate' in rolesStep)) {
      throw new Error('expected roles step validate');
    }
    const validateUsers = usersStep.validate;
    const validateRoles = rolesStep.validate;
    if (!validateUsers || !validateRoles) {
      throw new Error('expected step validate functions');
    }

    expect(() => {
      void validateUsers({ users: [] }, {});
    }).toThrow(/Select at least one user/);

    expect(() => {
      void validateRoles({ platformRoles: [] }, {});
    }).toThrow(/Select at least one role/);
  });
});
