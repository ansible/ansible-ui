import type {
  ChartAxisProps as PFChartAxisProps,
  ChartBarProps,
  ChartAreaProps,
  ChartGroupProps,
  ChartLabelProps,
  ChartLegendTooltipProps,
  ChartLineProps,
  ChartPieProps as PFChartPieProps,
  ChartProps as PFChartProps,
  ChartScatterProps,
  ChartStackProps,
  ChartTooltipProps as PFChartTooltipProps,
} from '@patternfly/react-charts/victory';
import { ChartThemeColor } from '@patternfly/react-charts/victory';
import type { ChartFunctions } from '../Functions/types';
import type {
  ChartBase,
  ChartData,
  ChartKind,
  ChartTopLevelType,
  ChartType,
  PaddingPropsOptional,
} from './base';

export interface ChartTooltipProps {
  /**
   * The type prop defines which tooltip component function will be usedto render.
   * The value has to be in the name one of the passed functions in the
   * `functions` list under the `tooltipComponent` key.
   *
   * @default 'default'
   * @see ChartTooltipComponentFunction
   * @see ChartInterface.functions
   */
  type?: string;

  /**
   * The props prop is used as the props to the tooltip component.
   * These props are passed dowm to the tooltip component.
   */
  props?: PFChartTooltipProps;

  /**
   * The standalone prop defines if the tooltip content will be returned for
   * the simple, standalone tooltip, or if it will be formatted for the grouped
   * tooltip for an axis.
   *
   * @default false
   */
  standalone?: boolean;

  /**
   * The labelName prop defines the string which will be used to label the value
   * in the tooltip. If not passed the default behaviour is to try to use the
   * key from the data set.
   *
   * @example `not defined label name` - if the data is `{ foo_bar: 15 }` then the label will be `'Foo bar'`.
   * @example `labelName: 'My value'` - if the data is `{ foo_bar: 15 }` then the label will be `'My value'`.
   */
  labelName?: string;

  /**
   * The labelFormat prop defines which label format function will be used.
   * The value has to be in the name one of the passed functions in the
   * `functions` list under the `labelFormat` key.
   *
   * The labelFormat prop in only used here when the tooltip is standalone.
   * In the other cases the top level tooltip function is used from ChartWrapperTooltipProps.
   *
   * @default 'default'
   * @see ChartWrapperTooltipProps
   * @see ChartLabelFormatFunction
   * @see ChartInterface.functions
   */
  labelFormat?: string;
}

/** The ChartSimpleProps unifying all the possible types fot the simple chart props. */
export type ChartSimpleProps = ChartBarProps | ChartLineProps | ChartAreaProps | ChartScatterProps;

export interface ChartSimple extends ChartBase {
  /** The kind of the chart. Always `simple`. */
  kind: ChartKind.simple;

  /**
   * The props defined the props that are directly passed to the chart element.
   * The are not owerwriting the extra props that are added by the library.
   */
  props: ChartSimpleProps;

  /**
   * The name prop defines the name by which the chart will be referenced.
   * Usually you want to leave this prop empty, since by default the library
   * fills the name from the data set.
   */
  name?: string;

  /** The type prop defines which chart type will be rendered. */
  type: ChartType;

  /**
   * The tooltip prop if defined creates a tooltip for the chart. All the porps
   * inside the tooltip prop are used to controll the tooltip.
   *
   * @example `tooltip: {}` - the chart and the data will show up in tootlip(s).
   * @example `tooltip: { standalone: true }` - the chart will have a standalone tooltip.
   */
  tooltip?: ChartTooltipProps;

  /**
   * The onClick prop defines which on click function will be used when the data point is clicked.
   * The value has to be in the name one of the passed functions in the
   * `functions` list under the `onClick` key. The default function does nothing.
   *
   * @default 'default'
   * @see ChartWrapperTooltipProps
   * @see ChartOnClickFunction
   * @see ChartInterface.functions
   */
  onClick?: string;

  /**
   * The dataComponent prop defines which dataComponent function (that renders specific component)
   * to pass to the Victory chart.
   * The value has to be in the name one of the passed functions in the `functions` list under the `dataComponent` key.
   */
  dataComponent?: string;
}

export interface ChartGroup extends ChartBase {
  /** The kind of the chart. Always `group`. */
  kind: ChartKind.group;

  /**
   * The props defined the props that are directly passed to the chart element.
   * The are not owerwriting the extra props that are added by the library.
   */
  props?: ChartGroupProps;

