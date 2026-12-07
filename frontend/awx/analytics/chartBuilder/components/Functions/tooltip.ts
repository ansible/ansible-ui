import { ChartTooltip } from '@patternfly/react-charts/victory';
import type { ChartTooltipComponentFunction } from './types';

export enum ChartTooltipComponentFunctionNames {
  default = 'default',
}

export const tooltipComponent: Record<string, ChartTooltipComponentFunction> = {
  [ChartTooltipComponentFunctionNames.default]: ChartTooltip,
};
