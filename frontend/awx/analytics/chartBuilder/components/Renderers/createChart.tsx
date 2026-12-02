import type { ElementType, ReactElement } from 'react';
import { ChartBar, ChartLine, ChartArea, ChartScatter } from '@patternfly/react-charts/victory';
import type { ChartData, ChartDataSerie, ChartInterface, ChartSimple } from '../types';
import { ChartTooltipComponentFunctionNames, ChartType } from '../types';
import { snakeToSentence } from '../Common/helpers';
import { ChartLabelFormatFunctionNames } from '../Functions';

const components: Record<ChartType, ElementType> = {
  [ChartType.bar]: ChartBar,
  [ChartType.line]: ChartLine,
  [ChartType.area]: ChartArea,
  [ChartType.scatter]: ChartScatter,
};

/**
 * Calculate data points. The interactive label can hide chart components,
 * if it is hidden we want to display null element so the color is staying
 * the same for the other charts.
 */
const getData = (
  data: ChartDataSerie,
  props: {
    labelName: string;
    ignored?: string;
  },
  y = 'y'
): Record<string, string | number | null | undefined>[] =>
  data.hidden
    ? [{ [y]: null }]
    : data.serie.map((el) => ({
        ...el,
        y: el[y],
        ...props,
      }));

export const createChart = (
  id: number,
  data: ChartInterface,
  chartData: ChartData
): ReactElement => {
  const { schema: charts, functions } = data;
  const chart = charts.find(({ id: i }) => i === id) as ChartSimple;
  const SelectedChart = components[chart.type];

  const TooltipComponent =
    functions.tooltipComponent[chart.tooltip?.type ?? ChartTooltipComponentFunctionNames.default] ??
    functions.tooltipComponent[ChartTooltipComponentFunctionNames.default];
  if (!TooltipComponent) {
    throw new Error(
      `No chart tooltip component is registered for ${chart.tooltip?.type ?? 'default'}`
    );
  }

  const labelFormatter =
    functions.labelFormat[chart.tooltip?.labelFormat ?? ChartLabelFormatFunctionNames.default];
  const labelFnc =
    chart.tooltip?.standalone && labelFormatter
      ? (point: { datum?: unknown }) => {
          const datum = isRecord(point.datum) ? point.datum : {};
          return labelFormatter({ datum }) ?? '';
        }
      : undefined;

  const DataComponentElement = chart.dataComponent
    ? functions.dataComponent?.[chart.dataComponent]
    : undefined;
  const onClick = chart.onClick ? functions.onClick[chart.onClick] : undefined;

  const props = {
    ...chart.props,
    labels: labelFnc,
    labelComponent: <TooltipComponent {...chart.tooltip?.props} dy={0} />,
    ...(onClick && {
      events: [
        {
          target: 'data',
          eventHandlers: {
            onClick,
          },
        },
      ],
    }),
    ...(DataComponentElement && {
      dataComponent: <DataComponentElement />,
    }),
  };

  const getLabelName = () =>
    chart.tooltip ? (chart.tooltip.labelName ?? snakeToSentence(String(chart.props.y))) : '';

  return (
    <SelectedChart
      {...props}
      key={chartData.series[0].name}
      data={getData(
        chartData.series[0],
        {
          labelName: getLabelName(),
          ...(!chart.tooltip && { ignored: 'true' }),
        },
        props.y as string
      )}
      name={chart.name || chartData.series[0].name}
    />
  );
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;
