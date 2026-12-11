import '@testing-library/jest-dom/vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { PageWizardStep } from '@ansible/ansible-ui-framework';
import { HubAddTeamRoles } from './HubAddTeamRoles';

const wizardCapture = vi.hoisted(() => ({
  steps: [] as PageWizardStep[],
}));

const useGetState = vi.hoisted(() => ({
  isLoading: false,
}));

vi.mock('@ansible/ansible-ui-framework', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@ansible/ansible-ui-framework')>();
  return {
    ...actual,
    PageWizard: (props: { steps: PageWizardStep[] }) => {
      wizardCapture.steps = props.steps;
      return <div data-testid="wizard-capture" />;
    },
    useGetPageUrl: () => () => '/teams',
    usePageNavigate: () => vi.fn(),
  };
});

vi.mock('../../../common/useHubBulkActionDialog', () => ({
  useHubBulkActionDialog: () => vi.fn(),
}));

vi.mock('@ansible/common-ui/crud/useGet', () => ({
  useGet: () => ({
    data: useGetState.isLoading ? undefined : { id: 3, name: 'hub-team' },
    isLoading: useGetState.isLoading,
  }),
}));

describe('HubAddTeamRoles wizard', () => {
  it('shows loading page while team loads', () => {
    useGetState.isLoading = true;
    render(
      <MemoryRouter initialEntries={['/team/3/roles/add-roles']}>
        <Routes>
          <Route path="/team/:id/roles/add-roles" element={<HubAddTeamRoles id="3" />} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    useGetState.isLoading = false;
  });

  it('validates resources and roles steps', async () => {
    render(
      <MemoryRouter initialEntries={['/team/3/roles/add-roles']}>
        <Routes>
          <Route path="/team/:id/roles/add-roles" element={<HubAddTeamRoles id="3" />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByTestId('wizard-capture')).toBeInTheDocument());

    const resourcesStep = wizardCapture.steps.find((step) => step.id === 'resources');
    const rolesStep = wizardCapture.steps.find((step) => step.id === 'roles');
    if (!resourcesStep || !('validate' in resourcesStep)) {
      throw new Error('expected resources validate');
    }
    if (!rolesStep || !('validate' in rolesStep)) {
      throw new Error('expected roles validate');
    }
    const validateResources = resourcesStep.validate;
    const validateRoles = rolesStep.validate;
    if (!validateResources || !validateRoles) {
      throw new Error('expected step validate functions');
    }

    expect(() => {
      void validateResources({ resources: [] }, {});
    }).toThrow(/Select at least one resource/);
    expect(() => {
      void validateRoles({ hubRoles: [] }, {});
    }).toThrow(/Select at least one role/);
  });
});
