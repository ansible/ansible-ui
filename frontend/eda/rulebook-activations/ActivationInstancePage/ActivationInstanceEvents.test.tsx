/* eslint-disable i18next/no-literal-string */
import { IToolbarFilter, ToolbarFilterType } from '@ansible/ansible-ui-framework';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { SWRConfig } from 'swr';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { edaAPI } from '../../common/eda-utils';
import { ActivationInstanceEvents, LOG_PAGE_SIZE } from './ActivationInstanceEvents';

vi.mock('@ansible/ansible-ui-framework/hooks/useResizeObserver', () => ({
  useResizeObserver: vi.fn(),
}));

const logsUrl = edaAPI`/activation-instances/1/logs/`;
const server = setupServer();

const logFilter: IToolbarFilter = {
  key: 'log',
  label: 'Log',
  type: ToolbarFilterType.SingleText,
  query: 'log',
  comparison: 'contains',
};

interface IDataRequest {
  page: string | null;
  pageSize: string | null;
  log: string | null;
}

function logRows(count: number, page: number, pageSize: number, prefix: string) {
  const start = (page - 1) * pageSize;
  const end = Math.min(start + pageSize, count);
  return Array.from({ length: Math.max(end - start, 0) }, (_, i) => ({
    id: start + i + 1,
    log: `${prefix} ${start + i + 1}`,
    log_timestamp: 1700000000 + start + i,
    activation_instance: 1,
  }));
}

/**
 * Serves the logs endpoint like DRF: page_size=1 is the count request, a page past the
 * end is a 404 "Invalid page.". Data requests are recorded for query-param assertions.
 */
function serveLogs(
  count: number,
  options: { prefix?: string; beforeDataResponse?: (page: number) => Promise<void> } = {}
) {
  const dataRequests: IDataRequest[] = [];
  const countRequests: URLSearchParams[] = [];
  server.use(
    http.get(logsUrl, async ({ request }) => {
      const query = new URL(request.url).searchParams;
      const pageSize = Number(query.get('page_size'));
      if (pageSize === 1) {
        countRequests.push(query);
        return HttpResponse.json({ count, results: logRows(count, 1, 1, 'count') });
      }
      dataRequests.push({
        page: query.get('page'),
        pageSize: query.get('page_size'),
        log: query.get('log'),
      });
      const page = Number(query.get('page') ?? '1');
      await options.beforeDataResponse?.(page);
      if (page > 1 && (page - 1) * pageSize >= count) {
        return HttpResponse.json({ detail: 'Invalid page.' }, { status: 404 });
      }
      return HttpResponse.json({
        count,
        results: logRows(count, page, pageSize, options.prefix ?? 'line'),
      });
    })
  );
  return { dataRequests, countRequests };
}

function eventsElement(filterState = {}) {
  return (
    <SWRConfig
      value={{
        provider: () => new Map(),
        dedupingInterval: 0,
        focusThrottleInterval: 0,
        shouldRetryOnError: false,
      }}
    >
      <MemoryRouter initialEntries={['/activations/instances/1']}>
        <Routes>
          <Route
            path="/activations/instances/:instanceId"
            element={
              <ActivationInstanceEvents
                toolbarFilters={[logFilter]}
                filterState={filterState}
                isFollowModeEnabled={false}
                setIsFollowModeEnabled={vi.fn()}
                isRunning={false}
              />
            }
          />
        </Routes>
      </MemoryRouter>
    </SWRConfig>
  );
}

function sortedPages(dataRequests: IDataRequest[]) {
  return [...dataRequests].sort((a, b) => Number(a.page) - Number(b.page));
}

function lineNumberOf(lineText: string) {
  return screen.getByText(lineText).closest('.output-grid-row')?.firstElementChild?.textContent;
}

function revalidateCount() {
  act(() => {
    window.dispatchEvent(new Event('focus'));
  });
}

