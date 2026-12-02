import { render, screen } from '@testing-library/react';
import { ChartKind, ChartRenderer, ChartTopLevelType, ChartType, functions } from './index';
import type { ChartData, ChartSchemaElement } from './index';
import { describe, expect, it, vi } from 'vitest';

describe('ChartBuilder compatibility', () => {
  it('exposes the default chart formatting functions', () => {
    expect(Object.keys(functions)).toEqual([
      'onClick',
      'axisFormat',
      'labelFormat',
      'tooltipComponent',
    ]);
    expect(functions.axisFormat.formatDateAsDays('2020-04-25')).toBe('25');
    expect(functions.axisFormat.formatDateAsDayMonth('2020-05-25')).toBe('05/25');
    expect(functions.axisFormat.formatNumberAsK(2000)).toBe('2k');
  });

  it('renders pie series data from the supplied schema', () => {
    const schema: ChartSchemaElement[] = [
      {
        id: 1,
        kind: ChartKind.wrapper,
        type: ChartTopLevelType.pie,
        parent: null,
        props: { y: 'value' },
      },
    ];
    const data: ChartData = {
      series: [
        {
          name: 'report-series',
          hidden: false,
          serie: [{ label: 'Successful', value: 7 }],
        },
      ],
      legend: [],
    };

    const { container } = render(
      <ChartRenderer schema={schema} functions={functions} dataState={[data, vi.fn()]} />
    );

    expect(screen.getByRole('img')).toBeInTheDocument();
    expect(container.querySelectorAll('[role="presentation"]')).toHaveLength(1);
  });

  it('renders empty and populated interactive pies with custom padding', () => {
    const schema: ChartSchemaElement[] = [
      {
        id: 1,
        kind: ChartKind.wrapper,
        type: ChartTopLevelType.pie,
        parent: null,
        props: { padding: { top: 10, right: 20, bottom: 30, left: 40 } },
        legend: { position: 'right', orientation: 'vertical', interactive: true },
      },
    ];
    const { container, rerender } = render(
      <ChartRenderer schema={schema} functions={functions} dataState={[{ series: [] }, vi.fn()]} />
    );
    expect(container.querySelector('svg')).not.toBeInTheDocument();

    rerender(
      <ChartRenderer
        schema={schema}
        functions={functions}
        dataState={[
          { series: [{ name: 'outcomes', hidden: false, serie: [{ label: 'Passed', value: 4 }] }] },
          vi.fn(),
        ]}
      />
    );
    expect(container.querySelector('svg')).toBeInTheDocument();
  });

  it('renders a bar chart with negative values, legends, tooltips, and custom point handlers', () => {
    const handleClick = vi.fn();
    const CustomPoint = () => <circle data-testid="custom-point" />;
    const schema: ChartSchemaElement[] = [
      {
        id: 1,
        kind: ChartKind.wrapper,
        type: ChartTopLevelType.chart,
        parent: null,
        props: { padding: { top: 10, right: 20, bottom: 30, left: 40 } },
        xAxis: { tickFormat: 'formatDateAsDays', wrapText: true, turncateAt: 5 },
        yAxis: {},
        legend: { position: 'bottom', orientation: 'horizontal', interactive: true, turncateAt: 8 },
        tooltip: { cursor: true, mouseFollow: true, stickToAxis: 'x' },
      },
      {
        id: 2,
        kind: ChartKind.simple,
        type: ChartType.bar,
        parent: 1,
        props: { x: 'month', y: 'value' },
        tooltip: { standalone: true },
        onClick: 'handleClick',
        dataComponent: 'customPoint',
      },
    ];
    const data: ChartData = {
      series: [
        {
          name: 'monthly-sales',
          hidden: false,
          serie: [
            { month: '2020-01-01', value: -2 },
            { month: '2020-02-01', value: 4 },
            { month: '2020-03-01', value: 'not-a-number' },
            { month: '2020-04-01', value: null },
          ],
        },
        { name: 'hidden-series', hidden: true, serie: [{ month: '2020-01-01', value: 100 }] },
      ],
      legend: [{ name: 'Monthly sales', childName: 'monthly-sales' }],
    };
    const chartFunctions = {
      ...functions,
      onClick: { handleClick },
      dataComponent: { customPoint: CustomPoint },
    };

    const { container } = render(
      <ChartRenderer schema={schema} functions={chartFunctions} dataState={[data, vi.fn()]} />
    );

    expect(container.querySelector('svg')).toBeInTheDocument();
  });

  it('renders chart groups from a template across each data series', () => {
    const schema: ChartSchemaElement[] = [
      {
        id: 1,
        kind: ChartKind.wrapper,
        type: ChartTopLevelType.chart,
        parent: null,
        xAxis: {},
        yAxis: {},
      },
      { id: 2, kind: ChartKind.group, parent: 1, template: 3 },
      {
        id: 3,
        kind: ChartKind.simple,
        type: ChartType.bar,
        parent: 2,
        props: { x: 'month', y: 'value' },
      },
    ];
    const data: ChartData = {
      series: [
        { name: 'first-series', hidden: false, serie: [{ month: 'Jan', value: 1 }] },
        { name: 'second-series', hidden: false, serie: [{ month: 'Jan', value: 2 }] },
      ],
      legend: [],
    };

    const { container } = render(
      <ChartRenderer schema={schema} functions={functions} dataState={[data, vi.fn()]} />
    );

    expect(container.querySelector('svg')).toBeInTheDocument();
  });

  it('renders static groups and a wrapper with multiple children and alternate tooltips', () => {
    const schema: ChartSchemaElement[] = [
      {
        id: 1,
        kind: ChartKind.wrapper,
        type: ChartTopLevelType.chart,
        parent: null,
        xAxis: { wrapText: true, turncateAt: 5 },
        yAxis: {},
        tooltip: {
          cursor: false,
          stickToAxis: 'y',
          legendTooltip: {
            titleProperyForLegend: 'month',
            legendData: [{ name: 'Series' }],
          },
        },
      },
      { id: 2, kind: ChartKind.group, parent: 1, props: {} },
      {
        id: 3,
        kind: ChartKind.simple,
        type: ChartType.bar,
        parent: 2,
        props: { x: 'month', y: 'value' },
      },
      {
        id: 4,
        kind: ChartKind.simple,
        type: ChartType.line,
        parent: 1,
        props: { x: 'month', y: 'value' },
        tooltip: { standalone: true, labelName: 'Value' },
      },
    ];
    const data: ChartData = {
      series: [
        {
          name: 'visible',
          hidden: false,
          serie: [
            { month: 'Jan', value: 0 },
            { month: 'Feb', value: -2 },
            { month: 'Mar', value: 4 },
          ],
        },
        { name: 'hidden', hidden: true, serie: [{ month: 'Jan', value: 100 }] },
      ],
      legend: [],
    };

    const { container } = render(
      <ChartRenderer schema={schema} functions={functions} dataState={[data, vi.fn()]} />
    );

    expect(container.querySelector('svg')).toBeInTheDocument();
  });

  it('renders simple charts inside a stack and handles empty chart data', () => {
    const schema: ChartSchemaElement[] = [
      {
        id: 1,
        kind: ChartKind.wrapper,
        type: ChartTopLevelType.chart,
        parent: null,
        xAxis: {},
        yAxis: {},
      },
      { id: 2, kind: ChartKind.stack, parent: 1 },
      {
        id: 3,
        kind: ChartKind.simple,
        type: ChartType.line,
        parent: 2,
        props: { x: 'month', y: 'value' },
      },
    ];
    const data: ChartData = {
      series: [{ name: 'stack-series', hidden: false, serie: [{ month: 'Jan', value: 1 }] }],
      legend: [],
    };
    const { container, rerender } = render(
      <ChartRenderer schema={schema} functions={functions} dataState={[data, vi.fn()]} />
    );
    expect(container.querySelector('svg')).toBeInTheDocument();

    rerender(
      <ChartRenderer schema={schema} functions={functions} dataState={[{ series: [] }, vi.fn()]} />
    );
    expect(container.querySelector('svg')).not.toBeInTheDocument();
  });

  it('returns null for an unsupported top-level chart type', () => {
    const schema = [
      {
        id: 1,
        kind: ChartKind.wrapper,
        type: 'unsupported',
        parent: null,
      },
    ] as unknown as ChartSchemaElement[];
    const { container } = render(
      <ChartRenderer schema={schema} functions={functions} dataState={[{ series: [] }, vi.fn()]} />
    );

    expect(container).toBeEmptyDOMElement();
  });
});
