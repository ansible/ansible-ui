/* eslint-disable i18next/no-literal-string */
import { render, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { edaAPI } from '../../../common/eda-utils';
import { CredentialDetails } from './CredentialDetails';

const mockCredential = {
  id: 1,
  name: 'Test Credential',
  description: 'A test credential',
  credential_type: { id: 1, name: 'Machine', kind: 'cloud' },
  organization: { id: 1, name: 'Default' },
  inputs: {
    username: 'admin',
    password: '$encrypted$',
    host: 'example.com',
  },
  created_at: '2024-01-01T00:00:00Z',
  modified_at: '2024-01-02T00:00:00Z',
  created_by: { id: 1, username: 'admin' },
  modified_by: { id: 1, username: 'admin' },
};

const mockCredentialInputSources = {
  count: 0,
  next: null,
  previous: null,
  results: [],
};

const server = setupServer(
  http.get(edaAPI`/eda-credentials/1/`, () => HttpResponse.json(mockCredential)),
  http.get('*/credential-input-sources/*', () => HttpResponse.json(mockCredentialInputSources))
);

beforeAll(() => server.listen({ onUnhandledRequest: 'warn' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function renderCredentialDetails(credentialId = '1') {
  return render(
    <MemoryRouter initialEntries={[`/credentials/${credentialId}/details`]}>
      <Routes>
        <Route path="/credentials/:id/details" element={<CredentialDetails />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('CredentialDetails', () => {
  it('should render credential name', async () => {
    renderCredentialDetails();

    await waitFor(() => {
      expect(screen.getByText('Test Credential')).toBeInTheDocument();
    });
  });

  it('should render credential description', async () => {
    renderCredentialDetails();

    await waitFor(() => {
      expect(screen.getByText('A test credential')).toBeInTheDocument();
    });
  });

  it('should render credential type', async () => {
    renderCredentialDetails();

    await waitFor(() => {
      expect(screen.getByText('Machine')).toBeInTheDocument();
    });
  });

  it('should render organization as a link', async () => {
    renderCredentialDetails();

    await waitFor(() => {
      expect(screen.getByText('Default')).toBeInTheDocument();
    });
  });

  it('should display Encrypted for encrypted fields', async () => {
    renderCredentialDetails();

    await waitFor(() => {
      expect(screen.getByText('Encrypted')).toBeInTheDocument();
    });
  });

  it('should render input field values', async () => {
    renderCredentialDetails();

    await waitFor(() => {
      expect(screen.getByText('example.com')).toBeInTheDocument();
    });
  });

  it('should render input sources that are not stored on the credential', async () => {
    server.use(
      http.get(edaAPI`/eda-credentials/1/`, () =>
        HttpResponse.json({
          ...mockCredential,
          inputs: { username: 'admin' },
        })
      ),
      http.get(edaAPI`/eda-credentials/2/`, () =>
        HttpResponse.json({
          id: 2,
          name: 'Vault lookup',
          credential_type: { id: 9, name: 'HashiCorp Vault Secret Lookup', kind: 'external' },
        })
      ),
      http.get('*/credential-input-sources/*', () =>
        HttpResponse.json({
          count: 3,
          next: null,
          previous: null,
          results: [
            {
              id: 10,
              input_field_name: 'username',
              source_credential: 2,
              metadata: { secret_path: 'kv/user', secret_key: 'username' },
            },
            {
              id: 11,
              input_field_name: 'password',
              source_credential: 2,
              metadata: { secret_path: 'kv/user', secret_key: 'password' },
            },
            {
              id: 12,
              input_field_name: 'ssh_key_data',
              source_credential: 2,
              metadata: { secret_path: 'kv/user', secret_key: 'private_key' },
            },
          ],
        })
      )
    );

    renderCredentialDetails();

    await waitFor(() => {
      expect(screen.getByTestId('password-*')).toBeInTheDocument();
    });
    expect(screen.getByTestId('username-*')).toHaveTextContent('Vault lookup');
    expect(screen.getByTestId('password-*')).toHaveTextContent('Vault lookup');
    expect(screen.getByTestId('ssh-key-data-*')).toHaveTextContent('Vault lookup');
    expect(screen.getAllByText('Metadata')).toHaveLength(3);
  });
});
