import { ChartRenderer, functions } from '../../chartBuilder';
import type {
  ChartData,
  ChartDataSerie,
  ChartFunctions,
  ChartSchemaElement,
} from '../../chartBuilder';
import { ExclamationCircleIcon } from '@patternfly/react-icons';
import type { ComponentProps, FC, SVGProps } from 'react';
import { useState } from 'react';
import { convertApiToData } from './convertApi';
import { ApiReturnType } from './types';

interface ChartProps {
  schema: ChartSchemaElement[];
  data: ApiReturnType;
  specificFunctions?: ChartFunctions;
  namespace?: string;
}

type CustomPointProps = Omit<ComponentProps<typeof ExclamationCircleIcon>, 'x' | 'y'> & {
  x?: number;
  y?: number;
  disableInlineStyles?: boolean;
  events?: SVGProps<SVGGElement>;
};

const CustomPoint: FC<Readonly<CustomPointProps>> = ({
  x,
  y,
  disableInlineStyles,
  events,
  ...iconProps
}) => {
  void disableInlineStyles;
  if (x === undefined || y === undefined) return null;

  return (
    <g transform={`translate(${x - 8}, ${y - 8})`} {...events}>
      <ExclamationCircleIcon {...iconProps} />
    </g>
  );
};

export const customFunctions = (specificFunctions?: ChartFunctions) => {
  return {
    ...functions,
    axisFormat: {
      ...functions.axisFormat,
      formatAsYear: (tick: string | number) =>
        Intl.DateTimeFormat('en', { year: 'numeric' }).format(new Date(tick)),
      formatAsMonth: (tick: string | number) =>
        Intl.DateTimeFormat('en', { month: 'long' }).format(new Date(tick)),
      ...specificFunctions?.axisFormat,
    },
    labelFormat: {
      ...functions.labelFormat,
      ...specificFunctions?.labelFormat,
    },
    onClick: {
      ...functions.onClick,
      ...specificFunctions?.onClick,
    },
    dataComponent: {
      scatterPlot: CustomPoint,
    },
  };
};

const applyHiddenFilter = (chartData: ChartData, chartSeriesHidden: string[] = []): ChartData => ({
  ...chartData,
  series: chartData.series.map((series: ChartDataSerie) => ({
    ...series,
    hidden:
      (!!series.serie[0].id || !!series.serie[0].host_id) &&
      !!chartSeriesHidden.includes(
        Object.prototype.hasOwnProperty.call(series.serie[0], 'host_id').toString() ||
          Object.prototype.hasOwnProperty.call(series.serie[0], 'id').toString()
      ),
  })),
});

export const Chart: FC<Readonly<ChartProps>> = ({ schema, data, specificFunctions }) => {
  const [chartDataState, setChartDataState] = useState<{
    source: ApiReturnType;
    data: ChartData;
  } | null>(null);
  const chartData =
    chartDataState?.source === data
      ? chartDataState.data
      : applyHiddenFilter(convertApiToData(data));
  const setChartDataHook = (newChartData: ChartData) =>
    setChartDataState({ source: data, data: newChartData });

  return (
    <ChartRenderer
      schema={schema}
      functions={{
        ...customFunctions(specificFunctions),
      }}
      dataState={[chartData, setChartDataHook]}
    />
  );
};
