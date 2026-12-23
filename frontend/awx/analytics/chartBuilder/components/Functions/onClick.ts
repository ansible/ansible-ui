import { ChartOnClickFunction } from './types';

export enum ChartOnClickFunctionNames {
  consoleLog = 'consoleLog',
}

const consoleLogValue: ChartOnClickFunction = () => undefined;

export const onClick: Record<string, ChartOnClickFunction> = {
  [ChartOnClickFunctionNames.consoleLog]: consoleLogValue,
};
