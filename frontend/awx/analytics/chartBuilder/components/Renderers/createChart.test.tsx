import type { ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { ChartData, ChartInterface, ChartSchemaElement } from '../types';
import { ChartKind, ChartType, functions } from '../../index';
import { createChart } from './createChart';

interface RenderedChartProps {
  data: Record<string, unknown>[];
  name: string;
  events?: { eventHandlers: { onClick: unknown } }[];
  dataComponent?: ReactElement;
  labels?: (point: { datum?: unknown }) => unknown;
}

const data: ChartData = {
  series: [{ name: 'series', hidden: false, serie: [{ total_value: 7 }] }],
  legend: [],
};

const makeChart = (overrides: Record<string, unknown> = {}): ChartSchemaElement =>
  ({
    id: 1,
    kind: ChartKind.simple,
    parent: null,
    type: ChartType.bar,
    props: { y: 'total_value' },
    ...overrides,
  }) as ChartSchemaElement;

const makeInterface = (
  chart: ChartSchemaElement,
  customFunctions: ChartInterface['functions'] = functions
): ChartInterface =>
  ({
    schema: [chart],
    functions: customFunctions,
    dataState: [data, vi.fn()],
  }) as ChartInterface;

describe('createChart', () => {
  it('uses the default y field for hidden series', () => {
    const chart = makeChart({ props: {} });
    const hiddenData: ChartData = {
      series: [{ name: 'hidden', hidden: true, serie: [{ y: 7 }] }],
      legend: [],
    };

    const element = createChart(1, makeInterface(chart), hiddenData);
    const props = element.props as unknown as RenderedChartProps;

    expect(props.data).toEqual([{ y: null }]);
    expect(props.name).toBe('hidden');
  });

  it('uses fallback tooltip, standalone labels, click handler, and custom data component', () => {
    const onClick = vi.fn();
    const DataPoint = () => null;
    const chart = makeChart({
      tooltip: { type: 'custom-missing', standalone: true, labelFormat: 'defaultStandalone' },
      onClick: 'selectPoint',
      dataComponent: 'dataPoint',
    });
    const customFunctions = {
      ...functions,
      onClick: { selectPoint: onClick },
      dataComponent: { dataPoint: DataPoint },
    } as ChartInterface['functions'];

    const element = createChart(1, makeInterface(chart, customFunctions), data);
    const props = element.props as unknown as RenderedChartProps;

    expect(props.events?.[0]?.eventHandlers.onClick).toBe(onClick);
    expect(props.dataComponent?.type).toBe(DataPoint);
    expect(props.data[0].labelName).toBe('Total value');
    expect(props.labels?.({ datum: { y: 7, labelName: 'Total' } })).toBe('Total: 7');
    expect(props.labels?.({})).toBe('undefined');
  });

  it('throws when neither a requested nor default tooltip function is registered', () => {
    const chart = makeChart({ tooltip: { type: 'custom-missing' } });
    const customFunctions = {
      ...functions,
      tooltipComponent: {},
    } as ChartInterface['functions'];

    expect(() => createChart(1, makeInterface(chart, customFunctions), data)).toThrow(
      'No chart tooltip component is registered for custom-missing'
    );
  });
});
