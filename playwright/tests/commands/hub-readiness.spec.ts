import { expect, test as base } from '@playwright/test';
import { createServer } from 'node:http';
import { waitForHubReady } from '../../commands/hub/waitForHubReady';

interface StubHub {
  requests: string[];
  respondWith: (statuses: number[]) => void;
  wait: (timeout?: number) => Promise<void>;
}

const test = base.extend<{ hub: StubHub }>({
  hub: async ({ request }, runTest) => {
    const requests: string[] = [];
    let statuses = [200];
    const server = createServer((incoming, response) => {
      requests.push(incoming.method ?? '');
      const status = statuses.length > 1 ? statuses.shift()! : statuses[0];
      if (status === 0) {
        incoming.socket.destroy();
        return;
      }
      response.writeHead(status, { 'Content-Type': 'text/plain' });
      response.end(status === 503 ? 'no healthy upstream' : '{}');
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Missing stub Hub address');

    try {
      await runTest({
        requests,
        respondWith: (next) => {
          statuses = [...next];
        },
        wait: (timeout = 2000) =>
          waitForHubReady(request, `http://127.0.0.1:${address.port}/namespaces`, { timeout }),
      });
    } finally {
      server.closeAllConnections();
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve()))
      );
    }
  },
});

test.describe('Hub API readiness', () => {
  test(
    'should wait for a transient 503 to recover using read-only requests',
    { tag: ['@mock'] },
    async ({ hub }) => {
      hub.respondWith([503, 503, 200]);
      await hub.wait();
      expect(hub.requests).toEqual(['GET', 'GET', 'GET']);
    }
  );

  test('should fail when Hub remains unavailable', { tag: ['@mock'] }, async ({ hub }) => {
    hub.respondWith([503]);
    await expect(hub.wait(250)).rejects.toThrow('HTTP 503');
    expect(hub.requests.length).toBeGreaterThan(0);
    expect(hub.requests.every((method) => method === 'GET')).toBe(true);
  });

  for (const status of [401, 403, 500]) {
    test(`should fail immediately on HTTP ${status}`, { tag: ['@mock'] }, async ({ hub }) => {
      hub.respondWith([status]);
      await expect(hub.wait()).rejects.toThrow(`HTTP ${status}`);
      expect(hub.requests).toEqual(['GET']);
    });
  }

  test(
    'should preserve transport failures without retrying them',
    { tag: ['@mock'] },
    async ({ hub }) => {
      hub.respondWith([0]);
      await expect(hub.wait()).rejects.toThrow();
      expect(hub.requests).toEqual(['GET']);
    }
  );
});
