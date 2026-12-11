import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useGet24HourTime } from './useGet24HourTime';

describe('useGet24HourTime', () => {
  it('parses valid AM/PM times', () => {
    const { result } = renderHook(() => useGet24HourTime());
    expect(result.current('3:15 PM')).toEqual({ hour: 15, minute: 15 });
  });

  it('throws a translated message with a valid 12-hour example when AM/PM is missing', () => {
    const { result } = renderHook(() => useGet24HourTime());
    expect(() => result.current('22:00')).toThrow(/3:15 PM/);
    expect(() => result.current('22:00')).not.toThrow(/22:00 AM/);
  });

  it('throws for empty time using the same valid example', () => {
    const { result } = renderHook(() => useGet24HourTime());
    expect(() => result.current('')).toThrow(/3:15 PM/);
  });
});
