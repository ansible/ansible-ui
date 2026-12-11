import { renderHook } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { useDeleteTemplates } from './useDeleteTemplates';
import { useCopyTemplate } from './useCopyTemplate';
import { useAwxBulkConfirmation } from '../../../common/useAwxBulkConfirmation';
import { JobTemplate } from '../../../interfaces/JobTemplate';
import { WorkflowJobTemplate } from '../../../interfaces/WorkflowJobTemplate';

vi.mock('../../../common/useAwxBulkConfirmation');
vi.mock('@ansible/common-ui/crud/usePostRequest', () => ({
  usePostRequest: vi.fn(() => vi.fn().mockResolvedValue(undefined)),
}));
const mockAddAlert = vi.fn();
const mockReplaceAlert = vi.fn();

vi.mock('@ansible/ansible-ui-framework', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    usePageAlertToaster: vi.fn(() => ({
      addAlert: mockAddAlert,
      replaceAlert: mockReplaceAlert,
    })),
  };
});
vi.mock('./useTemplateColumns', () => ({
  useTemplateColumns: vi.fn(() => []),
}));
vi.mock('@ansible/common-ui/columns', () => ({
  useNameColumn: vi.fn(() => ({ header: 'Name' })),
}));

const deleteSpy = vi.fn<(url: string) => void>();
const server = setupServer(
  http.get('*/workflow_job_template_nodes/', () =>
    HttpResponse.json({ count: 0, results: [], next: null, previous: null })
  ),
  http.delete('*', ({ request }) => {
    deleteSpy(new URL(request.url).pathname);
    return new HttpResponse(null, { status: 204 });
  })
);

beforeAll(() => server.listen({ onUnhandledRequest: 'warn' }));
afterEach(() => {
  server.resetHandlers();
  deleteSpy.mockClear();
});
afterAll(() => server.close());

function createMockJobTemplate(overrides: Partial<JobTemplate> = {}): JobTemplate {
  return {
    id: 1,
    name: 'Job Template A',
    type: 'job_template',
    summary_fields: {
      user_capabilities: { edit: true, delete: true, start: true, schedule: true, copy: true },
    },
    ...overrides,
  } as unknown as JobTemplate;
}

function createMockWorkflowTemplate(
  overrides: Partial<WorkflowJobTemplate> = {}
): WorkflowJobTemplate {
  return {
    id: 2,
    name: 'Workflow Template A',
    type: 'workflow_job_template',
    summary_fields: {
      user_capabilities: { edit: true, delete: true, start: true, schedule: true, copy: true },
    },
    ...overrides,
  } as unknown as WorkflowJobTemplate;
}

