import { render, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReadyState } from 'react-use-websocket';
import { WebSocketProvider, useAwxWebSocketSubscription } from './useAwxWebSocket';

const sendMessage = vi.fn();
let readyState = ReadyState.UNINSTANTIATED;
let lastJsonMessage: unknown = null;
let csrfToken: string | null = 'csrf-token';
const webSocketUrls: Array<string | null> = [];
let shouldReconnect: (() => boolean) | undefined;

vi.mock('react-use-websocket', async () => {
  const actual = await vi.importActual<typeof import('react-use-websocket')>('react-use-websocket');
  return {
    ...actual,
    default: (url: string | null, options?: { shouldReconnect?: () => boolean }) => {
      webSocketUrls.push(url);
      shouldReconnect = options?.shouldReconnect;
      return {
        sendMessage,
        sendJsonMessage: vi.fn(),
        lastMessage: null,
        lastJsonMessage,
        readyState,
        getWebSocket: () => null,
      };
    },
  };
});

vi.mock('@ansible/common-ui/crud/cookie', () => ({
  getCookie: () => csrfToken,
}));

function SubscriptionProbe({
  onMessage,
  fallback,
  events = { jobs: ['status_changed'] },
}: {
  onMessage: (message: unknown) => void;
  fallback?: () => () => void;
  events?: { [group: string]: string[] | number[] };
}) {
  useAwxWebSocketSubscription(events, onMessage, fallback);
  return null;
}

