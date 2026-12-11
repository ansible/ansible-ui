/**
 * Currently only for internal usage.
 * The padding props requires all fields to be defined, so the library does not
 * have to worry about the missing fields.
 */
export interface PaddingProps {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/**
 * The user facing padding props defines padding on four sides of the element.
 * The missing fields are filled in the appcilation early on.
 */
export interface PaddingPropsOptional {
  top?: number;
  bottom?: number;
  left?: number;
  right?: number;
}

/**
 * This enum defines the possible chart kinds, which are used to compose the hierarchy of
 * the chart elements.
 */
export enum ChartKind {
  simple = 'simple',
  group = 'group',
  stack = 'stack',
  wrapper = 'wrapper',
}

/**
 * This enum specifies all the valid chart types.
 * These chart types have to be used with the `simple` chart kind.
 */
export enum ChartType {
  bar = 'bar',
  line = 'line',
  area = 'area',
  scatter = 'scatter',
}

/**
 * This enum contains all the possible top level chart types.
 * These chart types have to be used with the `wrapper` chart kind.
 */
export enum ChartTopLevelType {
  chart = 'chart',
  pie = 'pie',
}

/**
 * The ChartDataSerie is used to define one data serie for a chart.
 * This serie then can be displayed as one of the ChartTypes.
 *
 * @see ChartType
 */
export interface ChartDataSerie {
  /**
   * The data for the serie. This is an array of objects, where each object
   * represents one data point.
   */
  serie: Record<string, string | number | null | undefined>[];

  /**
   * The hidden prop defines if the serie is currently visible in the chart.
   * This is used to hide the serie in group and stacked charts.
   * This prop is one of the props that the library changes when the legend is
   * clicked (it is only possible when the legend is interactive).
   *
   * @see ChartLegendProps
   */
  hidden: boolean;

  /**
   * Unique name for the series. This name is used internally do differenciate
   * and reference the series.
   */
  name: string;
}

export type ChartPieDatum = Record<string, string | number | boolean | null | undefined>;

/**
 * The ChartLegendEntry defines a single entry in the legend.
 */
export type ChartLegendEntry = {
  /**
   * The name prop defines the displayed name for the entry.
   */
  name: string;

  /**
   * The childName prop defines the name of the connected serie.
   * This is used in the interactive legend to reference the correct
   * series when the legend is clicked.
   *
   * @see ChartLegendProps
   * @see ChartDataSerie
   */
  childName?: string;

  /**
   * The tooltipText prop defines the tooltip when hoverin over the legend
   * entry. If not defined the default tootilp is the name.
   *
   * It is advised to add the name to the tooltip when not wrapping the legend.
   * Otherwise the name could be too long to display and the users will
   * have no way to read it in the whole length.
   */
  tooltipText?: string;

  /**
   * The rest prop is used to pass any other props to the legend entry.
   * This prop will not overwrite the custom functionality added by the library.
   */
  [key: string]: string | number | undefined;
};

/**
 * The ChartData is used to define the complete data for a chart.
 */
export interface ChartData {
  /**
   * The series prop should contain all the series used in the chart.
   *
   * @see ChartDataSerie
   */
  series: ChartDataSerie[];

  /**
   * The legend prop should contain all the legend entries for the chart.
   * The order of the array does matter, as it will be displated in that same order.
   */
  legend?: ChartLegendEntry[];
}

export interface ChartBase {
  /**
   * The id props specifies the *unique* id for the given element in the schema.
   * Used in the library to reference the element in the schema.
   */
  id: number;

  /**
   * The kind prop specifies what part of the chart is the element.
   */
  kind: ChartKind;

  /**
   * The parent prop specifies which element is the parent for the
   * current element. In case of `null` the element is top level element.
   */
  parent: number | null;
}