describe('useDeleteTemplates', () => {
  const mockBulkAction = vi.fn();
  const mockOnComplete = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAwxBulkConfirmation).mockReturnValue(mockBulkAction);
  });

  test('should use singular title for single job_template', async () => {
    const templates = [createMockJobTemplate()];
    const { result } = renderHook(() => useDeleteTemplates(mockOnComplete));

    await result.current(templates);

    const callArgs = mockBulkAction.mock.calls[0][0] as Record<string, unknown>;
    expect(callArgs.title).toMatch(/permanently delete job template/i);
  });

  test('should use singular title for single workflow_job_template', async () => {
    const templates = [createMockWorkflowTemplate()];
    const { result } = renderHook(() => useDeleteTemplates(mockOnComplete));

    await result.current(templates);

    const callArgs = mockBulkAction.mock.calls[0][0] as Record<string, unknown>;
    expect(callArgs.title).toMatch(/permanently delete workflow job template/i);
  });

  test('should use plural title for multiple templates', async () => {
    const templates = [createMockJobTemplate(), createMockWorkflowTemplate()];
    const { result } = renderHook(() => useDeleteTemplates(mockOnComplete));

    await result.current(templates);

    const callArgs = mockBulkAction.mock.calls[0][0] as Record<string, unknown>;
    expect(callArgs.title).toMatch(/permanently delete templates/i);
  });

  test('should mark as danger', async () => {
    const { result } = renderHook(() => useDeleteTemplates(mockOnComplete));

    await result.current([createMockJobTemplate()]);

    const callArgs = mockBulkAction.mock.calls[0][0] as Record<string, unknown>;
    expect(callArgs.isDanger).toBe(true);
  });

  test('should pass onComplete callback', async () => {
    const { result } = renderHook(() => useDeleteTemplates(mockOnComplete));

    await result.current([createMockJobTemplate()]);

    const callArgs = mockBulkAction.mock.calls[0][0] as Record<string, unknown>;
    expect(callArgs.onComplete).toBe(mockOnComplete);
  });

  test('should call requestDelete for job_template with correct URL', async () => {
    const { result } = renderHook(() => useDeleteTemplates(mockOnComplete));

    await result.current([createMockJobTemplate({ id: 10 })]);

    const callArgs = mockBulkAction.mock.calls[0][0] as {
      actionFn: (item: JobTemplate | WorkflowJobTemplate, signal: AbortSignal) => Promise<unknown>;
    };
    const signal = new AbortController().signal;
    await callArgs.actionFn(createMockJobTemplate({ id: 10 }), signal);

    expect(deleteSpy).toHaveBeenCalledWith(expect.stringContaining('/job_templates/10/'));
  });

  test('should call requestDelete for workflow_job_template with correct URL', async () => {
    const { result } = renderHook(() => useDeleteTemplates(mockOnComplete));

    await result.current([createMockWorkflowTemplate({ id: 20 })]);

    const callArgs = mockBulkAction.mock.calls[0][0] as {
      actionFn: (item: JobTemplate | WorkflowJobTemplate, signal: AbortSignal) => Promise<unknown>;
    };
    const signal = new AbortController().signal;
    await callArgs.actionFn(createMockWorkflowTemplate({ id: 20 }), signal);

    expect(deleteSpy).toHaveBeenCalledWith(expect.stringContaining('/workflow_job_templates/20/'));
  });

  test('should sort templates by name', async () => {
    const templates = [
      createMockJobTemplate({ id: 1, name: 'Zulu' }),
      createMockWorkflowTemplate({ id: 2, name: 'Alpha' }),
    ];
    const { result } = renderHook(() => useDeleteTemplates(mockOnComplete));

    await result.current(templates);

    const callArgs = mockBulkAction.mock.calls[0][0] as {
      items: (JobTemplate | WorkflowJobTemplate)[];
    };
    expect(callArgs.items[0].name).toBe('Alpha');
    expect(callArgs.items[1].name).toBe('Zulu');
  });

  test('should warn when a job template is used by workflow job template nodes', async () => {
    server.use(
      http.get('*/workflow_job_template_nodes/', () =>
        HttpResponse.json({ count: 1, results: [{ id: 99 }], next: null, previous: null })
      )
    );
    const { result } = renderHook(() => useDeleteTemplates(mockOnComplete));

    await result.current([createMockJobTemplate({ id: 10 })]);

    const callArgs = mockBulkAction.mock.calls[0][0] as { alertPrompts?: string[] };
    expect(callArgs.alertPrompts).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/currently being used by other resources/i),
        expect.stringMatching(/Workflow Job Template Nodes \[1\]/i),
      ])
    );
  });

  test('should not warn when a job template is unused', async () => {
    const { result } = renderHook(() => useDeleteTemplates(mockOnComplete));

    await result.current([createMockJobTemplate({ id: 10 })]);

    const callArgs = mockBulkAction.mock.calls[0][0] as { alertPrompts?: string[] };
    expect(callArgs.alertPrompts).toBeUndefined();
  });

  test('should still open confirmation when workflow node count lookup fails', async () => {
    server.use(
      http.get('*/workflow_job_template_nodes/', () =>
        HttpResponse.json({ detail: 'error' }, { status: 500 })
      )
    );
    const { result } = renderHook(() => useDeleteTemplates(mockOnComplete));

    await result.current([createMockJobTemplate({ id: 10 })]);

    expect(mockBulkAction).toHaveBeenCalledTimes(1);
    const callArgs = mockBulkAction.mock.calls[0][0] as { alertPrompts?: string[] };
    expect(callArgs.alertPrompts).toBeUndefined();
  });

  test('should warn generally when deleting multiple templates', async () => {
    const { result } = renderHook(() => useDeleteTemplates(mockOnComplete));

    await result.current([createMockJobTemplate(), createMockWorkflowTemplate()]);

    const callArgs = mockBulkAction.mock.calls[0][0] as { alertPrompts?: string[] };
    expect(callArgs.alertPrompts).toEqual([expect.stringMatching(/could impact other resources/i)]);
  });
});