describe('ActivationInstanceEvents', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterEach(() => server.resetHandlers());
  afterAll(() => server.close());

  it('should render with scroll controls wired to virtualized list', () => {
    serveLogs(0);
    render(eventsElement());

    expect(screen.getByRole('button', { name: 'Scroll first' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Scroll last' })).toBeInTheDocument();
  });

  it('fetches every line in a single data request when count <= page size', async () => {
    const { dataRequests } = serveLogs(1234);
    render(eventsElement());

    expect(await screen.findByText('line 1')).toBeInTheDocument();
    expect(lineNumberOf('line 1')).toBe('1');
    expect(dataRequests).toEqual([{ page: '1', pageSize: String(LOG_PAGE_SIZE), log: null }]);
  });

  it('fetches the last and previous pages in parallel when the last page is partial', async () => {
    let inFlight = 0;
    let bothInFlight = false;
    let releaseResponses: () => void = () => undefined;
    const bothRequested = new Promise<void>((resolve) => (releaseResponses = resolve));
    const { dataRequests } = serveLogs(12000, {
      beforeDataResponse: async () => {
        inFlight++;
        if (inFlight === 2) {
          bothInFlight = true;
          releaseResponses();
        }
        // Sequential fetching never issues the second request while the first is held.
        await Promise.race([bothRequested, new Promise((r) => setTimeout(r, 500))]);
        inFlight--;
      },
    });
    render(eventsElement());

    expect(await screen.findByText('line 5001', {}, { timeout: 3000 })).toBeInTheDocument();
    expect(sortedPages(dataRequests)).toEqual([
      { page: '2', pageSize: String(LOG_PAGE_SIZE), log: null },
      { page: '3', pageSize: String(LOG_PAGE_SIZE), log: null },
    ]);
    expect(bothInFlight).toBe(true);
  });

  it('numbers lines by their real position, not their index in the loaded pages', async () => {
    serveLogs(12000);
    render(eventsElement());

    expect(await screen.findByText('line 5001')).toBeInTheDocument();
    expect(lineNumberOf('line 5001')).toBe('5001');
    expect(screen.queryByText('line 1')).not.toBeInTheDocument();

    const scrollContainer = screen.getByText('line 5001').closest('pre')?.parentElement;
    if (!scrollContainer) throw new Error('scroll container not found');
    Object.defineProperty(scrollContainer, 'scrollTop', { configurable: true, value: 7000 * 24 });
    fireEvent.scroll(scrollContainer);

    expect(await screen.findByText('line 12000')).toBeInTheDocument();
    expect(lineNumberOf('line 12000')).toBe('12000');
  });

  it('fetches only the last page when it is full', async () => {
    const { dataRequests } = serveLogs(10000);
    render(eventsElement());

    expect(await screen.findByText('line 5001')).toBeInTheDocument();
    expect(dataRequests).toEqual([{ page: '2', pageSize: String(LOG_PAGE_SIZE), log: null }]);
  });

  it('applies toolbar filters to both the count and the data requests', async () => {
    const { dataRequests, countRequests } = serveLogs(12000);
    render(eventsElement({ log: ['error'] }));

    expect(await screen.findByText('line 5001')).toBeInTheDocument();
    expect(countRequests.map((query) => query.get('log'))).toEqual(['error']);
    expect(sortedPages(dataRequests)).toEqual([
      { page: '2', pageSize: String(LOG_PAGE_SIZE), log: 'error' },
      { page: '3', pageSize: String(LOG_PAGE_SIZE), log: 'error' },
    ]);
  });

  it('ignores a superseded run whose response arrives after the newer run', async () => {
    let releaseUnfiltered: () => void = () => undefined;
    const unfilteredHeld = new Promise<void>((resolve) => (releaseUnfiltered = resolve));
    let unfilteredRequested = false;
    server.use(
      http.get(logsUrl, async ({ request }) => {
        const query = new URL(request.url).searchParams;
        const filtered = query.get('log') === 'error';
        if (query.get('page_size') === '1') {
          return HttpResponse.json({ count: 3, results: [] });
        }
        if (!filtered) {
          unfilteredRequested = true;
          await unfilteredHeld;
        }
        return HttpResponse.json({
          count: 3,
          results: logRows(3, 1, LOG_PAGE_SIZE, filtered ? 'error line' : 'line'),
        });
      })
    );
    const { rerender } = render(eventsElement());
    await waitFor(() => expect(unfilteredRequested).toBe(true));

    rerender(eventsElement({ log: ['error'] }));
    expect(await screen.findByText('error line 1')).toBeInTheDocument();

    await act(async () => {
      releaseUnfiltered();
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(screen.getByText('error line 1')).toBeInTheDocument();
    expect(screen.queryByText('line 1')).not.toBeInTheDocument();
  });

  it('clears rows on a 404 page and reloads on the next count change', async () => {
    serveLogs(1000);
    render(eventsElement());
    expect(await screen.findByText('line 1')).toBeInTheDocument();

    // Count says 12000 but a purge left fewer rows, so the requested pages are past the end.
    server.use(
      http.get(logsUrl, ({ request }) => {
        const query = new URL(request.url).searchParams;
        if (query.get('page_size') === '1') {
          return HttpResponse.json({ count: 12000, results: [] });
        }
        return HttpResponse.json({ detail: 'Invalid page.' }, { status: 404 });
      })
    );
    revalidateCount();
    await waitFor(() => expect(screen.queryByText('line 1')).not.toBeInTheDocument());

    serveLogs(12500);
    revalidateCount();
    expect(await screen.findByText('line 5001')).toBeInTheDocument();
    expect(lineNumberOf('line 5001')).toBe('5001');
  });
});
