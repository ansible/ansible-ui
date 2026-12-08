import { describe, expect, it } from 'vitest';

describe('AWX Vitest localStorage setup', () => {
  it('provides storage operations used by shared view hooks', () => {
    expect(localStorage.getItem('missing')).toBeNull();
    expect(localStorage).toHaveLength(0);
  });

  it('stores and removes values using the Web Storage API', () => {
    localStorage.setItem('view', 'table');
    expect(localStorage.getItem('view')).toBe('table');
    expect(localStorage.key(0)).toBe('view');

    localStorage.removeItem('view');
    expect(localStorage.getItem('view')).toBeNull();
    expect(localStorage).toHaveLength(0);
  });
});
