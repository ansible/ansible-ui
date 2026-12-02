import { render, screen } from '@testing-library/react';
import ChartBuilder, {
  ChartKind,
  ChartTopLevelType,
  functions,
} from '@ansible/react-json-chart-builder';
import type { ChartData, ChartSchemaElement } from '@ansible/react-json-chart-builder';
import { describe, expect, it, vi } from 'vitest';

describe('ChartBuilder compatibility', () => {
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
      <ChartBuilder schema={schema} functions={functions} dataState={[data, vi.fn()]} />
    );

    expect(screen.getByRole('img')).toBeInTheDocument();
    expect(container.querySelectorAll('[role="presentation"]')).toHaveLength(1);
  });
});
