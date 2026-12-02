import type { ChartAxisFormatFunction } from './types';

export enum ChartAxisFormatFunctionNames {
  default = 'default',
  formatDateAsDays = 'formatDateAsDays',
  formatDateAsDayMonth = 'formatDateAsDayMonth',
  formatNumberAsK = 'formatNumberAsK',
}

const returnSame = (i: string | number): string => i.toString();

const formatDateAsDays = (i: string | number): string => i.toString().split('-')[2] ?? '';

const formatDateAsDayMonth = (i: string | number): string => {
  const parts = i.toString().split('-');
  if (parts.length < 3) return '';
  return `${parts[1]}/${parts[2]}`;
};

const formatNumberAsK = (n: string | number = 0): string => {
  const digits = 3;
  if (`${n}`.length <= digits) {
    return `${n}`;
  }

  let divisor = 1;
  let suffix = '';
  if (Math.abs(+n) >= 1000000) {
    divisor = 1000000;
    suffix = 'M';
  } else if (Math.abs(+n) >= 1000) {
    divisor = 1000;
    suffix = 'k';
  }

  const output = +n / divisor;
  const remainLen = digits - `${output.toFixed(0)}`.length + (output > 0 ? 0 : 1);
  if (output % 1 === 0) return `${output}${suffix}`;

  const precision = remainLen > 0 ? remainLen : 0;
  return `${output.toFixed(precision)}${suffix}`;
};

export const axisFormat: Record<string, ChartAxisFormatFunction> = {
  [ChartAxisFormatFunctionNames.default]: returnSame,
  [ChartAxisFormatFunctionNames.formatDateAsDays]: formatDateAsDays,
  [ChartAxisFormatFunctionNames.formatDateAsDayMonth]: formatDateAsDayMonth,
  [ChartAxisFormatFunctionNames.formatNumberAsK]: formatNumberAsK,
};
