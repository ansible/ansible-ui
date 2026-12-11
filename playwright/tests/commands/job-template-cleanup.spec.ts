import { expect, Page, test } from '@playwright/test';
import { JobTemplate } from '../../utils/jobTemplate';

interface CleanupOptions {
  running?: boolean;
  processingFinishedAt?: number;
  deleteStatus?: number;
  jobsStatus?: number;
  detailStatus?: number;
}

function cleanupPage(options: CleanupOptions = {}) {
  const processingFinishedAt = options.processingFinishedAt ?? 2;
  const calls = { details: 0, cancellations: 0, deletions: 0 };
  let processingFinished = processingFinishedAt === 0;
  const response = (status: number, body: unknown) => ({
    status: () => status,
    headers: () => ({ 'content-type': 'application/json' }),
    json: () => Promise.resolve(body),
  });
  const page = {
    context: () => ({
      cookies: () => Promise.resolve([{ name: 'csrftoken', value: 'test-csrf' }]),
    }),
    waitForTimeout: () => Promise.resolve(),
    request: {
      get: (url: string) => {
        const path = new URL(url).pathname;
        if (path.endsWith('/job_templates/')) {
          return Promise.resolve(response(200, { results: [{ id: 100, name: 'cleanup-target' }] }));
        }
        if (path.endsWith('/jobs/')) {
          return Promise.resolve(
            response(options.jobsStatus ?? 200, {
              results: [{ id: 200, status: options.running ? 'running' : 'successful' }],
            })
          );
        }
        if (path.endsWith('/jobs/200/')) {
          calls.details++;
          processingFinished = calls.details >= processingFinishedAt;
          return Promise.resolve(
            response(options.detailStatus ?? 200, {
              status: options.running ? 'canceled' : 'successful',
              event_processing_finished: processingFinished,
            })
          );
        }
        throw new Error(`Unexpected GET path: ${path}`);
      },
      post: (url: string) => {
        expect(new URL(url).pathname).toBe('/api/controller/v2/jobs/200/cancel/');
        calls.cancellations++;
        return Promise.resolve(response(202, {}));
      },
      delete: (url: string) => {
        expect(new URL(url).pathname).toBe('/api/controller/v2/job_templates/100/');
        calls.deletions++;
        return Promise.resolve(
          response(options.deleteStatus ?? (processingFinished ? 204 : 403), {
            detail: options.deleteStatus
              ? 'Permission denied.'
              : 'Related successful job is still processing events.',
          })
        );
      },
    },
  } as unknown as Page;
  return { page, calls };
}

test.describe('Job template cleanup readiness', () => {
  test(
    'should wait for successful jobs to finish processing events',
    { tag: ['@mock'] },
    async () => {
      const { page, calls } = cleanupPage();

      await JobTemplate.api.deleteByName(page, 'cleanup-target');

      expect(calls.details).toBeGreaterThanOrEqual(2);
      expect(calls.cancellations).toBe(0);
      expect(calls.deletions).toBe(1);
    }
  );

  test('should delete when job event processing already finished', { tag: ['@mock'] }, async () => {
    const { page, calls } = cleanupPage({ processingFinishedAt: 0 });

    await JobTemplate.api.deleteByName(page, 'cleanup-target');

    expect(calls.cancellations).toBe(0);
    expect(calls.deletions).toBe(1);
  });

  test(
    'should preserve cancellation and wait for canceled job events',
    { tag: ['@mock'] },
    async () => {
      const { page, calls } = cleanupPage({ running: true });

      await JobTemplate.api.deleteByName(page, 'cleanup-target');

      expect(calls.cancellations).toBe(1);
      expect(calls.details).toBeGreaterThanOrEqual(2);
      expect(calls.deletions).toBe(1);
    }
  );

  test('should keep unrelated deletion failures blocking', { tag: ['@mock'] }, async () => {
    const { page, calls } = cleanupPage({ processingFinishedAt: 0, deleteStatus: 403 });

    await expect(JobTemplate.api.deleteByName(page, 'cleanup-target')).rejects.toThrow(
      'DELETE request failed'
    );

    expect(calls.deletions).toBe(1);
  });

  test('should not delete when loading related jobs fails', { tag: ['@mock'] }, async () => {
    const { page, calls } = cleanupPage({ jobsStatus: 500 });

    await expect(JobTemplate.api.deleteByName(page, 'cleanup-target')).rejects.toThrow(
      'GET request failed'
    );

    expect(calls.deletions).toBe(0);
  });

  test('should stop when loading job details fails', { tag: ['@mock'] }, async () => {
    const { page, calls } = cleanupPage({ detailStatus: 500 });

    await expect(JobTemplate.api.deleteByName(page, 'cleanup-target')).rejects.toThrow(
      'GET request failed'
    );

    expect(calls.details).toBe(1);
    expect(calls.deletions).toBe(0);
  });
});
