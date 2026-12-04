import {
  ChartLabel,
  ChartLegend,
  ChartLabelProps as PFChartLabelProps,
  getInteractiveLegendItemStyles,
} from '@patternfly/react-charts/victory';
import { Tooltip } from '@patternfly/react-core';
import React from 'react';
import {
  ChartData,
  ChartPieDatum,
  ChartLegendEntry,
  ChartPie,
  ChartTopSchemaElement,
  PaddingProps,
} from '../types';
import { turncateAt, wrapAt } from './helpers';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

interface LegendTooltipProps extends PFChartLabelProps {
  datum?: Record<string, unknown>;
}

export type LegendComponentType = React.ReactElement<typeof ChartLegend> | null;

const LegendWithTooltip = ({ datum, ...rest }: LegendTooltipProps) => {
  const textId = String(rest.text ?? '');
  const tooltipText = datum?.tooltipText;

  return (
    <Tooltip
      content={typeof tooltipText === 'string' ? tooltipText : ''}
      triggerRef={() => document.getElementById(textId) ?? document.body}
      enableFlip
    >
      <ChartLabel {...rest} id={textId} />
    </Tooltip>
  );
};

const getLegendName = ({
  name,
  turncateAtNumber,
  wrapText,
}: {
  name: string;
  turncateAtNumber?: number;
  wrapText?: boolean;
}) => {
  const maxLength = turncateAtNumber ?? Infinity;
  return wrapText ? wrapAt(name, maxLength) : turncateAt(name, maxLength);
};

interface ChartLegendOptions {
  turncateAtNumber?: number;
  wrapText?: boolean;
  hasTooltip?: boolean;
}

interface ChartLegendConfiguration {
  id: number;
  legend: ChartLegendEntry[];
  isHidden: (index: number) => boolean;
  handleClick: (props: { index: number }) => void;
  options?: ChartLegendOptions;
}

const getChartLegend = ({
  id,
  legend,
  isHidden,
  handleClick,
  options = {},
}: ChartLegendConfiguration): React.ReactElement<typeof ChartLegend> => {
  const { turncateAtNumber, wrapText = false, hasTooltip = true } = options;

  return (
    <ChartLegend
      name={`legend-${id}`}
      data={legend.map((el, index) => ({
        tooltipText: el.name, // This one is overwritable
        ...el,
        name: getLegendName({ name: el.name, turncateAtNumber, wrapText }),
        ...getInteractiveLegendItemStyles(isHidden(index)),
      }))}
      style={{
        labels: {
          cursor: 'pointer',
        },
      }}
      events={[
        {
          target: 'labels',
          eventHandlers: {
            onClick: () => [
              {
                target: 'data',
                mutation: (props) => {
                  const mutationProps: unknown = props;
                  if (isRecord(mutationProps) && typeof mutationProps.index === 'number') {
                    handleClick({ index: mutationProps.index });
                  }
                  return null;
                },
              },
            ],
          },
        },
      ]}
      labelComponent={hasTooltip ? <LegendWithTooltip /> : <ChartLabel />}
    />
  );
};

export const getInteractiveLegendForMultiSeries = (
  element: ChartTopSchemaElement,
  chartData: ChartData,
  setData: (data: ChartData) => void
): LegendComponentType => {
  const handleClick = ({ index }: { index: number }) => {
    // Don't allow hiding ALL the series
    const hiddenCount = chartData.series.filter(({ hidden }) => hidden).length;
    if (!chartData.series[index].hidden && chartData.series.length === hiddenCount + 1) {
      return;
    }

    // Set the charts data in it too
    const tempData = [...chartData.series];
    tempData[index].hidden = !tempData[index].hidden;
    setData({
      ...chartData,
      series: tempData,
    });
  };

  const isHidden = (idx: number) => chartData.series[idx].hidden;

  return element.legend && chartData.legend
    ? getChartLegend({
        id: element.id,
        legend: chartData.legend,
        isHidden,
        handleClick,
        options: element.legend,
      })
    : null;
};

export const getInteractiveLegendForSingleSeries = (
  element: ChartPie,
  serie: ChartPieDatum[],
  setSerie: (serie: ChartPieDatum[]) => void,
  chartData: ChartData
): LegendComponentType => {
  const handleClick = ({ index }: { index: number }) => {
    // Don't allow hiding ALL the series
    const hiddenCount = serie.filter(({ hidden }) => hidden).length;
    if (!serie[index].hidden && serie.length === hiddenCount + 1) {
      return;
    }

    // Set the charts data in it too
    const tempData = [...serie];
    tempData[index].hidden = !tempData[index].hidden;
    setSerie(tempData);
  };

  const isHidden = (idx: number): boolean => !!serie[idx]?.hidden;

  return element.legend && chartData.legend
    ? getChartLegend({
        id: element.id,
        legend: chartData.legend,
        isHidden,
        handleClick,
        options: element.legend,
      })
    : null;
};

interface LegendProps {
  padding: { top: number; bottom: number; left: number; right: number };
  legendData?: ChartLegendEntry[];
  legendPosition?: 'bottom' | 'right';
  legendOrientation?: 'horizontal' | 'vertical';
  legendComponent?: React.ReactElement<typeof ChartLegend>;
  domainPadding?: number;
}

export const getLegendProps = (
  element: ChartTopSchemaElement,
  chartData: ChartData,
  originalPadding: PaddingProps
): LegendProps => {
  let props: LegendProps = {
    padding: originalPadding,
  };

  if (element.legend) {
    const { legend } = element;
    if (legend.position === 'bottom' || legend.position === 'right') {
      props.padding[legend.position] += 100;
    }

    if (legend.position === 'bottom') {
      element.props = {
        ...element.props,
        height: (element.props?.height ?? 300) + 100,
      };
    }

    props = {
      ...props,
      ...(legend.position && { legendPosition: legend.position }),
      ...(legend.orientation && { legendOrientation: legend.orientation }),
      legendData: (chartData.legend ?? []).map((el) => ({
        ...el,
        name: getLegendName({
          name: el.name,
          turncateAtNumber: element?.legend?.turncateAt ?? Infinity,
          wrapText: element?.legend?.wrapText,
        }),
      })),
    };
  }

  return props;
};
