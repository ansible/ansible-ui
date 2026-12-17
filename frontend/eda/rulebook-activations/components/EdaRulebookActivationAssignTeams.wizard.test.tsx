import '@testing-library/jest-dom/vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { PageWizardStep } from '@ansible/ansible-ui-framework';
import { EdaRulebookActivationAssignTeams } from './EdaRulebookActivationAssignTeams';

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
    data: { id: 77, name: 'Activation' },
    isLoading: false,
  }),
}));

describe('EdaRulebookActivationAssignTeams wizard', () => {
  it('validates teams and roles steps', async () => {
    render(
      <MemoryRouter initialEntries={['/activations/77/team-access/assign-teams']}>
        <Routes>
          <Route
            path="/activations/:id/team-access/assign-teams"
            element={<EdaRulebookActivationAssignTeams />}
          />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByTestId('wizard-capture')).toBeInTheDocument());

    const teamsStep = wizardCapture.steps.find((step) => step.id === 'teams');
    const rolesStep = wizardCapture.steps.find((step) => step.id === 'platformRoles');
    if (!teamsStep || !('validate' in teamsStep)) {
      throw new Error('expected teams validate');
    }
    if (!rolesStep || !('validate' in rolesStep)) {
      throw new Error('expected roles validate');
    }
    const validateTeams = teamsStep.validate;
    const validateRoles = rolesStep.validate;
    if (!validateTeams || !validateRoles) {
      throw new Error('expected step validate functions');
    }

    expect(() => {
      void validateTeams({ teams: [] }, {});
    }).toThrow(/Select at least one team/);
    expect(() => {
      void validateRoles({ platformRoles: [] }, {});
    }).toThrow(/Select at least one role/);
  });
});
