import { describe, expect, it } from 'vitest';
import {
  formatAwxResourceLabel,
  formatCredentialLabel,
  formatNameWithOrganization,
} from './formatAwxResourceLabel';

describe('formatAwxResourceLabel', () => {
  it('returns name when organization is missing', () => {
    expect(formatNameWithOrganization('Inv')).toBe('Inv');
    expect(formatAwxResourceLabel({ id: 1, name: 'Inv' })).toBe('Inv');
  });

  it('appends organization with a pipe separator', () => {
    expect(formatNameWithOrganization('Inv', 'OrgA')).toBe('Inv | OrgA');
    expect(
      formatAwxResourceLabel({
        id: 1,
        name: 'Inv',
        summary_fields: { organization: { name: 'OrgA' } },
      })
    ).toBe('Inv | OrgA');
  });

  it('formats credentials with type and optional organization', () => {
    expect(
      formatCredentialLabel({
        name: 'Cred',
        summary_fields: { credential_type: { name: 'Machine' } },
      })
    ).toBe('Cred | Machine');
    expect(
      formatCredentialLabel({
        name: 'Cred',
        summary_fields: {
          credential_type: { name: 'Machine' },
          organization: { name: 'OrgB' },
        },
      })
    ).toBe('Cred | Machine | OrgB');
  });
});
