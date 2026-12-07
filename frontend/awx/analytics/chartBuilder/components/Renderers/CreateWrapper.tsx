import type { ComponentProps, FunctionComponent, ReactElement } from 'react';
import { useState } from 'react';
import {
  Chart as PFChart,
  ChartAxis,
  ChartLabel,
  ChartLegendTooltip,
  ChartVoronoiContainer,
  createContainer,
} from '@patternfly/react-charts/victory';
import {
  ChartData,
  ChartDataSerie,
  ChartKind,
  ChartInterface,
  ChartSchemaElement,
  ChartSimple,
  ChartProps,
  ChartType,
  ChartWrapper,
  PaddingProps,
} from '../types';
import { createChart } from './createChart';
import { createGroup } from './createGroup';
import { createStack } from './createStack';
import {
  axisFormatPreprocess,
  getBarWidthFromData,
  paddingNumberToObject,
} from '../Common/helpers';
import { ResponsiveContainer } from '../Common/ResponsiveContainer';
import {
  getInteractiveLegendForMultiSeries as getInteractiveLegend,
  getLegendProps,
} from '../Common/getLegendProps';
import { ChartAxisFormatFunctionNames, ChartLabelFormatFunctionNames } from '../Functions';
import type { ChartLegendTooltipProps as PFChartLegendTooltipProps } from '@patternfly/react-charts/victory';
import type { ChartLabelFormatFunction } from '../Functions/types';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const makeLabelFormatter =
  (
    formatter: ChartLabelFormatFunction
  ): NonNullable<ComponentProps<typeof ChartVoronoiContainer>['labels']> =>
  (point) => {
    const pointRecord = isRecord(point) ? point : {};
    const datum = isRecord(pointRecord.datum) ? pointRecord.datum : pointRecord;
    return formatter({ datum }) ?? '';
  };

const components: Partial<
  Record<
    ChartKind,
    (id: number, data: ChartInterface, resolvedApi: ChartData, width: number) => ReactElement
  >
> = {
  [ChartKind.group]: createGroup,
  [ChartKind.stack]: createStack,
  [ChartKind.simple]: createChart,
};

interface Props extends ChartInterface {
  id: number;
}

const getDomainPadding = ({
  data,
  charts,
  width,
}: {
  data: ChartDataSerie[];
  charts: ChartSchemaElement[];
  width: number;
}): number => {
  const simpleCharts = charts.filter(({ kind }) => kind === ChartKind.simple) as ChartSimple[];
  return simpleCharts.some(({ type }) => type !== ChartType.bar)
    ? 0
    : (getBarWidthFromData(data, width) * data.length) / 2;
};

/* Domain functions */
const getAllDisplayedValues = (charts: ChartSchemaElement[]): string[] =>
  (charts.filter(({ kind }) => kind === ChartKind.simple) as ChartSimple[]).map(
    ({ props }) => (props?.y as string) ?? 'y'
  );

const getNiceNumber = (n: number): number => {
  const rounded = Math.pow(10, Math.floor(Math.log10(Math.abs(n)))) / 2;
  return rounded === 0 ? 0 : rounded * Math.ceil(Math.abs(n) / rounded);
};

const getMinMaxFromData = (data: ChartDataSerie[], dataKeys: string[]): [number, number] => {
  let maxInAnyData = 1;
  let minInAnyData = 0;

  data.forEach(({ serie, hidden }) => {
    if (hidden) return;

    serie.forEach((el) => {
      dataKeys.forEach((key) => {
        const rawValue = el[key];
        const value = typeof rawValue === 'number' ? rawValue : Number(rawValue);
        if (rawValue !== null && Number.isFinite(value)) {
          if (value > 0) {
            maxInAnyData = Math.max(maxInAnyData, getNiceNumber(value));
          } else {
            minInAnyData = Math.min(minInAnyData, -getNiceNumber(value));
          }
        }
      });
    });
  });

  return [minInAnyData, maxInAnyData];
};

const getTicksFromMinMax = (minMaxValue: [number, number]): number[] => {
  // I don't know why it works only with the power of 2...
  const no = Math.pow(2, 3);
  const interval = Math.abs(minMaxValue[0]) + Math.abs(minMaxValue[1]);
  const ticksInterval = interval / no + 1;

  const ticks: number[] = [];
  let currTick = 0;
  while (currTick > minMaxValue[0] - ticksInterval) {
    currTick -= ticksInterval;
  }

  while (currTick < minMaxValue[1]) {
    currTick += ticksInterval;
    ticks.push(currTick);
  }

  return ticks;
};

const getDomainFromTicks = (ticks: number[]): [number, number] => [
  ticks[0],
  ticks[ticks.length - 1],
];
/* End Domain Functions */

const getConfiguredLegendProps = (
  wrapper: ChartWrapper,
  data: ChartData,
  setData: (data: ChartData) => void,
  padding: PaddingProps
) => {
  const legendProps = getLegendProps(wrapper, data, padding);
  if (!wrapper.legend?.interactive) return legendProps;

  const { legendData: _legendData, ...interactiveProps } = legendProps;
  const legendComponent = getInteractiveLegend(wrapper, data, setData);
  return legendComponent ? { ...interactiveProps, legendComponent } : interactiveProps;
};

