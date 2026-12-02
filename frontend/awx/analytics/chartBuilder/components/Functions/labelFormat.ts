import type { ChartLabelFormatFunction } from './types';

export enum ChartLabelFormatFunctionNames {
  default = 'default',
  defaultStandalone = 'defaultStandalone',
}

const defaultStandalone: ChartLabelFormatFunction = ({ datum }) => {
  const labelName = datum.labelName;
  return labelName && (typeof labelName === 'string' || typeof labelName === 'number')
    ? `${String(labelName)}: ${String(datum.y)}`
    : String(datum.y);
};

const defaultFnc: ChartLabelFormatFunction = ({ datum }) =>
  datum.ignored ? null : defaultStandalone({ datum });

export const labelFormat: Record<string, ChartLabelFormatFunction> = {
  [ChartLabelFormatFunctionNames.default]: defaultFnc,
  [ChartLabelFormatFunctionNames.defaultStandalone]: defaultStandalone,
};
