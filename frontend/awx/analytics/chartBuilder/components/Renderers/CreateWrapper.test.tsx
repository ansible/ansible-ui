import type { ReactElement } from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ChartData, ChartSchemaElement } from '../types';
import { ChartKind, ChartRenderer, ChartTopLevelType, ChartType, functions } from '../../index';

vi.mock('@patternfly/react-charts/victory', async () => {
  const actual = await vi.importActual<typeof import('@patternfly/react-charts/victory')>(
    '@patternfly/react-charts/victory'
  );

  return {
    ...actual,
    Chart: ({ containerComponent }: { containerComponent?: ReactElement }) => {
      const containerProps = containerComponent?.props as {
        labels?: (point: unknown) => string;
        labelComponent?: ReactElement<{ title?: (args: { datum: unknown }) => string }>;
      };
      const label = containerProps?.labels;
      const title = containerProps?.labelComponent?.props.title;
      const result = {
        validLabel: label?.({ datum: { y: 5 } }),
        invalidPoint: label?.(null),
        invalidDatum: label?.({ datum: null }),
        objectTitle: title?.({ datum: { month: { nested: true } } }),
      };

      return <output data-testid="captured-chart-props">{JSON.stringify(result)}</output>;
    },
  };
});

describe('CreateWrapper tooltip formatting', () => {
  it('handles malformed points and non-primitive legend title values', () => {
    const schema: ChartSchemaElement[] = [
      {
        id: 1,
        kind: ChartKind.wrapper,
        type: ChartTopLevelType.chart,
        parent: null,
        xAxis: {},
        yAxis: {},
        tooltip: {
          cursor: false,
          legendTooltip: {
            titleProperyForLegend: 'month',
            legendData: [{ name: 'Series' }],
          },
        },
      },
      {
        id: 2,
        kind: ChartKind.simple,
        type: ChartType.line,
        parent: 1,
        props: { x: 'month', y: 'value' },
      },
    ];
    const data: ChartData = {
      series: [{ name: 'series', hidden: false, serie: [{ month: 'Jan', value: 5 }] }],
      legend: [{ name: 'Series' }],
    };

    render(<ChartRenderer schema={schema} functions={functions} dataState={[data, vi.fn()]} />);

    expect(JSON.parse(screen.getByTestId('captured-chart-props').textContent ?? '{}')).toEqual({
      validLabel: '5',
      invalidPoint: 'undefined',
      invalidDatum: 'undefined',
      objectTitle: '',
    });
  });
});
