import { APIRequestContext, APIResponse, expect } from '@playwright/test';

export async function waitForHubReady(
  request: APIRequestContext,
  url: string,
  { headers, timeout = 60_000 }: { headers?: Record<string, string>; timeout?: number } = {}
): Promise<void> {
  let response: APIResponse | undefined;
  let requestError: Error | undefined;
  try {
    await expect
      .poll(
        async () => {
          await response?.dispose();
          response = undefined;
          try {
            response = await request.get(url, {
              headers,
              timeout: Math.min(timeout, 5_000),
              maxRetries: 0,
            });
          } catch (error) {
            requestError = error instanceof Error ? error : new Error(String(error));
            return true;
          }
          return response.status() !== 503;
        },
        { timeout, message: 'Hub namespace API remained unavailable (HTTP 503)' }
      )
      .toBe(true);

    if (requestError) throw requestError;
    if (response?.status() !== 200) {
      throw new Error(`Hub namespace API readiness returned HTTP ${response?.status()}`);
    }
  } finally {
    await response?.dispose();
  }
}
