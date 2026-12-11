import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EdaRulebookActivation } from '../../interfaces/EdaRulebookActivation';
import { StatusEnum } from '../../interfaces/generated/eda-api';
import { EdaRoute } from '../../main/EdaRoutes';
import { useRulebookActivationPageHandlers } from './useRulebookActivationPageHandlers';

type OnComplete = (items: EdaRulebookActivation[]) => void;

const { mocks, actionHook } = vi.hoisted(() => {
  const mocks = {
    callbacks: {} as Record<string, (items: unknown[]) => void>,
    actions: {} as Record<string, ReturnType<typeof vi.fn>>,
    navigate: vi.fn(),
    addAlert: vi.fn(),
    post: vi.fn(),
  };
  // each action hook records its completion callback and returns a spy action
  const actionHook = (name: string) => (onComplete?: (items: unknown[]) => void) => {
    if (onComplete) mocks.callbacks[name] = onComplete;
    mocks.actions[name] ??= vi.fn();
    return mocks.actions[name];
  };
  return { mocks, actionHook };
});

vi.mock('./useControlRulebookActivations', () => ({
  useDisableRulebookActivations: actionHook('disable'),
  useDisableRulebookActivationsWithWarning: actionHook('disableWithWarning'),
  useEnableRulebookActivationsWithWarning: actionHook('enableWithWarning'),
  useRestartRulebookActivations: actionHook('restart'),
  useRestartRulebookActivationsWithWarning: actionHook('restartWithWarning'),
}));
vi.mock('./useDeleteRulebookActivations', () => ({
  useDeleteRulebookActivations: actionHook('delete'),
  useDeleteRulebookActivationsWithWarning: actionHook('deleteWithWarning'),
}));
vi.mock('./useCopyRulebookactivation', () => ({ useCopyRulebookActivation: actionHook('copy') }));
vi.mock('./useDeleteLogs', () => ({ useDeleteLogs: actionHook('deleteLogs') }));
vi.mock('../../common/useEdaActiveUser', () => ({
  useEdaActiveUser: () => ({ activeEdaUser: { is_superuser: true } }),
}));
vi.mock('../../common/edaErrorAdapter', () => ({
  useEdaErrorMessageParser: () => () => ({ parsedErrors: [{ message: 'boom' }] }),
}));
vi.mock('@ansible/common-ui/crud/Data', () => ({ postRequest: mocks.post }));
vi.mock('@ansible/ansible-ui-framework', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@ansible/ansible-ui-framework')>()),
  usePageNavigate: () => mocks.navigate,
  usePageAlertToaster: () => ({ addAlert: mocks.addAlert }),
}));

const activation = (overrides: Partial<EdaRulebookActivation> = {}) =>
  ({
    id: 1,
    name: 'Watcher',
    is_enabled: true,
    status: StatusEnum.Running,
    ...overrides,
  }) as EdaRulebookActivation;

function setup() {
  const refresh = vi.fn();
  const { result } = renderHook(() => useRulebookActivationPageHandlers(refresh));
  return { refresh, result };
}

describe('useRulebookActivationPageHandlers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.post.mockResolvedValue(undefined);
  });

  it('refreshes after disable or restart only when something changed', () => {
    const { refresh } = setup();
    for (const name of ['disable', 'disableWithWarning', 'restart']) {
      const onComplete = mocks.callbacks[name] as OnComplete;
      onComplete([]);
      expect(refresh).not.toHaveBeenCalled();
      onComplete([activation()]);
      expect(refresh).toHaveBeenCalledTimes(1);
      refresh.mockClear();
    }
  });

  it('returns to the activation list after a delete only when something was deleted', () => {
    setup();
    for (const name of ['delete', 'deleteWithWarning']) {
      const onComplete = mocks.callbacks[name] as OnComplete;
      onComplete([]);
      expect(mocks.navigate).not.toHaveBeenCalled();
      onComplete([activation()]);
      expect(mocks.navigate).toHaveBeenCalledWith(EdaRoute.RulebookActivations);
      mocks.navigate.mockClear();
    }
  });

  it('enables an activation, reports success and refreshes', async () => {
    const { refresh, result } = setup();
    act(() => result.current.handleToggleActivation(activation({ is_enabled: false }), true));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(mocks.post).toHaveBeenCalledWith(
      expect.stringContaining('/activations/1/enable/'),
      undefined
    );
    expect(mocks.addAlert).toHaveBeenCalledWith(expect.objectContaining({ variant: 'success' }));
  });

  it('reports a failed enable', async () => {
    mocks.post.mockRejectedValue(new Error('nope'));
    const { result } = setup();
    act(() => result.current.handleToggleActivation(activation({ is_enabled: false }), true));
    await waitFor(() =>
      expect(mocks.addAlert).toHaveBeenCalledWith(
        expect.objectContaining({ variant: 'danger', title: 'Failed to enable Watcher' })
      )
    );
  });

  it('hands a disabled copy to the warning dialog instead of enabling it directly', () => {
    const { result } = setup();
    const copy = activation({ is_enabled: false, name: 'Watcher @ 10:00:00' });
    act(() => result.current.handleToggleActivation(copy, true));
    expect(mocks.actions.enableWithWarning).toHaveBeenCalledWith([copy]);
    expect(mocks.post).not.toHaveBeenCalled();
  });

  it('uses the warning flows when workers are offline', async () => {
    const { result } = setup();
    const offline = activation({ status: StatusEnum.WorkersOffline });
    act(() => result.current.handleToggleActivation(offline, false));
    await act(() => result.current.restartRulebookActivation(offline));
    act(() => result.current.deleteRulebookActivations(offline));
    expect(mocks.actions.disableWithWarning).toHaveBeenCalledWith([offline]);
    expect(mocks.actions.restartWithWarning).toHaveBeenCalledWith([offline]);
    expect(mocks.actions.deleteWithWarning).toHaveBeenCalledWith([offline]);
  });

  it('uses the direct flows otherwise and exposes the superuser flag', async () => {
    const { result } = setup();
    const running = activation();
    act(() => result.current.handleToggleActivation(running, false));
    await act(() => result.current.restartRulebookActivation(running));
    act(() => result.current.deleteRulebookActivations(running));
    expect(mocks.actions.disable).toHaveBeenCalledWith([running]);
    expect(mocks.actions.restart).toHaveBeenCalledWith([running]);
    expect(mocks.actions.delete).toHaveBeenCalledWith([running]);
    expect(result.current.isSuperuser).toBe(true);
  });
});
