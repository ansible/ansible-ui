/* eslint-disable i18next/no-literal-string */
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useContext, useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  PageAlertToasterProvider,
  PageAlertToasterContext,
  errorToAlertProps,
  usePageAlertToaster,
} from './PageAlertToaster';

function TestConsumer(props: { onClearAll?: () => void } = {}) {
  const toaster = useContext(PageAlertToasterContext);
  const sharedAlertRef = useRef({ title: 'Mutable Alert', variant: 'success' as const });
  const alert = { title: 'Test Alert', variant: 'success' as const };
  return (
    <div>
      <button type="button" onClick={() => toaster.addAlert(alert)}>
        Add
      </button>
      <button
        type="button"
        onClick={() =>
          toaster.addAlert({ title: 'Danger Alert', variant: 'danger', timeout: 7000 })
        }
      >
        Add Danger
      </button>
      <button
        type="button"
        onClick={() => toaster.addAlert({ title: 'Fresh Alert', variant: 'success' })}
      >
        Add Fresh
      </button>
      <button
        type="button"
        onClick={() => toaster.addAlert({ title: 'Timed Alert', variant: 'info' })}
      >
        Add Timed Fresh
      </button>
      <button type="button" onClick={() => toaster.replaceAlert(alert, { title: 'Replaced' })}>
        Replace Existing
      </button>
      <button
        type="button"
        onClick={() =>
          toaster.replaceAlert(
            { title: 'Timed Alert', variant: 'info', timeout: 5000 },
            { title: 'Timed Replaced', variant: 'warning' }
          )
        }
      >
        Replace Timed
      </button>
      <button
        type="button"
        onClick={() => toaster.addAlert({ title: 'Timed Alert', variant: 'info', timeout: 5000 })}
      >
        Add Timed For Replace
      </button>
      <button
        type="button"
        onClick={() => toaster.removeAlert({ title: 'Timed Alert', variant: 'info' })}
      >
        Remove Timed Fresh
      </button>
      <button
        type="button"
        onClick={() => toaster.removeAlert({ title: 'Missing Alert', variant: 'info' })}
      >
        Remove Missing
      </button>
      <button
        type="button"
        onClick={() => toaster.addAlert({ title: 'Timed Alert', variant: 'info', timeout: 1000 })}
      >
        Add Timed
      </button>
      <button type="button" onClick={() => toaster.addAlert(sharedAlertRef.current)}>
        Add Shared Ref
      </button>
      <button
        type="button"
        onClick={() => {
          sharedAlertRef.current.title = 'Updated Mutable Alert';
          toaster.addAlert(sharedAlertRef.current);
        }}
      >
        Update Shared Ref
      </button>
      <button
        type="button"
        onClick={() =>
          toaster.addAlert({ title: 'Replace Me', variant: 'warning', id: 'rep-target' })
        }
      >
        Add Replace Target
      </button>
      <button
        type="button"
        onClick={() =>
          toaster.replaceAlert(
            { title: 'Replace Me', variant: 'warning', id: 'rep-target' },
            { title: 'Replaced', variant: 'success', id: 'rep-target' }
          )
        }
      >
        Replace Target
      </button>
      <button
        type="button"
        onClick={() => toaster.addAlert({ title: 'Gone', variant: 'info', id: 'old-rep' })}
      >
        Add Old For Replace Timeout
      </button>
      <button
        type="button"
        onClick={() =>
          toaster.replaceAlert(
            { title: 'Gone', variant: 'info', id: 'old-rep' },
            { title: 'With Timeout', variant: 'info', id: 'new-rep', timeout: 500 }
          )
        }
      >
        Replace With Timeout
      </button>
      <button
        type="button"
        onClick={() => {
          toaster.removeAlerts();
          props.onClearAll?.();
        }}
      >
        Clear All
      </button>
      <button type="button" onClick={() => toaster.removeAlerts((a) => a.variant === 'danger')}>
        Keep Danger
      </button>
      <button type="button" onClick={() => toaster.removeAlerts((a) => a.variant !== 'danger')}>
        Keep Non-danger
      </button>
      <button
        type="button"
        onClick={() => {
          const alert = { title: 'Closable', variant: 'info' as const };
          toaster.addAlert(alert);
          toaster.removeAlert(alert);
        }}
      >
        Add And Remove By Ref
      </button>
      <button
        type="button"
        onClick={() =>
          toaster.replaceAlert(
            { title: 'Never Added', variant: 'warning' },
            { title: 'Should Not Appear', variant: 'info' }
          )
        }
      >
        Replace Missing
      </button>
    </div>
  );
}