describe('useAwxWebSocket', () => {
  beforeEach(() => {
    sendMessage.mockClear();
    webSocketUrls.length = 0;
    readyState = ReadyState.UNINSTANTIATED;
    lastJsonMessage = null;
    csrfToken = 'csrf-token';
    shouldReconnect = undefined;
    process.env.AWX_WEBSOCKET_PREFIX = '/websocket/';
  });

  afterEach(() => {
    vi.clearAllTimers();
  });

  it('WebSocketProvider sends subscription payload when socket is open', async () => {
    readyState = ReadyState.OPEN;
    render(
      <WebSocketProvider>
        <SubscriptionProbe onMessage={vi.fn()} />
      </WebSocketProvider>
    );

    await waitFor(() => {
      expect(sendMessage).toHaveBeenCalled();
    });
    const payload = JSON.parse(sendMessage.mock.calls.at(-1)?.[0] as string) as {
      xrftoken: string;
      groups: { jobs: string[] };
    };
    expect(payload.xrftoken).toBe('csrf-token');
    expect(payload.groups.jobs).toContain('status_changed');
  });

  it.each([
    { protocol: 'http:', expected: 'ws://example.test/websocket/' },
    { protocol: 'https:', expected: 'wss://example.test/websocket/' },
  ])('builds the WebSocket URL for $protocol pages', async ({ protocol, expected }) => {
    const locationDescriptor = Object.getOwnPropertyDescriptor(window, 'location');
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { protocol, host: 'example.test' },
    });

    try {
      render(<WebSocketProvider />);
      await waitFor(() => expect(webSocketUrls.at(-1)).toBe(expected));
    } finally {
      if (locationDescriptor) {
        Object.defineProperty(window, 'location', locationDescriptor);
      }
    }
  });

  it('reconnects after the websocket closes', () => {
    render(<WebSocketProvider />);

    expect(shouldReconnect?.()).toBe(true);
  });

  it('does not send a subscription payload when the CSRF cookie is missing', () => {
    readyState = ReadyState.OPEN;
    csrfToken = null;

    render(
      <WebSocketProvider>
        <SubscriptionProbe onMessage={vi.fn()} />
      </WebSocketProvider>
    );

    expect(sendMessage).not.toHaveBeenCalled();
  });

  it('uses the inert websocket context defaults outside a provider', () => {
    const onMessage = vi.fn();
    const { result } = renderHook(() =>
      useAwxWebSocketSubscription({ jobs: ['status_changed'] }, onMessage)
    );

    expect(result.current.readyState).toBe(ReadyState.UNINSTANTIATED);
    expect(result.current.lastMessage).toBeNull();
    expect(result.current.sendMessage('ignored')).toBeNull();
    expect(onMessage).toHaveBeenCalledWith(null);
  });

  it('useAwxWebSocketSubscription invokes onMessage for json messages', async () => {
    readyState = ReadyState.OPEN;
    const onMessage = vi.fn();
    lastJsonMessage = { group: 'jobs', message: 'update' };

    render(
      <WebSocketProvider>
        <SubscriptionProbe onMessage={onMessage} />
      </WebSocketProvider>
    );

    await waitFor(() => {
      expect(onMessage).toHaveBeenCalledWith({ group: 'jobs', message: 'update' });
    });
  });

  it('useAwxWebSocketSubscription calls fallback when not connected', () => {
    vi.useFakeTimers();
    readyState = ReadyState.UNINSTANTIATED;
    const stopFallback = vi.fn();
    const fallback = vi.fn(() => stopFallback);

    const { unmount } = render(
      <WebSocketProvider>
        <SubscriptionProbe onMessage={vi.fn()} fallback={fallback} />
      </WebSocketProvider>
    );

    vi.advanceTimersByTime(5000);
    expect(fallback).toHaveBeenCalled();

    unmount();
    expect(stopFallback).toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('useAwxWebSocketSubscription returns websocket helpers', () => {
    readyState = ReadyState.OPEN;
    const { result } = renderHook(
      () => useAwxWebSocketSubscription({ jobs: ['status_changed'] }, vi.fn()),
      { wrapper: WebSocketProvider }
    );
    expect(result.current.sendMessage).toBeDefined();
    expect(result.current.readyState).toBe(ReadyState.OPEN);
  });

  it('cleans up subscriptions on unmount', async () => {
    readyState = ReadyState.OPEN;
    const { unmount } = render(
      <WebSocketProvider>
        <SubscriptionProbe onMessage={vi.fn()} />
      </WebSocketProvider>
    );

    await waitFor(() => {
      expect(sendMessage).toHaveBeenCalled();
    });

    sendMessage.mockClear();
    unmount();

    render(
      <WebSocketProvider>
        <SubscriptionProbe onMessage={vi.fn()} />
      </WebSocketProvider>
    );

    await waitFor(() => {
      expect(sendMessage).toHaveBeenCalled();
    });
  });

  it('keeps shared subscription counts until each consumer unmounts', async () => {
    readyState = ReadyState.OPEN;
    const { rerender } = render(
      <WebSocketProvider>
        <SubscriptionProbe key="first" onMessage={vi.fn()} />
        <SubscriptionProbe key="second" onMessage={vi.fn()} />
        <SubscriptionProbe
          key="other-event"
          onMessage={vi.fn()}
          events={{ jobs: ['other_event'] }}
        />
      </WebSocketProvider>
    );
    const lastGroups = () =>
      (
        JSON.parse(sendMessage.mock.calls.at(-1)?.[0] as string) as {
          groups: { jobs: string[] };
        }
      ).groups;

    await waitFor(() => expect(sendMessage).toHaveBeenCalled());
    sendMessage.mockClear();

    rerender(
      <WebSocketProvider>
        <SubscriptionProbe key="second" onMessage={vi.fn()} />
        <SubscriptionProbe
          key="other-event"
          onMessage={vi.fn()}
          events={{ jobs: ['other_event'] }}
        />
      </WebSocketProvider>
    );
    await waitFor(() => expect(sendMessage).toHaveBeenCalled());
    expect(lastGroups().jobs).toContain('status_changed');
    expect(lastGroups().jobs).toContain('other_event');
    sendMessage.mockClear();

    rerender(
      <WebSocketProvider>
        <SubscriptionProbe
          key="other-event"
          onMessage={vi.fn()}
          events={{ jobs: ['other_event'] }}
        />
      </WebSocketProvider>
    );
    await waitFor(() => expect(sendMessage).toHaveBeenCalled());
    expect(lastGroups().jobs).toEqual(['other_event']);
    sendMessage.mockClear();

    rerender(<WebSocketProvider />);
    await waitFor(() => expect(sendMessage).toHaveBeenCalled());
    expect(lastGroups()).toEqual({});
  });
});