const getTooltipContainerProps = ({
  wrapper,
  data,
  functions,
  padding,
}: {
  wrapper: ChartWrapper;
  data: ChartData;
  functions: ChartInterface['functions'];
  padding: PaddingProps;
}): { containerComponent?: ReactElement } => {
  const tooltip = wrapper.tooltip;
  if (!tooltip) return {};

  const ContainerComponent = tooltip.cursor
    ? createContainer('voronoi', 'cursor')
    : ChartVoronoiContainer;
  const formatLabel =
    functions.labelFormat[tooltip.labelFormat ?? ChartLabelFormatFunctionNames.default];
  const titleProperty = tooltip.legendTooltip?.titleProperyForLegend;
  const title: NonNullable<PFChartLegendTooltipProps['title']> | undefined = titleProperty
    ? (args) => {
        const datum: unknown = args.datum;
        const value = isRecord(datum) ? datum[titleProperty] : undefined;
        return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
      }
    : undefined;
  const legendTooltip = tooltip.legendTooltip;

  return {
    containerComponent: (
      <ContainerComponent
        labels={formatLabel ? makeLabelFormatter(formatLabel) : undefined}
        voronoiPadding={Math.max(padding.top, padding.bottom, padding.left, padding.right)}
        {...(legendTooltip && {
          labelComponent: (
            <ChartLegendTooltip
              legendData={legendTooltip.legendData ?? data.legend ?? []}
              {...(title && { title })}
            />
          ),
        })}
        voronoiDimension={tooltip.stickToAxis}
        mouseFollowTooltips={tooltip.mouseFollow}
        constrainToVisibleArea
      />
    ),
  };
};

export const CreateWrapper: FunctionComponent<Readonly<Props>> = ({
  id,
  schema,
  functions,
  dataState,
}) => {
  const wrapper = schema.find(({ id: i }) => i === id) as ChartWrapper;
  const children = schema.filter(({ parent }) => parent === wrapper.id);
  const [data, setData] = dataState;
  const [width, setWidth] = useState(0);

  const padding: PaddingProps = wrapper.props?.padding
    ? paddingNumberToObject(wrapper.props.padding)
    : { bottom: 70, left: 70, right: 50, top: 50 };
  const props: Omit<ChartProps, 'padding'> & { height: number; padding: PaddingProps } = {
    ...wrapper.props,
    height: wrapper.props?.height ?? 300,
    padding,
  };

  const legendProps = getConfiguredLegendProps(wrapper, data, setData, padding);
  const labelProps = getTooltipContainerProps({ wrapper, data, functions, padding });

  /* calculations for y axis with negative values */
  const dataKeys: string[] = getAllDisplayedValues(schema);
  const minMaxValue: [number, number] = getMinMaxFromData(data.series, dataKeys);
  const yTicks: number[] = getTicksFromMinMax(minMaxValue);
  const yDomain: [number, number] = getDomainFromTicks(yTicks);
  const xOffsetY: number = props.padding.bottom;
  /* end of caluclations */

  const { labelProps: xLabelProps, ...xAxisProps } = wrapper.xAxis;
  const xAxis = {
    fixLabelOverlap: true,
    tickLabelComponent: <ChartLabel {...xLabelProps} />,
    ...(minMaxValue[0] < 0 && { offsetY: xOffsetY }),
    ...xAxisProps,
    tickFormat: axisFormatPreprocess({
      wrapText: xAxisProps.wrapText,
      turncateAtNumber: xAxisProps.turncateAt,
      fnc: functions.axisFormat[xAxisProps.tickFormat ?? ChartAxisFormatFunctionNames.default],
    }),
  };

  const { labelProps: yLabelProps, ...yAxisProps } = wrapper.yAxis;
  const yAxis = {
    tickLabelComponent: <ChartLabel {...yLabelProps} />,
    ...(minMaxValue[0] < 0 && {
      domain: yDomain,
      tickValues: yTicks.slice(1, -1),
    }),
    ...yAxisProps,
    tickFormat: axisFormatPreprocess({
      wrapText: yAxisProps.wrapText,
      turncateAtNumber: yAxisProps.turncateAt,
      fnc: functions.axisFormat[yAxisProps.tickFormat ?? ChartAxisFormatFunctionNames.default],
    }),
  };

  return (
    <ResponsiveContainer setWidth={setWidth} height={props.height}>
      {data.series.length > 0 && (
        <PFChart
          // Get the domain padding if it has a grouped bar chart from template or a bar chart
          domainPadding={
            children.length === 1
              ? getDomainPadding({
                  data: data.series,
                  charts: schema,
                  width: width - props.padding.left - props.padding.right,
                })
              : 0
          }
          {...props}
          {...legendProps}
          {...labelProps}
          width={width}
        >
          <ChartAxis {...xAxis} />
          <ChartAxis dependentAxis {...yAxis} />
          {children.map((child) => {
            const renderChild = components[child.kind];
            return renderChild
              ? renderChild(
                  child.id,
                  { schema, functions, dataState },
                  data,
                  width - props.padding.left - props.padding.right
                )
              : null;
          })}
        </PFChart>
      )}
    </ResponsiveContainer>
  );
};
