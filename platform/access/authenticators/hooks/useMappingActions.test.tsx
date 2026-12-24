import {
  IPageActionButtonSingle,
  IPageActionLink,
  PageActionSelection,
  PageActionType,
} from '@ansible/ansible-ui-framework';
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { AuthenticatorMap, AuthenticatorMapType } from '../../../interfaces/AuthenticatorMap';
import { IPlatformView } from '../../../hooks/usePlatformView';
import { PlatformRoute } from '../../../main/PlatformRoutes';
import {
  useMappingPageActions,
  useMappingRowActions,
  useMappingToolbarActions,
} from './useMappingActions';

const {
  mockPageNavigate,
  mockGetPageUrl,
  mockDeleteMappings,
  mockOpenManageMappingOrder,
  mockUseOptions,
} = vi.hoisted(() => ({
  mockPageNavigate: vi.fn(),
  mockGetPageUrl: vi.fn((route: string) => `/mock/${route}`),
  mockDeleteMappings: vi.fn(),
  mockOpenManageMappingOrder: vi.fn(),
  mockUseOptions: vi.fn((): { data: { actions: Record<string, Record<string, never>> } } => ({
    data: { actions: { POST: {} } },
  })),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('react-router-dom', async (importOriginal) => {
  const mod = await importOriginal<typeof import('react-router-dom')>();
  return {
    ...mod,
    useParams: () => ({ id: '12' }),
  };
});

vi.mock('@ansible/ansible-ui-framework', async () => {
  const actual = await vi.importActual('@ansible/ansible-ui-framework');
  return {
    ...actual,
    useGetPageUrl: () => mockGetPageUrl,
    usePageNavigate: () => mockPageNavigate,
  };
});

vi.mock('./useDeleteMappings', () => ({
  useDeleteMappings: () => mockDeleteMappings,
}));

vi.mock('./useManageMappings', () => ({
  useManageMappings: () => ({ openManageMappingOrder: mockOpenManageMappingOrder }),
}));

vi.mock('@ansible/common-ui/crud/useOptions', () => ({
  useOptions: mockUseOptions,
}));

const mockView = {
  unselectItemsAndRefresh: vi.fn(),
  refresh: vi.fn(),
} as unknown as IPlatformView<AuthenticatorMap>;

const mapping = {
  id: 3,
  name: 'LDAP mapping',
  authenticator: 12,
  order: 1,
  map_type: AuthenticatorMapType.allow,
} as AuthenticatorMap;

describe('useMappingToolbarActions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Default: the caller may create mappings (admin-like).
    mockUseOptions.mockReturnValue({ data: { actions: { POST: {} } } });
  });

  test('should expose create, manage, and delete toolbar actions', () => {
    const { result } = renderHook(() => useMappingToolbarActions(mockView, '12'));

    const createAction = result.current.find(
      (action): action is IPageActionLink =>
        action.type === PageActionType.Link && action.label === 'Create mapping'
    );
    expect(createAction?.href).toBeDefined();
    expect(mockGetPageUrl).toHaveBeenCalledWith(PlatformRoute.CreateAuthenticatorMapping, {
      params: { id: '12' },
    });

    const manageAction = result.current.find(
      (action): action is IPageActionButtonSingle<AuthenticatorMap> =>
        action.type === PageActionType.Button && action.label === 'Manage mappings'
    );
    manageAction?.onClick?.(undefined as never);
    expect(mockOpenManageMappingOrder).toHaveBeenCalled();

    const deleteAction = result.current.find(
      (action): action is IPageActionButtonSingle<AuthenticatorMap> =>
        action.type === PageActionType.Button && action.label === 'Delete mappings'
    );
    expect(deleteAction?.selection).toBe(PageActionSelection.Multiple);
  });

  test('should enable create and manage when POST is allowed', () => {
    const { result } = renderHook(() => useMappingToolbarActions(mockView, '12'));

    const createAction = result.current.find(
      (action): action is IPageActionLink =>
        action.type === PageActionType.Link && action.label === 'Create mapping'
    );
    expect(createAction?.isDisabled).toBeUndefined();

    const manageAction = result.current.find(
      (action): action is IPageActionButtonSingle<AuthenticatorMap> =>
        action.type === PageActionType.Button && action.label === 'Manage mappings'
    );
    expect(manageAction?.isDisabled).toBeUndefined();
  });

  test('should disable create and manage when POST is not allowed (AAP-67517)', () => {
    // A Platform Auditor gets no POST action from the API's OPTIONS — the UI
    // must not let them enter the create/manage screens.
    mockUseOptions.mockReturnValue({ data: { actions: {} } });
    const { result } = renderHook(() => useMappingToolbarActions(mockView, '12'));

    const createAction = result.current.find(
      (action): action is IPageActionLink =>
        action.type === PageActionType.Link && action.label === 'Create mapping'
    );
    expect(createAction?.isDisabled).toBeTruthy();

    const manageAction = result.current.find(
      (action): action is IPageActionButtonSingle<AuthenticatorMap> =>
        action.type === PageActionType.Button && action.label === 'Manage mappings'
    );
    expect(manageAction?.isDisabled).toBeTruthy();
  });
});

describe('useMappingRowActions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('should navigate on edit and delete a single mapping', () => {
    const onDeleted = vi.fn();
    const { result } = renderHook(() => useMappingRowActions(onDeleted));

    const editAction = result.current.find(
      (action): action is IPageActionButtonSingle<AuthenticatorMap> =>
        action.type === PageActionType.Button && action.label === 'Edit mapping'
    );
    editAction?.onClick(mapping);
    expect(mockPageNavigate).toHaveBeenCalledWith(PlatformRoute.EditAuthenticatorMapping, {
      params: { id: 12, map_id: 3 },
    });

    const deleteAction = result.current.find(
      (action): action is IPageActionButtonSingle<AuthenticatorMap> =>
        action.type === PageActionType.Button && action.label === 'Delete mapping'
    );
    deleteAction?.onClick(mapping);
    expect(mockDeleteMappings).toHaveBeenCalledWith([mapping]);
  });
});

describe('useMappingPageActions', () => {
  test('should mirror edit and delete page actions', () => {
    const onDeleted = vi.fn();
    const { result } = renderHook(() => useMappingPageActions(onDeleted));

    const editAction = result.current.find(
      (action): action is IPageActionButtonSingle<AuthenticatorMap> =>
        action.type === PageActionType.Button && action.label === 'Edit mapping'
    );
    editAction?.onClick(mapping);
    expect(mockPageNavigate).toHaveBeenCalledWith(PlatformRoute.EditAuthenticatorMapping, {
      params: { id: 12, map_id: 3 },
    });
  });
});
