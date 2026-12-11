import '@testing-library/jest-dom/vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { PageWizardStep } from '@ansible/ansible-ui-framework';
import { HubAddUserRoles } from './HubAddUserRoles';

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
    PageWizard: (props: { steps: PageWizardStep[]; onCancel?: () => void }) => {
      wizardCapture.steps = props.steps;
      return (
        <button type="button" onClick={() => props.onCancel?.()}>
          cancel-wizard
        </button>
      );
    },
    useGetPageUrl: () => () => '/users',
    usePageNavigate: () => vi.fn(),
  };
});

vi.mock('../../../common/useHubBulkActionDialog', () => ({
  useHubBulkActionDialog: () => vi.fn(),
}));

vi.mock('@ansible/common-ui/crud/useGet', () => ({
  useGet: () => ({
    data: useGetState.isLoading ? undefined : { id: 7, username: 'hub-user' },
    isLoading: useGetState.isLoading,
  }),
}));

describe('HubAddUserRoles wizard', () => {
  it('shows loading page while user loads', () => {
    useGetState.isLoading = true;
    render(
      <MemoryRouter initialEntries={['/user/7/roles/add-roles']}>
        <Routes>
          <Route path="/user/:id/roles/add-roles" element={<HubAddUserRoles id="7" />} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    useGetState.isLoading = false;
  });

  it('validates resource and role steps and hides resources for system type', async () => {
    render(
      <MemoryRouter initialEntries={['/user/7/roles/add-roles']}>
        <Routes>
          <Route path="/user/:id/roles/add-roles" element={<HubAddUserRoles id="7" />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'cancel-wizard' })).toBeVisible()
    );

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

    if ('hidden' in resourcesStep && typeof resourcesStep.hidden === 'function') {
      expect(resourcesStep.hidden({ resourceType: 'system' })).toBe(true);
      expect(resourcesStep.hidden({ resourceType: 'galaxy.namespace' })).toBe(false);
    }
  });
});
