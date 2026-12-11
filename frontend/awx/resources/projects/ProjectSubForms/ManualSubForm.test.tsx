import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FormProvider, useForm } from 'react-hook-form';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { Project } from '../../../interfaces/Project';
import { ManualSubForm } from './ManualSubForm';

const configResponse = {
  project_base_dir: '/var/lib/awx/projects',
  project_local_paths: ['my-playbooks', 'other-playbooks'],
};

const server = setupServer(
  http.get(
    ({ request }) => request.url.includes('/config/'),
    () => HttpResponse.json(configResponse)
  )
);

function TestWrapper({ children }: { children: React.ReactNode }) {
  const methods = useForm<Project>({
    defaultValues: {
      scm_type: 'manual',
    },
  });
  return <FormProvider {...methods}>{children}</FormProvider>;
}

describe('ManualSubForm', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'warn' }));
  afterEach(() => server.resetHandlers());
  afterAll(() => server.close());

  it('should render Playbook directory label when scm_type is manual', async () => {
    render(
      <TestWrapper>
        <ManualSubForm />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByText('Playbook directory')).toBeInTheDocument();
    });
  });

  it('should render Project base path label when scm_type is manual', async () => {
    render(
      <TestWrapper>
        <ManualSubForm />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByText('Project base path')).toBeInTheDocument();
    });
  });

  it('should render Type Details section when scm_type is manual', async () => {
    render(
      <TestWrapper>
        <ManualSubForm />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByText('Type Details')).toBeInTheDocument();
    });
  });

  it('should render without config data when the config request fails', async () => {
    const user = userEvent.setup();
    const handler = vi.fn(() => new HttpResponse(null, { status: 500 }));
    server.use(http.get(({ request }) => request.url.includes('/config/'), handler));

    render(
      <TestWrapper>
        <ManualSubForm />
      </TestWrapper>
    );

    await waitFor(() => expect(handler).toHaveBeenCalled());
    expect(screen.getByRole('textbox', { name: 'Project base path' })).toHaveAttribute(
      'placeholder',
      ''
    );
    expect(screen.getByText(/There are no available playbook directories/)).toBeInTheDocument();
    const directoryToggle = screen.getByRole('button', { name: 'Select playbook directory' });
    expect(directoryToggle).toBeEnabled();
    await user.click(directoryToggle);

    expect(await screen.findByText('No results found')).toBeInTheDocument();
    for (const path of configResponse.project_local_paths) {
      expect(screen.queryByRole('option', { name: path })).not.toBeInTheDocument();
    }
  });
});
