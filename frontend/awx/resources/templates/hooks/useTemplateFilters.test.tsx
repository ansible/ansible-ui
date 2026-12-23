import { renderHook, waitFor } from '@testing-library/react';
import { ToolbarFilterType } from '@ansible/ansible-ui-framework';
import { SwrTestWrapper } from '@ansible/ansible-ui-framework/test-utils/swrTestWrapper';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { useTemplateFilters } from './useTemplateFilters';
import { awxAPI } from '../../../common/api/awx-utils';

function wrapper({ children }: { children: React.ReactNode }) {
  return <SwrTestWrapper>{children}</SwrTestWrapper>;
}

const server = setupServer(
  http.options(awxAPI`/unified_job_templates/`, () =>
    HttpResponse.json({
      actions: {
        GET: {
          name: { filterable: true, type: 'string', label: 'Name' },
        },
      },
    })
  )
);

// Regression coverage for AAP-42931: Job Template name filtering fails when
// the name contains a literal '+' character.
describe('useTemplateFilters', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'warn' }));
  afterEach(() => server.resetHandlers());
  afterAll(() => server.close());

  it('registers the Job Template "name" filter as an async autocomplete filter', async () => {
    const { result } = renderHook(() => useTemplateFilters(), { wrapper });

    await waitFor(() => {
      expect(result.current.some((filter) => filter.key === 'name')).toBe(true);
    });

    const nameFilter = result.current.find((filter) => filter.key === 'name');
    expect(nameFilter?.type).toBe(ToolbarFilterType.AsyncMultiSelect);
  });

  it('percent-encodes a literal "+" when searching Job Template names (AAP-42931)', async () => {
    const requestedUrls: string[] = [];
    server.use(
      http.get(awxAPI`/unified_job_templates/`, ({ request }) => {
        requestedUrls.push(request.url);
        return HttpResponse.json({ count: 0, results: [] });
      })
    );

    const { result } = renderHook(() => useTemplateFilters(), { wrapper });

    await waitFor(() => {
      expect(result.current.some((filter) => filter.key === 'name')).toBe(true);
    });

    const nameFilter = result.current.find((filter) => filter.key === 'name');
    expect(nameFilter?.type).toBe(ToolbarFilterType.AsyncMultiSelect);
    if (nameFilter?.type !== ToolbarFilterType.AsyncMultiSelect) {
      throw new Error('Job Template name filter is not an AsyncMultiSelect filter');
    }

    await nameFilter.queryOptions({
      search: 'Foo+Bar',
      next: '',
      signal: new AbortController().signal,
    });

    expect(requestedUrls).toHaveLength(1);
    const params = new URL(requestedUrls[0]).searchParams;
    expect(params.get('name__icontains')).toBe('Foo+Bar');
    // the static queryParams merged in by useTemplateFilters must survive the fix untouched
    expect(params.get('type')).toBe('job_template,workflow_job_template');
  });
});
