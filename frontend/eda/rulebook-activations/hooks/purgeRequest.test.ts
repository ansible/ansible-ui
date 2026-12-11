import { describe, expect, it } from 'vitest';
import { buildPurgeRequest } from './purgeRequest';

const activation = { id: 1, name: 'a', scope: 'activation' } as const;
const instance = { id: 9, name: 'i', scope: 'instance' } as const;

describe('buildPurgeRequest', () => {
  it('purges everything for activations', () => {
    expect(buildPurgeRequest([activation], { mode: 'all', date: '', days: 7 })).toEqual({
      activation_ids: [1],
      'purge-all-logs': true,
    });
  });

  it('purges everything for one instance', () => {
    expect(buildPurgeRequest([instance], { mode: 'all', date: '', days: 7 })).toEqual({
      activation_instance_ids: [9],
      'purge-all-logs': true,
    });
  });

  it('maps the date option to before_date', () => {
    expect(buildPurgeRequest([activation], { mode: 'date', date: '2026-12-01', days: 7 })).toEqual({
      activation_ids: [1],
      before_date: '2026-12-01',
    });
  });

  it('maps the days option to a rolling ISO duration', () => {
    expect(buildPurgeRequest([activation], { mode: 'days', date: '', days: 30 })).toEqual({
      activation_ids: [1],
      retention_duration: 'P30D',
    });
  });

  it('refuses an empty selection so it can never become a global purge', () => {
    expect(() => buildPurgeRequest([], { mode: 'all', date: '', days: 7 })).toThrow();
  });
});
