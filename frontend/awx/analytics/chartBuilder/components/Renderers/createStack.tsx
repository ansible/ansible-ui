import type { ReactElement, ReactNode } from 'react';
import { ChartStack as PFChartStack } from '@patternfly/react-charts/victory';
import { ChartData, ChartKind, ChartInterface, ChartSimple, ChartStack } from '../types';
import { createChart } from './createChart';

const components: Partial<
  Record<ChartKind, (id: number, data: ChartInterface, resolvedApi: ChartData) => ReactElement>
> = {
  [ChartKind.simple]: createChart,
};

export const createStack = (
  id: number,
  data: ChartInterface,
  resolvedApi: ChartData
): ReactElement => {
  const { schema: charts } = data;
  const stack = charts.find(({ id: i }) => i === id) as ChartStack;
  const children = charts.filter(({ parent }) => parent === id) as ChartSimple[];

  return (
    <PFChartStack key={stack.id} {...stack?.props}>
      {children.map((child): ReactNode => {
        const renderChild = components[child.kind];
        return renderChild ? renderChild(child.id, data, resolvedApi) : null;
      })}
    </PFChartStack>
  );
};
