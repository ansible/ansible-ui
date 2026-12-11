/* eslint-disable i18next/no-literal-string */
import { render, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { MemoryRouter } from 'react-router-dom';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { awxAPI } from '../../common/api/awx-utils';
import { useDomainsStore } from '../../common/domains/useDomains';
import { TemplatesListWithDomains } from './TemplatesListWithDomains';

const emptyTemplates = {
  count: 0,
  results: [],
  next: null,
  previous: null,
};

const server = setupServer(
  http.options(awxAPI`/unified_job_templates/`, () => HttpResponse.json({ actions: { GET: {} } })),
  http.get(awxAPI`/unified_job_templates/`, () => HttpResponse.json(emptyTemplates))
);

beforeAll(() => server.listen({ onUnhandledRequest: 'warn' }));
afterEach(() => {
  server.resetHandlers();
  useDomainsStore.getState().clearActiveDomains();
});
afterAll(() => server.close());

describe('TemplatesListWithDomains', () => {
  test('should render Domains section', async () => {
    render(
      <MemoryRouter>
        <TemplatesListWithDomains />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Domains')).toBeInTheDocument();
    });
  });

  test('should render templates list', async () => {
    render(
      <MemoryRouter>
        <TemplatesListWithDomains />
      </MemoryRouter>
    );

    await waitFor(
      () => {
        expect(screen.getByText(/No templates yet|Templates/i)).toBeInTheDocument();
      },
      { timeout: 5000 }
    );
  });

  test('uses labels__name__in when Domains are active (AAP-80299)', async () => {
    let seenSearch = '';
    server.use(
      http.get(awxAPI`/unified_job_templates/`, ({ request }) => {
        seenSearch = new URL(request.url).search;
        return HttpResponse.json(emptyTemplates);
      })
    );

    useDomainsStore
      .getState()
      .setActiveDomains([{ name: 'prod', labels: [{ name: 'production' }] }]);

    render(
      <MemoryRouter>
        <TemplatesListWithDomains />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(seenSearch).toContain('labels__name__in=production');
      expect(seenSearch).not.toContain('or__labels__name');
    });
  });
});
