import '@testing-library/jest-dom/vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Authenticator, AuthenticatorTypeEnum } from '../../../interfaces/Authenticator';
import { gatewayAPI } from '../../../utils/gateway-api-utils';
import { ReorderAuthenticatorsModal, ReorderItemsModal } from './useReorderAuthenticators';

const mockRequestPatch = vi.hoisted(() => vi.fn(() => Promise.resolve({})));

vi.mock('@ansible/common-ui/crud/Data', async () => {
  const actual = await vi.importActual<typeof import('@ansible/common-ui/crud/Data')>(
    '@ansible/common-ui/crud/Data'
  );
  return {
    ...actual,
    requestPatch: (...args: unknown[]) => mockRequestPatch(...args),
  };
});

const mockSetDialog = vi.fn();

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('@ansible/ansible-ui-framework', async () => {
  const actual = await vi.importActual('@ansible/ansible-ui-framework');
  return {
    ...actual,
    usePageDialog: () => [undefined, mockSetDialog],
  };
});

const authA: Authenticator = {
  id: 1,
  name: 'Alpha',
  auto_migrate_users_to: null,
  url: '',
  created: '',
  modified: '',
  related: {},
  enabled: true,
  create_objects: false,
  remove_users: false,
  configuration: {},
  type: AuthenticatorTypeEnum.LDAP,
  order: 1,
  slug: 'alpha',
  summary_fields: {
    auto_migrate_users_to: { name: '', id: 0 },
    created_by: {} as Authenticator['summary_fields']['created_by'],
    modified_by: {} as Authenticator['summary_fields']['modified_by'],
  },
};

const authB: Authenticator = { ...authA, id: 2, name: 'Beta', order: 2, slug: 'beta' };

describe('ReorderItemsModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders authenticator names and calls onApplyChanges when Apply is clicked', async () => {
    const user = userEvent.setup({ delay: null });
    const onApplyChanges = vi.fn();

    render(
      <ReorderItemsModal
        items={[authA, authB]}
        onApplyChanges={onApplyChanges}
        onComplete={vi.fn()}
      />
    );

    expect(screen.getByText('Manage authentication order')).toBeInTheDocument();
    expect(screen.getByText('Alpha')).toBeInTheDocument();
    expect(screen.getByText('Beta')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Apply' }));

    expect(onApplyChanges).toHaveBeenCalledWith([authA, authB]);
    expect(mockSetDialog).toHaveBeenCalledWith(undefined);
  });

  it('closes the modal when Cancel is clicked', async () => {
    const user = userEvent.setup({ delay: null });

    render(<ReorderItemsModal items={[authA]} onApplyChanges={vi.fn()} onComplete={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(mockSetDialog).toHaveBeenCalledWith(undefined);
  });

  it('syncs displayed items when the items prop changes', () => {
    const onApplyChanges = vi.fn();

    const { rerender } = render(
      <ReorderItemsModal items={[authA]} onApplyChanges={onApplyChanges} onComplete={vi.fn()} />
    );

    expect(screen.getByText('Alpha')).toBeInTheDocument();
    expect(screen.queryByText('Beta')).not.toBeInTheDocument();

    rerender(
      <ReorderItemsModal
        items={[authA, authB]}
        onApplyChanges={onApplyChanges}
        onComplete={vi.fn()}
      />
    );

    expect(screen.getByText('Beta')).toBeInTheDocument();
  });
});

describe('ReorderAuthenticatorsModal', () => {
  const modalServer = setupServer();

  beforeAll(() => modalServer.listen({ onUnhandledRequest: 'error' }));
  afterEach(() => {
    modalServer.resetHandlers();
    mockRequestPatch.mockClear();
  });
  afterAll(() => modalServer.close());

  it('loads authenticators and patches order when Apply is clicked', async () => {
    const user = userEvent.setup({ delay: null });
    const onComplete = vi.fn();

    modalServer.use(
      http.get(gatewayAPI`/authenticators/`, ({ request }) => {
        const url = new URL(request.url);
        const pageSize = url.searchParams.get('page_size');
        if (pageSize === '1') {
          return HttpResponse.json({ count: 2, results: [authA] });
        }
        return HttpResponse.json({ count: 2, results: [authA, authB] });
      }),
      http.patch(gatewayAPI`/authenticators/1/`, () => HttpResponse.json({})),
      http.patch(gatewayAPI`/authenticators/2/`, () => HttpResponse.json({}))
    );

    render(<ReorderAuthenticatorsModal onComplete={onComplete} />);

    await waitFor(() => {
      expect(screen.getByText('Alpha')).toBeInTheDocument();
      expect(screen.getByText('Beta')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Apply' }));

    await waitFor(() => {
      expect(mockRequestPatch).toHaveBeenCalled();
    });
  });

  it('uses default page size when count is missing from the first request', async () => {
    modalServer.use(
      http.get(gatewayAPI`/authenticators/`, ({ request }) => {
        const url = new URL(request.url);
        const pageSize = url.searchParams.get('page_size');
        if (pageSize === '1') {
          return HttpResponse.json({ results: [] });
        }
        expect(pageSize).toBe('10');
        return HttpResponse.json({ count: 0, results: [] });
      })
    );

    render(<ReorderAuthenticatorsModal />);

    await waitFor(() => {
      expect(screen.getByText('Manage authentication order')).toBeInTheDocument();
    });
  });
});
