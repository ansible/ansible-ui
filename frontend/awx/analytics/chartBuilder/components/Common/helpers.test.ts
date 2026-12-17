import { describe, expect, it } from 'vitest';
import type { ChartDataSerie } from '../types';
import {
  axisFormatPreprocess,
  getBarWidthFromData,
  paddingNumberToObject,
  snakeToSentence,
  turncateAt,
  wrapAt,
} from './helpers';

describe('chart builder helpers', () => {
  it('converts and shortens legend labels', () => {
    expect(snakeToSentence('THIS_IS_SNAKE_CASE')).toBe('This is snake case');
    expect(turncateAt('short', 5)).toBe('short');
    expect(turncateAt('long label', 4)).toBe('long...');
    expect(wrapAt('abc', 3)).toBe('abc');
    expect(wrapAt('abcdef', 3)).toBe('abc\ndef');
  });

  it('preprocesses axis labels with truncation or wrapping', () => {
    const identity = (value: string | number) => String(value);
    expect(axisFormatPreprocess({ fnc: identity })('January')).toBe('January');
    expect(axisFormatPreprocess({ fnc: identity, turncateAtNumber: 4 })('January')).toBe('Janu...');
    expect(
      axisFormatPreprocess({ fnc: identity, turncateAtNumber: 3, wrapText: true })('abcdef')
    ).toBe('abc\ndef');
  });

  it('calculates grouped bar widths within the minimum and maximum bounds', () => {
    const oneSeries: ChartDataSerie[] = [
      { name: 'one', hidden: false, serie: [{ y: 1 }, { y: 2 }] },
    ];
    const threeSeries: ChartDataSerie[] = [
      { name: 'one', hidden: false, serie: [{ y: 1 }] },
      { name: 'two', hidden: false, serie: [{ y: 2 }] },
      { name: 'three', hidden: false, serie: [{ y: 3 }] },
    ];

    expect(getBarWidthFromData(oneSeries, 20)).toBe(5);
    expect(getBarWidthFromData(threeSeries, 300)).toBe(50);
    expect(getBarWidthFromData(oneSeries, 0)).toBe(1);
  });

  it('fills missing padding values while preserving configured values', () => {
    expect(paddingNumberToObject({})).toEqual({ top: 50, bottom: 70, left: 70, right: 50 });
    expect(paddingNumberToObject({ top: 1, bottom: 2, left: 3, right: 4 })).toEqual({
      top: 1,
      bottom: 2,
      left: 3,
      right: 4,
    });
  });
});
