import { describe, expect, it } from 'vitest';
import { axisFormat, ChartAxisFormatFunctionNames } from './axisFormat';
import { labelFormat, ChartLabelFormatFunctionNames } from './labelFormat';
import { onClick } from './onClick';
import { tooltipComponent } from './tooltip';

describe('chart formatting functions', () => {
  it('formats default and date axis values, including malformed dates', () => {
    expect(axisFormat[ChartAxisFormatFunctionNames.default](42)).toBe('42');
    expect(axisFormat[ChartAxisFormatFunctionNames.formatDateAsDays]('2020-04-25')).toBe('25');
    expect(axisFormat[ChartAxisFormatFunctionNames.formatDateAsDays]('2020-04')).toBe('');
    expect(axisFormat[ChartAxisFormatFunctionNames.formatDateAsDayMonth]('2020-05-25')).toBe(
      '05/25'
    );
    expect(axisFormat[ChartAxisFormatFunctionNames.formatDateAsDayMonth]('2020-05')).toBe('');
  });

  it('formats numbers with the compact suffix thresholds and precision', () => {
    const format = axisFormat[ChartAxisFormatFunctionNames.formatNumberAsK];
    expect(format(100)).toBe('100');
    expect(format('0123')).toBe('123');
    expect(format(2000)).toBe('2k');
    expect(format(1250)).toBe('1.25k');
    expect(format(1_000_000)).toBe('1M');
    expect(format(999_999)).toBe('1000k');
    expect(format(-1250)).toBe('-1.25k');
  });

  it('formats standalone labels and suppresses ignored labels', () => {
    expect(
      labelFormat[ChartLabelFormatFunctionNames.default]({ datum: { y: 8, ignored: 'true' } })
    ).toBeNull();
    expect(labelFormat[ChartLabelFormatFunctionNames.default]({ datum: { y: 8 } })).toBe('8');
    expect(
      labelFormat[ChartLabelFormatFunctionNames.defaultStandalone]({
        datum: { y: 8, labelName: 'Completed' },
      })
    ).toBe('Completed: 8');
    expect(
      labelFormat[ChartLabelFormatFunctionNames.defaultStandalone]({
        datum: { y: 8, labelName: { name: 'invalid object label' } },
      })
    ).toBe('8');
  });

  it('exposes the default click and tooltip functions', () => {
    expect(
      onClick.consoleLog({} as Parameters<typeof onClick.consoleLog>[0], { param: 3 })
    ).toBeUndefined();
    expect(tooltipComponent.default).toBeDefined();
  });
});
