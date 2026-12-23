/* eslint-disable i18next/no-literal-string */
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { CollectionVersionSearch } from '../collections/Collection';
import { HubContext, useHubContext } from '../common/useHubContext';
import { HubUser } from '../interfaces/expanded/HubUser';
import { CollectionCategoryCarousel } from './CollectionCategories';

const { mockSelectCollections, mockPostHubRequest, addAlertMock } = vi.hoisted(() => ({
  mockSelectCollections: vi.fn(),
  mockPostHubRequest: vi.fn(() => Promise.resolve({})),
  addAlertMock: vi.fn(),
}));

vi.mock('@ansible/ansible-ui-framework', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@ansible/ansible-ui-framework')>();
  return {
    ...actual,
    usePageAlertToaster: () => ({ addAlert: addAlertMock }),
  };
});

vi.mock('../collections/hooks/useSelectCollections', () => ({
  useSelectCollectionsDialog: () => mockSelectCollections,
}));

vi.mock('../common/api/request', () => ({
  postHubRequest: mockPostHubRequest,
}));

const hubUserSuperuser = { is_superuser: true } as HubUser;
const hubUserRegular = { is_superuser: false } as HubUser;

const hubContextWithUser = (user: HubUser): HubContext => ({
  featureFlags: {},
  settings: {},
  user,
  hasPermission: () => false,
});

vi.mock('../common/useHubContext', () => ({
  useHubContext: vi.fn(() => hubContextWithUser(hubUserRegular)),
}));

const repositoryPulpHref =
  '/pulp/api/v3/repositories/ansible/ansible/123e4567-e89b-12d3-a456-426614174000/';

const mockCollection: CollectionVersionSearch = {
  repository: {
    pulp_href: repositoryPulpHref,
    pulp_id: '1',
    pulp_last_updated: '',
    pulp_labels: { pipeline: 'approved' },
    latest_version_href: '',
    name: 'published',
    description: '',
    content_count: 0,
    gpgkey: '',
  },
  collection_version: {
    pulp_href: '/pulp/cv/demo/collection/',
    namespace: 'demo',
    name: 'collection',
    version: '1.0.0',
    requires_ansible: '>=2.9',
    require_ansible: '>=2.9',
    pulp_created: '',
    contents: [],
    dependencies: {},
    description: '',
    tags: [],
  },
  repository_version: 'latest',
  namespace_metadata: {
    pulp_href: '/ns/',
    name: 'demo',
    company: '',
    description: '',
    avatar_url: '',
  },
  is_highest: true,
  is_deprecated: false,
  is_signed: false,
};

describe('CollectionCategoryCarousel', () => {
  it('renders category title and collection card', () => {
    render(
      <MemoryRouter>
        <CollectionCategoryCarousel
          category="application"
          collections={[mockCollection]}
          searchKey="tags"
          searchValue="application"
        />
      </MemoryRouter>
    );

    expect(screen.getByText('Application collections')).toBeInTheDocument();
    expect(screen.getByText('Go to collections')).toBeInTheDocument();
  });

  it('renders empty carousel when no collections are provided', () => {
    render(
      <MemoryRouter>
        <CollectionCategoryCarousel
          category="database"
          collections={[]}
          searchKey="tags"
          searchValue="database"
        />
      </MemoryRouter>
    );

    expect(screen.getByText('Database collections')).toBeInTheDocument();
    expect(screen.queryByText('demo.collection')).not.toBeInTheDocument();
  });

  it('shows manage content for superusers on the eda category carousel', async () => {
    const user = userEvent.setup();
    vi.mocked(useHubContext).mockReturnValue(hubContextWithUser(hubUserSuperuser));

    render(
      <MemoryRouter>
        <CollectionCategoryCarousel
          category="eda"
          collections={[mockCollection]}
          searchKey="tags"
          searchValue="eda"
        />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: 'Manage content' }));
    expect(mockSelectCollections).toHaveBeenCalled();
  });

  it('marks and unmarks featured collections when manage content saves changes', async () => {
    const user = userEvent.setup();
    vi.mocked(useHubContext).mockReturnValue(hubContextWithUser(hubUserSuperuser));
    const addedCollection: CollectionVersionSearch = {
      ...mockCollection,
      collection_version: {
        ...mockCollection.collection_version,
        namespace: 'new',
        name: 'added',
        pulp_href: '/pulp/cv/new/added/',
      } as CollectionVersionSearch['collection_version'],
    };

    mockSelectCollections.mockImplementation(
      (
        _title: string,
        _help: string,
        onSave: (collections: CollectionVersionSearch[]) => Promise<unknown>
      ) => {
        void onSave([mockCollection, addedCollection]);
      }
    );

    render(
      <MemoryRouter>
        <CollectionCategoryCarousel
          category="eda"
          collections={[mockCollection]}
          searchKey="tags"
          searchValue="eda"
        />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: 'Manage content' }));

    await waitFor(() => expect(mockPostHubRequest).toHaveBeenCalled());
  });

  it('does not call the API when featured selection is unchanged', async () => {
    const user = userEvent.setup();
    vi.mocked(useHubContext).mockReturnValue(hubContextWithUser(hubUserSuperuser));
    mockPostHubRequest.mockClear();
    mockSelectCollections.mockImplementation(
      (
        _title: string,
        _help: string,
        onSave: (collections: CollectionVersionSearch[]) => Promise<unknown>
      ) => {
        void onSave([mockCollection]);
      }
    );

    render(
      <MemoryRouter>
        <CollectionCategoryCarousel
          category="eda"
          collections={[mockCollection]}
          searchKey="tags"
          searchValue="eda"
        />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: 'Manage content' }));

    await waitFor(() => expect(mockSelectCollections).toHaveBeenCalled());
    expect(mockPostHubRequest).not.toHaveBeenCalled();
  });

  it('surfaces errors when saving featured collections fails', async () => {
    const user = userEvent.setup();
    vi.mocked(useHubContext).mockReturnValue(hubContextWithUser(hubUserSuperuser));
    mockPostHubRequest.mockRejectedValueOnce(new Error('save failed'));
    const failingCollection: CollectionVersionSearch = {
      ...mockCollection,
      collection_version: {
        ...mockCollection.collection_version,
        name: 'other',
        pulp_href: '/pulp/cv/demo/other/',
      } as CollectionVersionSearch['collection_version'],
    };
    mockSelectCollections.mockImplementation(
      (
        _title: string,
        _help: string,
        onSave: (collections: CollectionVersionSearch[]) => Promise<unknown>
      ) => {
        void onSave([mockCollection, failingCollection]);
      }
    );

    render(
      <MemoryRouter>
        <CollectionCategoryCarousel
          category="eda"
          collections={[mockCollection]}
          searchKey="tags"
          searchValue="eda"
        />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: 'Manage content' }));

    await waitFor(() => expect(addAlertMock).toHaveBeenCalled());
  });
});
