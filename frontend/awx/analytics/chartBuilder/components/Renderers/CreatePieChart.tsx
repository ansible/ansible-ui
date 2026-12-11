import type { FunctionComponent } from 'react';
import { useState } from 'react';
import { ChartPie as PFChartPie } from '@patternfly/react-charts/victory';
import type { ChartData, ChartInterface, ChartPie, ChartPieDatum } from '../types';
import { ResponsiveContainer } from '../Common/ResponsiveContainer';
import {
  getInteractiveLegendForSingleSeries as getInteractiveLegend,
  getLegendProps,
} from '../Common/getLegendProps';
import { paddingNumberToObject } from '../Common/helpers';

interface Props extends ChartInterface {
  id: number;
}

export const CreatePieChart: FunctionComponent<Readonly<Props>> = ({ id, schema, dataState }) => {
  const wrapper = schema.find(({ id: i }) => i === id) as ChartPie;
  const [data] = dataState;
  const [width, setWidth] = useState(0);
  const [selection, setSelection] = useState<{
    source: ChartData | null;
    hidden: boolean[];
  }>({ source: null, hidden: [] });
  const sourceSerie = data.series[0]?.serie ?? [];
  const hidden = selection.source === data ? selection.hidden : [];
  const serie: ChartPieDatum[] = sourceSerie.map((item, index) => ({
    ...item,
    hidden: hidden[index] ?? false,
  }));
  const setSerie = (newSerie: ChartPieDatum[]) =>
    setSelection({ source: data, hidden: newSerie.map((item) => Boolean(item.hidden)) });

  const props = {
    height: 300,
    y: 'y',
    ...wrapper?.props,
    ...(wrapper?.props?.padding
      ? { padding: paddingNumberToObject(wrapper.props.padding) }
      : {
          padding: {
            bottom: 70,
            left: 70,
            right: 50,
            top: 50,
          },
        }),
  };

  let legendProps = getLegendProps(wrapper, data, props.padding);
  if (wrapper.legend?.interactive) {
    const interactiveLegend = getInteractiveLegend(wrapper, serie, setSerie, data);
    legendProps = {
      ...legendProps,
      ...(interactiveLegend && { legendComponent: interactiveLegend }),
    };
    delete legendProps.legendData;
  }

  return (
    <ResponsiveContainer setWidth={setWidth} height={props.height}>
      {data.series.length > 0 && (
        <PFChartPie
          constrainToVisibleArea={true}
          {...props}
          {...legendProps}
          data={serie.map((el) => (el.hidden ? { ...el, [props.y as string]: 0 } : { ...el }))}
          name={data.series[0].name}
          width={width}
        />
      )}
    </ResponsiveContainer>
  );
};
