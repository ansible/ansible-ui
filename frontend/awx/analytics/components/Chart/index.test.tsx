import { render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { ChartSchemaElement } from '../../chartBuilder';
import { customFunctions, Chart } from './index';

vi.mock('../../chartBuilder', () => ({
  ChartRenderer: ({ schema }: { schema: unknown[] }) => (
    <div data-testid="chart-builder">{JSON.stringify(schema)}</div>
  ),
  functions: {
    axisFormat: {},
    labelFormat: {},
    onClick: {},
  },
}));

vi.mock('./convertApi', () => ({
  convertApiToData: vi.fn(() => ({
    series: [{ serie: [{ id: '1' }], hidden: false, name: 'serie-1' }],
    legend: [],
  })),
}));

describe('Chart helpers', () => {
  it('adds custom axis formatters', () => {
    const fns = customFunctions();
    expect(fns.axisFormat.formatAsYear(Date.UTC(2020, 5, 15))).toMatch(/2020/);
    expect(fns.axisFormat.formatAsMonth(Date.UTC(2020, 5, 15))).toMatch(/June|Jun/);
    expect(fns.dataComponent.scatterPlot).toBeTypeOf('function');
  });

  it('positions the custom scatter point around its chart coordinates', () => {
    const scatterPoint = customFunctions().dataComponent.scatterPlot;
    const { container } = render(createElement(scatterPoint, { x: 20, y: 30 }));

    expect(container.querySelector('g')).toHaveAttribute('transform', 'translate(12, 22)');
  });

  it('renders ChartBuilder with converted data', () => {
    const schema = [{ type: 'line' }] as ChartSchemaElement[];
    render(
      <Chart
        schema={schema}
        data={{
          items: [{ id: '1', name: 'Item 1' }],
          meta: { legend: [{ id: '1', name: 'Serie 1' }], count: 1 },
        }}
      />
    );
    expect(screen.getByTestId('chart-builder')).toBeInTheDocument();
  });
});
