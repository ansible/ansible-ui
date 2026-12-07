import type { ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { ChartData, ChartPieDatum, ChartTopSchemaElement } from '../types';
import { ChartKind, ChartTopLevelType } from '../types';
import {
  getInteractiveLegendForMultiSeries,
  getInteractiveLegendForSingleSeries,
  getLegendProps,
} from './getLegendProps';

const chartData: ChartData = {
  series: [
    { name: 'first', hidden: false, serie: [{ x: 'Jan', y: 1 }] },
    { name: 'second', hidden: false, serie: [{ x: 'Jan', y: 2 }] },
  ],
  legend: [{ name: 'Long label' }, { name: 'Second label' }],
};

const wrapper = (legend?: ChartTopSchemaElement['legend']): ChartTopSchemaElement =>
  ({
    id: 1,
    kind: ChartKind.wrapper,
    parent: null,
    type: ChartTopLevelType.chart,
    props: { height: 250 },
    xAxis: {},
    yAxis: {},
    legend,
  }) as ChartTopSchemaElement;

const triggerLegendMutation = (legend: ReactElement, props: unknown) => {
  const events = (
    legend as ReactElement<{ events: { eventHandlers: { onClick: () => unknown[] } }[] }>
  ).props.events;
  const mutations = events[0].eventHandlers.onClick() as {
    mutation: (props: unknown) => unknown;
  }[];
  return mutations[0].mutation(props);
};

describe('chart legend configuration', () => {
  it('leaves padding unchanged when no legend is configured', () => {
    const padding = { top: 1, bottom: 2, left: 3, right: 4 };
    expect(getLegendProps(wrapper(), chartData, padding)).toEqual({ padding });
    expect(getInteractiveLegendForMultiSeries(wrapper(), chartData, vi.fn())).toBeNull();
    expect(
      getInteractiveLegendForMultiSeries(
        wrapper({ position: 'bottom', orientation: 'horizontal', interactive: true }),
        { series: chartData.series },
        vi.fn()
      )
    ).toBeNull();
  });

  it('adds bottom padding, height, orientation, and truncated labels', () => {
    const element = wrapper({ position: 'bottom', orientation: 'horizontal', turncateAt: 4 });
    const result = getLegendProps(element, chartData, { top: 1, bottom: 2, left: 3, right: 4 });

    expect(result.padding.bottom).toBe(102);
    expect(result.legendPosition).toBe('bottom');
    expect(result.legendOrientation).toBe('horizontal');
    expect(result.legendData?.[0].name).toBe('Long...');
    expect(element.props?.height).toBe(350);
  });

  it('adds right padding and wraps labels without changing height', () => {
    const element = wrapper({
      position: 'right',
      orientation: 'vertical',
      turncateAt: 4,
      wrapText: true,
    });
    const result = getLegendProps(element, chartData, { top: 1, bottom: 2, left: 3, right: 4 });

    expect(result.padding.right).toBe(104);
    expect(result.legendPosition).toBe('right');
    expect(result.legendOrientation).toBe('vertical');
    expect(result.legendData?.[0].name).toBe('Long\n lab\nel');
    expect(element.props?.height).toBe(250);
  });

  it('defaults to an empty legend and unlimited label length', () => {
    const result = getLegendProps(
      wrapper({ position: 'right', orientation: 'vertical' }),
      { series: [], legend: undefined },
      { top: 1, bottom: 2, left: 3, right: 4 }
    );

    expect(result.legendData).toEqual([]);
    expect(result.padding.right).toBe(104);
  });

  it('uses only string tooltip content and falls back to the document body for missing labels', () => {
    const legend = getInteractiveLegendForMultiSeries(
      wrapper({ position: 'bottom', orientation: 'horizontal', interactive: true }),
      chartData,
      vi.fn()
    ) as unknown as ReactElement<{ labelComponent: ReactElement }>;
    const labelComponent = legend.props.labelComponent;
    const renderLabel = labelComponent.type as (props: {
      datum: Record<string, unknown>;
      text: string;
    }) => ReactElement<{ content: string; triggerRef: () => HTMLElement }>;

    const invalidTooltip = renderLabel({
      datum: { tooltipText: { label: 'object' } },
      text: 'missing',
    });
    expect(invalidTooltip.props.content).toBe('');
    expect(invalidTooltip.props.triggerRef()).toBe(document.body);

    const label = document.createElement('span');
    label.id = 'legend-label';
    document.body.appendChild(label);
    const validTooltip = renderLabel({ datum: { tooltipText: 'Passed' }, text: label.id });
    expect(validTooltip.props.content).toBe('Passed');
    expect(validTooltip.props.triggerRef()).toBe(label);
    label.remove();
  });

  it('toggles a multi-series entry but prevents hiding the last visible series', () => {
    const setData = vi.fn();
    const legend = getInteractiveLegendForMultiSeries(
      wrapper({
        interactive: true,
        position: 'bottom',
        orientation: 'horizontal',
        hasTooltip: false,
      }),
      chartData,
      setData
    ) as unknown as ReactElement<{ labelComponent: ReactElement }>;
    expect(legend).not.toBeNull();
    expect(
      (legend as ReactElement<{ labelComponent: ReactElement }>).props.labelComponent
    ).toBeDefined();

    triggerLegendMutation(legend as ReactElement, { index: 0 });
    expect(setData).toHaveBeenCalledWith({
      ...chartData,
      series: [{ ...chartData.series[0], hidden: true }, chartData.series[1]],
    });
    expect(triggerLegendMutation(legend as ReactElement, null)).toBeNull();
    expect(triggerLegendMutation(legend as ReactElement, { index: '0' })).toBeNull();

    const onlyVisible: ChartData = {
      ...chartData,
      series: [
        { ...chartData.series[0], hidden: true },
        { ...chartData.series[1], hidden: false },
      ],
    };
    const guardedLegend = getInteractiveLegendForMultiSeries(
      wrapper({ interactive: true, position: 'bottom', orientation: 'horizontal' }),
      onlyVisible,
      setData
    );
    triggerLegendMutation(guardedLegend as ReactElement, { index: 1 });
    expect(setData).toHaveBeenCalledTimes(1);
  });

  it('toggles a single-series entry and prevents hiding its last visible item', () => {
    const setSerie = vi.fn();
    const pie = {
      ...wrapper({ interactive: true, position: 'bottom', orientation: 'horizontal' }),
      type: ChartTopLevelType.pie,
    } as ChartTopSchemaElement;
    const serie: ChartPieDatum[] = [
      { x: 'Jan', y: 1 },
      { x: 'Feb', y: 2 },
    ];
    const legend = getInteractiveLegendForSingleSeries(pie as never, serie, setSerie, chartData);
    expect(legend).not.toBeNull();

    triggerLegendMutation(legend as ReactElement, { index: 0 });
    expect(setSerie).toHaveBeenCalledWith([{ x: 'Jan', y: 1, hidden: true }, serie[1]]);

    const guardedLegend = getInteractiveLegendForSingleSeries(
      pie as never,
      [{ x: 'Jan', y: 1 }],
      setSerie,
      chartData
    );
    triggerLegendMutation(guardedLegend as ReactElement, { index: 0 });
    expect(setSerie).toHaveBeenCalledTimes(1);

    expect(
      getInteractiveLegendForSingleSeries(pie as never, serie, setSerie, {
        series: chartData.series,
      })
    ).toBeNull();
  });
});