  /**
   * The template prop references the ID of an element (BaseChart) that will be used as
   * the template for the chart. This can be used for generating variable amouth
   * of charts (like grouped bar charts) from the passed data set.
   *
   * @see BaseChart
   * @see ChartData
   */
  template?: number;
}

export interface ChartStack extends ChartBase {
  /** The kind of the chart. Always `stack`. */
  kind: ChartKind.stack;

  /**
   * The props defined the props that are directly passed to the chart element.
   * The are not owerwriting the extra props that are added by the library.
   */
  props?: ChartStackProps;
}

export interface ChartAxisProps extends Omit<PFChartAxisProps, 'tickFormat'> {
  /**
   * The tickFormat prop defines which function will be used for labelling the axis.
   * The value has to be in the name one of the passed functions in the
   * `functions` list under the `tickFormat` key. The default function displays the
   * data as it is.
   *
   * @default 'default'
   * @see ChartTickFormatFunction
   * @see ChartInterface.functions
   */
  tickFormat?: string;

  /** The labelProps is passed to the label component as it is. */
  labelProps?: ChartLabelProps;

  /**
   * The turncateAt prop defines at what length should be the ticks label turncated.
   * Please not that the charts are not using monospace characters, however it is not
   * possible to inject css onto svg pictures.
   *
   * @example `turncateAt: 2` - when the label would be `My label` it will be turncated to `My...`.
   */
  turncateAt?: number;

  /**
   * When the wrapText is set to true and the turncateAt is set instead of truncating
   * at the position it will insert newlines, wrapping the text. This method also has problems
   * with the non monospace characters used in the charts.
   *
   * @see turncateAt
   * @example `turncateAt: 2; wrapText: true` - when the label would be `My label` it will bemodified to `My\n label`.
   *
   */
  wrapText?: boolean;
}

export interface ChartLegendProps {
  /**
   * The interactive prop defines if the legend is clicable or not.
   * When enabled the user can click on the legend entry and toggle the data serie between
   * hidden and visible.
   *
   * @default false
   */
  interactive?: boolean;

  /** The position prop controlls the position of the legend. */
  position: 'bottom' | 'right';

  /** The orientation prop defines if the legend is vertical or horizontal. */
  orientation: 'horizontal' | 'vertical';

  /**
   * The turncateAt prop defines at what length should be the ticks label turncated.
   * Please not that the charts are not using monospace characters, however it is not
   * possible to inject css onto svg pictures.
   *
   * @example `turncateAt: 2` - when the label would be `My label` it will be turncated to `My...`.
   */
  turncateAt?: number;

  /**
   * When the wrapText is set to true and the turncateAt is set instead of truncating
   * at the position it will insert newlines, wrapping the text. This method also has problems
   * with the non monospace characters used in the charts.
   *
   * @see turncateAt
   * @example `turncateAt: 2; wrapText: true` - when the label would be `My label` it will bemodified to `My\n label`.
   *
   */
  wrapText?: boolean;

  /**
   * The hasTooltip defines if the chart legend entries show tooltip when howered.
   * The tooltip currently only display the tooltipText from the legend entry.
   *
   * @default false
   * @see ChartLegendEntry.tooltipText
   */
  hasTooltip?: boolean;
}

export interface ChartTopLevelElement extends ChartBase {
  /** The kind for a top level element is always `wrapper`. */
  kind: ChartKind.wrapper;

  /** The parent for a top level element is always `null`: no parent. */
  parent: null;

  /**
   * The type prop specifies which kind of wrapper/top level element
   * is the element.
   */
  type: ChartTopLevelType;
}

export interface ChartProps extends Omit<PFChartProps, 'padding'> {
  /**
   * For more clear interface, the option to define only one number for all the sides
   * is removed. This makes sure that the user knows that each of the sides will have
   * most probably different padding (depending on the axes, labels and legends).
   */
  padding?: PaddingPropsOptional;
}

export interface ChartPieProps extends Omit<PFChartPieProps, 'padding'> {
  /**
   * For more clear interface, the option to define only one number for all the sides
   * is removed. This makes sure that the user knows that each of the sides will have
   * most probably different padding (depending on the axes, labels and legends).
   */
  padding?: PaddingPropsOptional;
}

export interface ChartWrapperTooltipProps {
  /**
   * The mouseFollow prop defines if the tooltip should follow the mouse.
   * If disabled the tooltip is dispayed relative to the data point, when
   * enabled it is displaed relative to the mouse.
   */
  mouseFollow?: boolean;

