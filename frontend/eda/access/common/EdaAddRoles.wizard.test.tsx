import '@testing-library/jest-dom/vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { PageWizardStep } from '@ansible/ansible-ui-framework';
import { EdaAddRoles } from './EdaAddRoles';

const wizardCapture = vi.hoisted(() => ({
  steps: [] as PageWizardStep[],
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
  };
});

vi.mock('../../common/useEdaBulkActionDialog', () => ({
  useEdaBulkActionDialog: () => vi.fn(),
}));

describe('EdaAddRoles wizard', () => {
  it('validates resources and roles steps and calls onClose on cancel', async () => {
    const onClose = vi.fn();
    render(
      <MemoryRouter>
        <EdaAddRoles id="3" type="user" resourceName="eda-user" onClose={onClose} />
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
      void validateRoles({ edaRoles: [] }, {});
    }).toThrow(/Select at least one role/);

    screen.getByRole('button', { name: 'cancel-wizard' }).click();
    expect(onClose).toHaveBeenCalled();
  });
});