describe('useCopyTemplate', () => {
  const mockOnComplete = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('should post to job_templates copy endpoint for job_template', async () => {
    const mockPostRequest = vi.fn().mockResolvedValue(undefined);
    const { usePostRequest } = await import('@ansible/common-ui/crud/usePostRequest');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-argument
    vi.mocked(usePostRequest).mockReturnValue(mockPostRequest);

    const { result } = renderHook(() => useCopyTemplate(mockOnComplete));

    result.current(createMockJobTemplate({ id: 5, name: 'My JT' }));

    expect(mockPostRequest).toHaveBeenCalledWith(
      expect.stringContaining('/job_templates/5/copy/'),
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      expect.objectContaining({ name: expect.stringContaining('My JT') })
    );
  });

  test('should post to workflow_job_templates copy endpoint for workflow', async () => {
    const mockPostRequest = vi.fn().mockResolvedValue(undefined);
    const { usePostRequest } = await import('@ansible/common-ui/crud/usePostRequest');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-argument
    vi.mocked(usePostRequest).mockReturnValue(mockPostRequest);

    const { result } = renderHook(() => useCopyTemplate(mockOnComplete));

    result.current(createMockWorkflowTemplate({ id: 8, name: 'My WF' }));

    expect(mockPostRequest).toHaveBeenCalledWith(
      expect.stringContaining('/workflow_job_templates/8/copy/'),
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      expect.objectContaining({ name: expect.stringContaining('My WF') })
    );
  });

  test('should add success alert on successful copy', async () => {
    const mockPostRequest = vi.fn().mockResolvedValue(undefined);
    const { usePostRequest } = await import('@ansible/common-ui/crud/usePostRequest');
    vi.mocked(usePostRequest).mockReturnValue(
      mockPostRequest as unknown as ReturnType<typeof usePostRequest>
    );

    const { result } = renderHook(() => useCopyTemplate(mockOnComplete));

    result.current(createMockJobTemplate({ id: 1, name: 'Tmpl' }));

    await vi.waitFor(() => {
      expect(mockAddAlert).toHaveBeenCalledWith(expect.objectContaining({ variant: 'success' }));
    });
  });

  test('should add danger alert on failed copy', async () => {
    const mockPostRequest = vi.fn().mockRejectedValue(new Error('Copy failed'));
    const { usePostRequest } = await import('@ansible/common-ui/crud/usePostRequest');
    vi.mocked(usePostRequest).mockReturnValue(
      mockPostRequest as unknown as ReturnType<typeof usePostRequest>
    );

    const { result } = renderHook(() => useCopyTemplate(mockOnComplete));

    result.current(createMockJobTemplate({ id: 1, name: 'Tmpl' }));

    await vi.waitFor(() => {
      expect(mockAddAlert).toHaveBeenCalledWith(
        expect.objectContaining({
          variant: 'danger',
          title: 'Failed to duplicate template',
          children: 'Copy failed',
        })
      );
      expect(mockReplaceAlert).not.toHaveBeenCalled();
    });
  });

  test('should show generic fallback message when error has no detail', async () => {
    const mockPostRequest = vi.fn().mockRejectedValue({ statusCode: 403 });
    const { usePostRequest } = await import('@ansible/common-ui/crud/usePostRequest');
    vi.mocked(usePostRequest).mockReturnValue(
      mockPostRequest as unknown as ReturnType<typeof usePostRequest>
    );

    const { result } = renderHook(() => useCopyTemplate(mockOnComplete));

    result.current(createMockJobTemplate({ id: 1, name: 'Tmpl' }));

    await vi.waitFor(() => {
      expect(mockAddAlert).toHaveBeenCalledTimes(1);
      const alert = mockAddAlert.mock.calls[0]?.[0] as {
        variant?: string;
        title?: string;
        children?: unknown;
      };
      expect(alert).toMatchObject({
        variant: 'danger',
        title: 'Failed to duplicate template',
      });
      expect(String(alert.children)).toContain('Unable to duplicate this template');
    });
  });

  test('should surface API detail from 403 RequestError', async () => {
    const { RequestError } = await import('@ansible/common-ui/crud/RequestError');
    const mockPostRequest = vi
      .fn()
      .mockRejectedValue(
        new RequestError(
          'Forbidden',
          undefined,
          403,
          { detail: 'Insufficient access to Job Template credentials.' },
          { detail: 'Insufficient access to Job Template credentials.' }
        )
      );
    const { usePostRequest } = await import('@ansible/common-ui/crud/usePostRequest');
    vi.mocked(usePostRequest).mockReturnValue(
      mockPostRequest as unknown as ReturnType<typeof usePostRequest>
    );

    const { result } = renderHook(() => useCopyTemplate(mockOnComplete));

    result.current(createMockJobTemplate({ id: 1, name: 'Tmpl' }));

    await vi.waitFor(() => {
      expect(mockAddAlert).toHaveBeenCalledWith(
        expect.objectContaining({
          variant: 'danger',
          title: 'Failed to duplicate template',
          children: 'Insufficient access to Job Template credentials.',
        })
      );
    });
  });

  test('should call onComplete after successful copy', async () => {
    const mockPostRequest = vi.fn().mockResolvedValue(undefined);
    const { usePostRequest } = await import('@ansible/common-ui/crud/usePostRequest');
    vi.mocked(usePostRequest).mockReturnValue(
      mockPostRequest as unknown as ReturnType<typeof usePostRequest>
    );

    const { result } = renderHook(() => useCopyTemplate(mockOnComplete));

    result.current(createMockJobTemplate({ id: 1, name: 'Tmpl' }));

    await vi.waitFor(() => {
      expect(mockOnComplete).toHaveBeenCalledTimes(1);
    });
  });

  test('should call onComplete after failed copy', async () => {
    const mockPostRequest = vi.fn().mockRejectedValue(new Error('fail'));
    const { usePostRequest } = await import('@ansible/common-ui/crud/usePostRequest');
    vi.mocked(usePostRequest).mockReturnValue(
      mockPostRequest as unknown as ReturnType<typeof usePostRequest>
    );

    const { result } = renderHook(() => useCopyTemplate(mockOnComplete));

    result.current(createMockJobTemplate({ id: 1, name: 'Tmpl' }));

    await vi.waitFor(() => {
      expect(mockOnComplete).toHaveBeenCalledTimes(1);
    });
  });

  test('should no-op for unsupported template type', async () => {
    const mockPostRequest = vi.fn().mockResolvedValue(undefined);
    const { usePostRequest } = await import('@ansible/common-ui/crud/usePostRequest');
    vi.mocked(usePostRequest).mockReturnValue(
      mockPostRequest as unknown as ReturnType<typeof usePostRequest>
    );

    const { result } = renderHook(() => useCopyTemplate(mockOnComplete));

    // Cover the early return when neither job_template nor workflow_job_template.
    result.current({
      id: 1,
      name: 'Unsupported',
      type: 'inventory',
    } as unknown as JobTemplate);

    expect(mockPostRequest).not.toHaveBeenCalled();
    expect(mockAddAlert).not.toHaveBeenCalled();
    expect(mockOnComplete).not.toHaveBeenCalled();
  });
});