function HookConsumer() {
  const toaster = usePageAlertToaster();
  return (
    <button type="button" onClick={() => toaster.addAlert({ title: 'From Hook', variant: 'info' })}>
      Add Via Hook
    </button>
  );
}

function DefaultContextConsumer() {
  const toaster = usePageAlertToaster();
  return (
    <button
      type="button"
      onClick={() => {
        toaster.addAlert({ title: 'noop' });
        toaster.removeAlert({ title: 'noop' });
        toaster.replaceAlert({ title: 'a' }, { title: 'b' });
        toaster.removeAlerts();
        toaster.removeAlerts(() => true);
      }}
    >
      Invoke Default Context
    </button>
  );
}

describe('PageAlertToaster', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  describe('errorToAlertProps', () => {
    it('should convert Error instance to alert props', () => {
      const result = errorToAlertProps(new Error('Something failed'));
      expect(result).toEqual({
        title: 'Something failed',
        variant: 'danger',
        timeout: 2000,
      });
    });

    it('should handle non-Error values', () => {
      const result = errorToAlertProps('string error');
      expect(result).toEqual({
        title: 'Unknown',
        variant: 'danger',
        timeout: 2000,
      });
    });

    it('should handle null/undefined', () => {
      const result = errorToAlertProps(null);
      expect(result.variant).toBe('danger');
    });
  });

  describe('PageAlertToasterProvider', () => {
    it('should render children', () => {
      render(
        <PageAlertToasterProvider>
          <div>Child Content</div>
        </PageAlertToasterProvider>
      );
      expect(screen.getByText('Child Content')).toBeInTheDocument();
    });

    it('should add an alert', async () => {
      const user = userEvent.setup();
      render(
        <PageAlertToasterProvider>
          <TestConsumer />
        </PageAlertToasterProvider>
      );

      await user.click(screen.getByRole('button', { name: 'Add' }));
      expect(screen.getByText('Test Alert')).toBeInTheDocument();
    });

    it('should remove timed alerts after their timeout', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      const user = userEvent.setup();
      render(
        <PageAlertToasterProvider>
          <TestConsumer />
        </PageAlertToasterProvider>
      );

      await user.click(screen.getByRole('button', { name: 'Add Timed' }));
      expect(screen.getByText('Timed Alert')).toBeInTheDocument();

      await act(() => {
        vi.advanceTimersByTime(1000);
        return Promise.resolve();
      });
      expect(screen.queryByText('Timed Alert')).not.toBeInTheDocument();
    });

    it('should replace timed alerts when replaceAlert uses the original timed props', async () => {
      const setTimeoutSpy = vi.spyOn(globalThis, 'setTimeout');
      const clearTimeoutSpy = vi.spyOn(globalThis, 'clearTimeout');
      const user = userEvent.setup();
      render(
        <PageAlertToasterProvider>
          <TestConsumer />
        </PageAlertToasterProvider>
      );

      await user.click(screen.getByRole('button', { name: 'Add Timed For Replace' }));
      const timeoutIndex = setTimeoutSpy.mock.calls.findIndex(([, delay]) => delay === 5000);
      const alertTimeoutId = setTimeoutSpy.mock.results[timeoutIndex]?.value as
        | ReturnType<typeof setTimeout>
        | undefined;
      await user.click(screen.getByRole('button', { name: 'Replace Timed' }));

      expect(screen.getByText('Timed Replaced')).toBeInTheDocument();
      expect(screen.queryByText('Timed Alert')).not.toBeInTheDocument();
      expect(alertTimeoutId).toBeDefined();
      expect(clearTimeoutSpy).toHaveBeenCalledWith(alertTimeoutId);
    });

    it('should clear a timer when an equivalent alert is added without a timeout', async () => {
      const setTimeoutSpy = vi.spyOn(globalThis, 'setTimeout');
      const clearTimeoutSpy = vi.spyOn(globalThis, 'clearTimeout');
      const user = userEvent.setup();
      render(
        <PageAlertToasterProvider>
          <TestConsumer />
        </PageAlertToasterProvider>
      );

      await user.click(screen.getByRole('button', { name: 'Add Timed For Replace' }));
      const timeoutIndex = setTimeoutSpy.mock.calls.findIndex(([, delay]) => delay === 5000);
      const alertTimeoutId = setTimeoutSpy.mock.results[timeoutIndex]?.value as
        | ReturnType<typeof setTimeout>
        | undefined;
      await user.click(screen.getByRole('button', { name: 'Add Timed Fresh' }));

      expect(alertTimeoutId).toBeDefined();
      expect(clearTimeoutSpy).toHaveBeenCalledWith(alertTimeoutId);
      expect(screen.getByText('Timed Alert')).toBeInTheDocument();
    });

    it('should ignore an already queued timeout after an equivalent timed alert is refreshed', async () => {
      const setTimeoutSpy = vi.spyOn(globalThis, 'setTimeout');
      const clearTimeoutSpy = vi.spyOn(globalThis, 'clearTimeout');
      const user = userEvent.setup({ delay: null });
      render(
        <PageAlertToasterProvider>
          <TestConsumer />
        </PageAlertToasterProvider>
      );

      await user.click(screen.getByRole('button', { name: 'Add Timed For Replace' }));
      const staleTimerIndex = setTimeoutSpy.mock.calls.findIndex(([, delay]) => delay === 5000);
      const staleTimerId = setTimeoutSpy.mock.results[staleTimerIndex]?.value as
        | ReturnType<typeof setTimeout>
        | undefined;
      const staleTimerCallback = setTimeoutSpy.mock.calls[staleTimerIndex]?.[0];
      const previousTimerCount = setTimeoutSpy.mock.calls.length;

      await user.click(screen.getByRole('button', { name: 'Add Timed For Replace' }));
      const refreshedTimerIndex = setTimeoutSpy.mock.calls.findIndex(
        ([, delay], index) => index >= previousTimerCount && delay === 5000
      );
      const refreshedTimerId = setTimeoutSpy.mock.results[refreshedTimerIndex]?.value as
        | ReturnType<typeof setTimeout>
        | undefined;

      expect(staleTimerId).toBeDefined();
      expect(refreshedTimerId).toBeDefined();
      expect(refreshedTimerId).not.toBe(staleTimerId);
      expect(clearTimeoutSpy).toHaveBeenCalledWith(staleTimerId);
      expect(typeof staleTimerCallback).toBe('function');

      act(() => (staleTimerCallback as () => void)());

      expect(screen.getByText('Timed Alert')).toBeInTheDocument();
      expect(clearTimeoutSpy).not.toHaveBeenCalledWith(refreshedTimerId);
    });

    it('should remove a timed alert when removeAlert receives fresh props', async () => {
      const setTimeoutSpy = vi.spyOn(globalThis, 'setTimeout');
      const clearTimeoutSpy = vi.spyOn(globalThis, 'clearTimeout');
      const user = userEvent.setup();
      render(
        <PageAlertToasterProvider>
          <TestConsumer />
        </PageAlertToasterProvider>
      );

      await user.click(screen.getByRole('button', { name: 'Add Timed For Replace' }));
      const timeoutIndex = setTimeoutSpy.mock.calls.findIndex(([, delay]) => delay === 5000);
      const alertTimeoutId = setTimeoutSpy.mock.results[timeoutIndex]?.value as
        | ReturnType<typeof setTimeout>
        | undefined;

      await user.click(screen.getByRole('button', { name: 'Remove Timed Fresh' }));

      expect(screen.queryByText('Timed Alert')).not.toBeInTheDocument();
      expect(alertTimeoutId).toBeDefined();
      expect(clearTimeoutSpy).toHaveBeenCalledWith(alertTimeoutId);
    });

    it('should keep a timed alert when removeAlert does not match it', async () => {
      const setTimeoutSpy = vi.spyOn(globalThis, 'setTimeout');
      const clearTimeoutSpy = vi.spyOn(globalThis, 'clearTimeout');
      const user = userEvent.setup();
      render(
        <PageAlertToasterProvider>
          <TestConsumer />
        </PageAlertToasterProvider>
      );

      await user.click(screen.getByRole('button', { name: 'Add Timed For Replace' }));
      const timeoutIndex = setTimeoutSpy.mock.calls.findIndex(([, delay]) => delay === 5000);
      const alertTimeoutId = setTimeoutSpy.mock.results[timeoutIndex]?.value as
        | ReturnType<typeof setTimeout>
        | undefined;
      await user.click(screen.getByRole('button', { name: 'Remove Missing' }));

      expect(alertTimeoutId).toBeDefined();
      expect(clearTimeoutSpy).not.toHaveBeenCalledWith(alertTimeoutId);
      expect(screen.getByText('Timed Alert')).toBeInTheDocument();
    });

    it('should clear auto-dismiss timers when alerts are dismissed early', async () => {
      const setTimeoutSpy = vi.spyOn(globalThis, 'setTimeout');
      const clearTimeoutSpy = vi.spyOn(globalThis, 'clearTimeout');
      const user = userEvent.setup();
      const alertTimeoutId: { current: ReturnType<typeof setTimeout> | undefined } = {
        current: undefined,
      };
      let clearCallsAtClear = 0;
      let timerWasClearedBeforeStateUpdate = false;
      render(
        <PageAlertToasterProvider>
          <TestConsumer
            onClearAll={() => {
              clearCallsAtClear = clearTimeoutSpy.mock.calls.length;
              timerWasClearedBeforeStateUpdate = clearTimeoutSpy.mock.calls.some(
                ([timeoutId]) => timeoutId === alertTimeoutId.current
              );
            }}
          />
        </PageAlertToasterProvider>
      );

      await user.click(screen.getByRole('button', { name: 'Add Timed For Replace' }));
      const timeoutIndex = setTimeoutSpy.mock.calls.findIndex(([, delay]) => delay === 5000);
      alertTimeoutId.current = setTimeoutSpy.mock.results[timeoutIndex]?.value as
        | ReturnType<typeof setTimeout>
        | undefined;
      expect(alertTimeoutId.current).toBeDefined();
      await user.click(screen.getByRole('button', { name: 'Clear All' }));

      expect(timerWasClearedBeforeStateUpdate).toBe(true);
      expect(clearCallsAtClear).toBeGreaterThan(0);
      expect(clearTimeoutSpy).toHaveBeenCalledWith(alertTimeoutId.current);
      expect(clearTimeoutSpy).toHaveBeenCalledWith(alertTimeoutId.current);
      expect(screen.queryByText('Timed Alert')).not.toBeInTheDocument();
    });

    it('should clear only timers for alerts removed by a filter', async () => {
      const setTimeoutSpy = vi.spyOn(globalThis, 'setTimeout');
      const clearTimeoutSpy = vi.spyOn(globalThis, 'clearTimeout');
      const user = userEvent.setup();
      render(
        <PageAlertToasterProvider>
          <TestConsumer />
        </PageAlertToasterProvider>
      );

      await user.click(screen.getByRole('button', { name: 'Add Timed For Replace' }));
      await user.click(screen.getByRole('button', { name: 'Add' }));
      await user.click(screen.getByRole('button', { name: 'Add Danger' }));
      const infoTimeoutIndex = setTimeoutSpy.mock.calls.findIndex(([, delay]) => delay === 5000);
      const dangerTimeoutIndex = setTimeoutSpy.mock.calls.findIndex(([, delay]) => delay === 7000);
      const infoTimeoutId = setTimeoutSpy.mock.results[infoTimeoutIndex]?.value as
        | ReturnType<typeof setTimeout>
        | undefined;
      const dangerTimeoutId = setTimeoutSpy.mock.results[dangerTimeoutIndex]?.value as
        | ReturnType<typeof setTimeout>
        | undefined;
      await user.click(screen.getByRole('button', { name: 'Keep Danger' }));

      expect(infoTimeoutId).toBeDefined();
      expect(dangerTimeoutId).toBeDefined();
      expect(clearTimeoutSpy).toHaveBeenCalledWith(infoTimeoutId);
      expect(clearTimeoutSpy).not.toHaveBeenCalledWith(dangerTimeoutId);
      expect(screen.getByText('Danger Alert')).toBeInTheDocument();
      expect(screen.queryByText('Test Alert')).not.toBeInTheDocument();
      expect(screen.queryByText('Timed Alert')).not.toBeInTheDocument();
    });

    it('should clear auto-dismiss timers when the provider unmounts', async () => {
      const setTimeoutSpy = vi.spyOn(globalThis, 'setTimeout');
      const clearTimeoutSpy = vi.spyOn(globalThis, 'clearTimeout');
      const user = userEvent.setup();
      const { unmount } = render(
        <PageAlertToasterProvider>
          <TestConsumer />
        </PageAlertToasterProvider>
      );

      await user.click(screen.getByRole('button', { name: 'Add Timed For Replace' }));
      const timeoutIndex = setTimeoutSpy.mock.calls.findIndex(([, delay]) => delay === 5000);
      const alertTimeoutId = setTimeoutSpy.mock.results[timeoutIndex]?.value as
        | ReturnType<typeof setTimeout>
        | undefined;
      expect(alertTimeoutId).toBeDefined();

      unmount();

      expect(clearTimeoutSpy).toHaveBeenCalledWith(alertTimeoutId);
    });

    it('should replace an alert when the same alert is added again', async () => {
      const user = userEvent.setup();
      render(
        <PageAlertToasterProvider>
          <TestConsumer />
        </PageAlertToasterProvider>
      );

      const addButton = screen.getByRole('button', { name: 'Add' });
      await user.click(addButton);
      await user.click(addButton);

      expect(screen.getAllByText('Test Alert')).toHaveLength(1);
    });

    it('should replace an alert when equivalent fresh props are added again', async () => {
      const user = userEvent.setup();
      render(
        <PageAlertToasterProvider>
          <TestConsumer />
        </PageAlertToasterProvider>
      );

      const addButton = screen.getByRole('button', { name: 'Add Fresh' });
      await user.click(addButton);
      await user.click(addButton);

      expect(screen.getAllByText('Fresh Alert')).toHaveLength(1);
    });

    it('should leave alerts unchanged when replaceAlert cannot find the old alert', async () => {
      const user = userEvent.setup();
      render(
        <PageAlertToasterProvider>
          <TestConsumer />
        </PageAlertToasterProvider>
      );

      await user.click(screen.getByRole('button', { name: 'Replace Existing' }));

      expect(screen.queryByText('Replaced')).not.toBeInTheDocument();
    });

    it('should replace an existing alert through replaceAlert', async () => {
      const user = userEvent.setup();
      render(
        <PageAlertToasterProvider>
          <TestConsumer />
        </PageAlertToasterProvider>
      );

      await user.click(screen.getByRole('button', { name: 'Add' }));
      await user.click(screen.getByRole('button', { name: 'Replace Existing' }));

      expect(screen.getByText('Replaced')).toBeInTheDocument();
      expect(screen.queryByText('Test Alert')).not.toBeInTheDocument();
    });

    it('should remove all alerts', async () => {
      const user = userEvent.setup();
      render(
        <PageAlertToasterProvider>
          <TestConsumer />
        </PageAlertToasterProvider>
      );

      await user.click(screen.getByRole('button', { name: 'Add' }));
      expect(screen.getByText('Test Alert')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Clear All' }));
      expect(screen.queryByText('Test Alert')).not.toBeInTheDocument();
    });

    it('should render alert close buttons', async () => {
      const user = userEvent.setup();
      render(
        <PageAlertToasterProvider>
          <TestConsumer />
        </PageAlertToasterProvider>
      );

      await user.click(screen.getByRole('button', { name: 'Add' }));
      expect(screen.getByText('Test Alert')).toBeInTheDocument();

      const closeButtons = screen.getAllByRole('button', { name: /close/i });
      expect(closeButtons.length).toBeGreaterThan(0);
    });

    it('should remove a timed alert after the timeout elapses', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      const user = userEvent.setup({ delay: null });
      render(
        <PageAlertToasterProvider>
          <TestConsumer />
        </PageAlertToasterProvider>
      );

      await user.click(screen.getByRole('button', { name: 'Add Timed' }));
      expect(screen.getByText('Timed Alert')).toBeInTheDocument();

      await act(async () => {
        await vi.runAllTimersAsync();
      });
      expect(screen.queryByText('Timed Alert')).not.toBeInTheDocument();
    });

    it('should update an alert in place when the same reference is added again', async () => {
      const user = userEvent.setup();
      render(
        <PageAlertToasterProvider>
          <TestConsumer />
        </PageAlertToasterProvider>
      );

      await user.click(screen.getByRole('button', { name: 'Add Shared Ref' }));
      expect(screen.getByText('Mutable Alert')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Update Shared Ref' }));
      expect(screen.queryByText('Mutable Alert')).not.toBeInTheDocument();
      expect(screen.getByText('Updated Mutable Alert')).toBeInTheDocument();
      expect(screen.getAllByText('Updated Mutable Alert')).toHaveLength(1);
    });

    it('should replace an alert matched by serialized props', async () => {
      const user = userEvent.setup();
      render(
        <PageAlertToasterProvider>
          <TestConsumer />
        </PageAlertToasterProvider>
      );

      await user.click(screen.getByRole('button', { name: 'Add Replace Target' }));
      await user.click(screen.getByRole('button', { name: 'Replace Target' }));
      expect(screen.queryByText('Replace Me')).not.toBeInTheDocument();
      expect(screen.getByText('Replaced')).toBeInTheDocument();
    });

    it('should remove a replaced alert after timeout when the replacement included timeout', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      const user = userEvent.setup({ delay: null });
      render(
        <PageAlertToasterProvider>
          <TestConsumer />
        </PageAlertToasterProvider>
      );

      await user.click(screen.getByRole('button', { name: 'Add Old For Replace Timeout' }));
      await user.click(screen.getByRole('button', { name: 'Replace With Timeout' }));
      expect(screen.getByText('With Timeout')).toBeInTheDocument();

      await act(async () => {
        await vi.runAllTimersAsync();
      });
      expect(screen.queryByText('With Timeout')).not.toBeInTheDocument();
    });

    it('should expose toaster API via usePageAlertToaster inside the provider', async () => {
      const user = userEvent.setup();
      render(
        <PageAlertToasterProvider>
          <HookConsumer />
        </PageAlertToasterProvider>
      );

      await user.click(screen.getByRole('button', { name: 'Add Via Hook' }));
      expect(screen.getByText('From Hook')).toBeInTheDocument();
    });

    it('should remove a specific alert by object reference', async () => {
      const user = userEvent.setup();
      render(
        <PageAlertToasterProvider>
          <TestConsumer />
        </PageAlertToasterProvider>
      );

      await user.click(screen.getByRole('button', { name: 'Add And Remove By Ref' }));
      expect(screen.queryByText('Closable')).not.toBeInTheDocument();
    });

    it('should leave alerts unchanged when replaceAlert finds no match', async () => {
      const user = userEvent.setup();
      render(
        <PageAlertToasterProvider>
          <TestConsumer />
        </PageAlertToasterProvider>
      );

      await user.click(screen.getByRole('button', { name: 'Add' }));
      await user.click(screen.getByRole('button', { name: 'Replace Missing' }));
      expect(screen.getByText('Test Alert')).toBeInTheDocument();
      expect(screen.queryByText('Should Not Appear')).not.toBeInTheDocument();
    });

    it('should filter alerts when removeAlerts is called with a predicate', async () => {
      const user = userEvent.setup();
      render(
        <PageAlertToasterProvider>
          <TestConsumer />
        </PageAlertToasterProvider>
      );

      await user.click(screen.getByRole('button', { name: 'Add' }));
      await user.click(screen.getByRole('button', { name: 'Add Danger' }));
      expect(screen.getByText('Test Alert')).toBeInTheDocument();
      expect(screen.getByText('Danger Alert')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Keep Non-danger' }));
      expect(screen.getByText('Test Alert')).toBeInTheDocument();
      expect(screen.queryByText('Danger Alert')).not.toBeInTheDocument();
    });
  });

  describe('default context', () => {
    it('should expose no-op toaster methods outside a provider', async () => {
      const user = userEvent.setup();
      render(<DefaultContextConsumer />);
      await user.click(screen.getByRole('button', { name: 'Invoke Default Context' }));
      expect(screen.queryByTestId('alert-toaster')).not.toBeInTheDocument();
    });
  });
});
