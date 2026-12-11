import '@testing-library/jest-dom/vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { PageWizardStep } from '@ansible/ansible-ui-framework';
import { EdaRulebookActivationAddUsers } from './EdaRulebookActivationAddUsers';

const wizardCapture = vi.hoisted(() => ({
  steps: [] as PageWizardStep[],
}));

vi.mock('@ansible/ansible-ui-framework', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@ansible/ansible-ui-framework')>();
  return {
    ...actual,
    PageWizard: (props: { steps: PageWizardStep[] }) => {
      wizardCapture.steps = props.steps;
      return <div data-testid="wizard-capture" />;
    },
    useGetPageUrl: () => () => '/activations',
    usePageNavigate: () => vi.fn(),
  };
});

vi.mock('../../common/useEdaBulkActionDialog', () => ({
  useEdaBulkActionDialog: () => vi.fn(),
}));

vi.mock('@ansible/common-ui/crud/useGet', () => ({
  useGet: () => ({
    data: { id: 55, name: 'Activation' },
    isLoading: false,
  }),
}));

describe('EdaRulebookActivationAddUsers wizard', () => {
  it('validates users and roles steps', async () => {
    render(
      <MemoryRouter initialEntries={['/activations/55/user-access/add-users']}>
        <Routes>
          <Route
            path="/activations/:id/user-access/add-users"
            element={<EdaRulebookActivationAddUsers />}
          />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByTestId('wizard-capture')).toBeInTheDocument());

    const usersStep = wizardCapture.steps.find((step) => step.id === 'users');
    const rolesStep = wizardCapture.steps.find((step) => step.id === 'platformRoles');
    if (!usersStep || !('validate' in usersStep)) {
      throw new Error('expected users validate');
    }
    if (!rolesStep || !('validate' in rolesStep)) {
      throw new Error('expected roles validate');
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
