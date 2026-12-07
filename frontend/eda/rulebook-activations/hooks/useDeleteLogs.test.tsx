import { act, renderHook, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { BrowserRouter } from 'react-router-dom';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { PageDialogProvider } from '../../../../framework/PageDialogs/PageDialog';
import { FrameworkTranslationsProvider } from '../../../../framework/useFrameworkTranslations';
import { useDeleteLogs } from './useDeleteLogs';

const mockAddAlert = vi.fn();
vi.mock('@ansible/ansible-ui-framework', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@ansible/ansible-ui-framework')>();
  return {
    ...actual,
    usePageAlertToaster: () => ({ addAlert: mockAddAlert }),
  };
});

vi.mock('../../common/eda-utils', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../common/eda-utils')>();
  return {
    ...actual,
    edaAPI: (strings: TemplateStringsArray, ...values: (string | number)[]) =>
      strings.reduce((url, string, i) => url + string + (values[i]?.toString() || ''), ''),
  };
});

const server = setupServer();

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <BrowserRouter>
    <PageDialogProvider>
      <FrameworkTranslationsProvider>{children}</FrameworkTranslationsProvider>
    </PageDialogProvider>
  </BrowserRouter>
);

async function confirmDeleteAll() {
  const user = userEvent.setup();
  const { result } = renderHook(() => useDeleteLogs(), { wrapper });
  act(() => result.current([{ id: 1, name: 'A', scope: 'activation' }]));
  await user.click(await screen.findByRole('checkbox'));
  await user.click(screen.getByRole('button', { name: 'Delete logs' }));
}

describe('useDeleteLogs', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterEach(() => {
    server.resetHandlers();
    vi.clearAllMocks();
  });
  afterAll(() => server.close());

  it('posts one purge request and reports the job id', async () => {
    let body: unknown;
    let calls = 0;
    server.use(
      http.post('/logs/purge/', async ({ request }) => {
        calls += 1;
        body = await request.json();
        return HttpResponse.json({ job_id: 'job-1' }, { status: 202 });
      })
    );
    await confirmDeleteAll();
    await waitFor(() =>
      expect(mockAddAlert).toHaveBeenCalledWith(
        expect.objectContaining({
          variant: 'success',
          title: 'Log deletion queued',
          children: 'Job ID: job-1',
        })
      )
    );
    expect(body).toEqual({ activation_ids: [1], 'purge-all-logs': true });
    expect(calls).toBe(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes the dialog on Cancel without sending a request', async () => {
    const user = userEvent.setup();
    const { result } = renderHook(() => useDeleteLogs(), { wrapper });
    act(() => result.current([{ id: 1, name: 'A', scope: 'activation' }]));
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));
    // onUnhandledRequest: 'error' fails the test if a purge request is sent
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(mockAddAlert).not.toHaveBeenCalled();
  });

  it('shows a danger alert when the API rejects the request', async () => {
    server.use(
      http.post('/logs/purge/', () => HttpResponse.json({ detail: 'nope' }, { status: 403 }))
    );
    await confirmDeleteAll();
    await waitFor(() =>
      expect(mockAddAlert).toHaveBeenCalledWith(
        expect.objectContaining({ variant: 'danger', title: 'Failed to delete logs' })
      )
    );
  });
});