  /**
   * The stickToAxis prop is ues to stick the tooltip to the axis.
   * When set to 'x' for example the mouse will move a vertical line trough
   * the cart and all the data points on that axis will display in the tooltip.
   */
  stickToAxis?: 'x' | 'y';

  /**
   * The cursor prop when enabled adds cursor container to the vornoi container.
   * You probably want to enable this with most of the tooltips.
   *
   * PatternFly Charts documents this behavior in its cursor container.
   *
   * @default false
   */
  cursor?: boolean;

  /**
   * The labelFormat prop defines which label format function will be used.
   * The value has to be in the name one of the passed functions in the
   * `functions` list under the `labelFormat` key.
   *
   * @default 'default'
   * @see ChartLabelFormatFunction
   * @see ChartInterface.functions
   */
  labelFormat?: string;

  /**
   * The legendTooltip prop enables legend like tooltips.
   * When not defiend the tooltips are the basic default ones.
   * The user can define custom values for the tooltip in the object.
   * If no values are given all the values are used from the legend of the
   * chart.
   *
   * In the future this should be moved into a modularized ChartTooltipType.
   *
   * @see https://github.com/brumik/react-json-chart-builder/issues/76
   * @example  `legendTooltip: { titlePropertyForLegend: 'year' }`
   *  Use the values from the chart's legend with the title being the year from the data series.
   * @example  `legendTooltip: {}` - Use the values from the chart's legend
   */
  legendTooltip?: {
    /**
     * The legendData prop can specify which data to use for the tooltip.
     * If none given the data from the chart's legend is used.
     */
    legendData?: ChartLegendTooltipProps['legendData'];

    /**
     * The titlePropertyForLegend defines which field from the data will be used as
     * the title for the toolptip popup.
     */
    titleProperyForLegend?: string;
  };
}

export interface ChartWrapper extends ChartTopLevelElement {
  /**
   * The type of the chart.
   * Great for checking the type in the library and type hinting.
   */
  type: ChartTopLevelType.chart;

  /**
   * The props for the chart wrapper. These props can override the default props from PF charts as
   * well as overwriting most of the previous props defined in this library for greater customizability.
   * Overwriting props like `legend*`, `labels` can result in unexpected behavior.
   */
  props?: ChartProps;

  /**
   * The xAxis prop specifies how the chart's x axis should be rendered.
   */
  xAxis: ChartAxisProps;

  /**
   * The yAxis prop specifies how the chart's y axis should be rendered.
   */
  yAxis: ChartAxisProps;

  /**
   * The legend prop specifies the Legend component for the chart.
   */
  legend?: ChartLegendProps;

  /**
   * The tooltip prop specifies how the chart's tooltip should be rendered.
   */
  tooltip?: ChartWrapperTooltipProps;
}

export interface ChartPie extends ChartTopLevelElement {
  /**
   * The type of the chart.
   * Great for checking the type in the library and type hinting.
   */
  type: ChartTopLevelType.pie;

  /**
   * The props for the pie chart. These props can override the default props from PF charts as
   * well as overwriting most of the previous props defined in this library for greater customizability.
   * Overwriting props like `legend*`, `labels` can result in unexpected behavior.
   */
  props?: ChartPieProps;

  /**
   * The legend prop specifies the Legend component for the pie chart.
   */
  legend?: ChartLegendProps;

  /**
   * The tooltip prop specifies how the pie chart's tooltip should be rendered.
   */
  tooltip?: PFChartTooltipProps;
}

/** All the valid elements that can be top level elements in a chart. */
export type ChartTopSchemaElement = ChartWrapper | ChartPie;

/** All the valid interfaces that can be part of the schema. */
export type ChartSchemaElement = ChartSimple | ChartTopSchemaElement | ChartGroup | ChartStack;

export interface ChartInterface {
  /**
   * Defines the complete schema for the chart.
   */
  schema: ChartSchemaElement[];

  /**
   * Defines all the functions, that the library will use.
   */
  functions: Required<
    Pick<ChartFunctions, 'onClick' | 'axisFormat' | 'labelFormat' | 'tooltipComponent'>
  > &
    Pick<ChartFunctions, 'style' | 'dataComponent'>;

  /**
   * A basic react useState() hook return, containing the data.
   *
   * Defines a state, containing the data. This allows in certain situations the library to update the data.
   * The function can be passed as `() => {}` in cases where the charting library does not needs
   * to update the data.
   */
  dataState: [ChartData, (data: ChartData) => void];
}

// Reexport theme color from PF
export { ChartThemeColor };
