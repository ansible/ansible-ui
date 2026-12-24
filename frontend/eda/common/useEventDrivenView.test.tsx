import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { MemoryRouter } from 'react-router-dom';
import { SWRConfig } from 'swr';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { EdaItemsResponse } from './EdaItemsResponse';
import { edaAPI } from './eda-utils';
import {
  EDA_POLL_INTERVAL_MS,
  edaItemPollInterval,
  edaListPollInterval,
  useEdaView,
} from './useEventDrivenView';

const server = setupServer();

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0, shouldRetryOnError: false }}>
    <MemoryRouter>{children}</MemoryRouter>
  </SWRConfig>
);

describe('useEdaView', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterEach(() => {
    server.resetHandlers();
    vi.useRealTimers();
  });
  afterAll(() => server.close());

  it('should load page items, update an item, and refresh selection', async () => {
    server.use(
      http.get(edaAPI`/event-streams/`, () =>
        HttpResponse.json({
          count: 2,
          results: [
            { id: 1, name: 'one' },
            { id: 2, name: 'two' },
          ],
        })
      )
    );

    const { result } = renderHook(
      () =>
        useEdaView<{ id: number; name: string }>({
          url: edaAPI`/event-streams/`,
          tableColumns: [
            { header: 'Name', sort: 'name', defaultSort: true, cell: (item) => item.name },
          ],
          defaultSelection: [{ id: 1, name: 'one' }],
        }),
      { wrapper }
    );

    await waitFor(() => {
      expect(result.current.pageItems?.map((item) => item.name)).toEqual(['one', 'two']);
    });
    expect(result.current.itemCount).toBe(2);

    act(() => {
      result.current.updateItem({ id: 1, name: 'updated' });
    });
    expect(result.current.pageItems?.[0].name).toBe('updated');

    act(() => {
      result.current.selectItemsAndRefresh([{ id: 2, name: 'two' }]);
      result.current.unselectItemsAndRefresh([{ id: 1, name: 'one' }]);
    });
  });

  it('should ignore updateItem when the item is missing from the page', async () => {
    server.use(
      http.get(edaAPI`/event-streams/`, () =>
        HttpResponse.json({ count: 1, results: [{ id: 1, name: 'one' }] })
      )
    );

    const { result } = renderHook(
      () => useEdaView<{ id: number; name: string }>({ url: edaAPI`/event-streams/` }),
      { wrapper }
    );

    await waitFor(() => {
      expect(result.current.pageItems).toHaveLength(1);
    });
    act(() => {
      result.current.updateItem(undefined as unknown as { id: number; name: string });
      result.current.updateItem({ id: 99, name: 'missing' });
    });
    expect(result.current.pageItems?.[0].name).toBe('one');
  });

  it('should clear a 404 error by resetting to page 1', async () => {
    let page = 1;
    server.use(
      http.get(edaAPI`/event-streams/`, ({ request }) => {
        const url = new URL(request.url);
        page = Number(url.searchParams.get('page') ?? '1');
        if (page > 1) {
          return HttpResponse.json({ detail: 'Not found' }, { status: 404 });
        }
        return HttpResponse.json({ count: 0, results: [] });
      })
    );

    const { result } = renderHook(
      () => useEdaView<{ id: number; name: string }>({ url: edaAPI`/event-streams/` }),
      { wrapper }
    );

    await waitFor(() => {
      expect(result.current.pageItems).toEqual([]);
    });

    act(() => {
      result.current.setPage(2);
    });

    await waitFor(() => {
      expect(result.current.page).toBe(1);
    });
  });

  it('should poll while a listed item is transient and stop once settled', async () => {
    // AAP-103745: EDA views never revalidated, so a project stuck in a
    // transient state (e.g. pending) stayed stale until a full page reload.
    vi.useFakeTimers();
    let fetchCount = 0;
    server.use(
      http.get(edaAPI`/event-streams/`, () => {
        fetchCount++;
        return HttpResponse.json({
          count: 1,
          results: [{ id: 1, state: fetchCount === 1 ? 'pending' : 'completed' }],
        });
      })
    );

    const { result } = renderHook(
      () =>
        useEdaView<{ id: number; state: string }>({
          url: edaAPI`/event-streams/`,
          pollWhile: (item) => item.state === 'pending',
        }),
      { wrapper }
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });
    expect(fetchCount).toBe(1);
    expect(result.current.pageItems?.[0]?.state).toBe('pending');

    // The transient item keeps the view revalidating on the poll interval
    await act(async () => {
      await vi.advanceTimersByTimeAsync(EDA_POLL_INTERVAL_MS);
    });
    expect(fetchCount).toBe(2);
    expect(result.current.pageItems?.[0]?.state).toBe('completed');

    // Once settled the polling stops
    await act(async () => {
      await vi.advanceTimersByTimeAsync(EDA_POLL_INTERVAL_MS * 3);
    });
    expect(fetchCount).toBe(2);
  });

  it('should fetch only once when no pollWhile option is given', async () => {
    let fetchCount = 0;
    server.use(
      http.get(edaAPI`/event-streams/`, () => {
        fetchCount++;
        return HttpResponse.json({
          count: 1,
          results: [{ id: 1, state: 'pending' }],
        });
      })
    );

    const { result } = renderHook(
      () => useEdaView<{ id: number; state: string }>({ url: edaAPI`/event-streams/` }),
      { wrapper }
    );

    await waitFor(() => {
      expect(result.current.pageItems?.[0]?.state).toBe('pending');
    });
    expect(fetchCount).toBe(1);
  });

  it('edaListPollInterval returns the interval while any listed item is transient', () => {
    const interval = edaListPollInterval<{ state: string }>((item) => item.state === 'pending');
    const transient = { count: 2, results: [{ state: 'completed' }, { state: 'pending' }] };
    const settled = { count: 2, results: [{ state: 'completed' }, { state: 'failed' }] };
    expect(interval(transient as EdaItemsResponse<{ state: string }>)).toBe(EDA_POLL_INTERVAL_MS);
    expect(interval(settled as EdaItemsResponse<{ state: string }>)).toBe(0);
    expect(interval({ count: 0, results: [] })).toBe(0);
    expect(interval(undefined)).toBe(0);
  });

  it('edaItemPollInterval returns the interval while the item is transient', () => {
    const interval = edaItemPollInterval<{ state: string }>((item) => item.state === 'pending');
    expect(interval({ state: 'pending' })).toBe(EDA_POLL_INTERVAL_MS);
    expect(interval({ state: 'completed' })).toBe(0);
    expect(interval(undefined)).toBe(0);
  });
});
