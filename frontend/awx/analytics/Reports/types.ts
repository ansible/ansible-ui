import type { ChartSchemaElement, ChartType } from '../chartBuilder';
import type { ChartLegendEntry } from '../chartBuilder';
import { TagName } from './constants';

export type AttributesType = { key: string; value: string }[];
export type SchemaFnc = (props: {
  label?: string;
  y?: string;
  xTickFormat?: string;
  chartType?: ChartType;
}) => ChartSchemaElement[];

export interface TemplateChartLegendEntry extends ChartLegendEntry {
  id: number;
  enabled: number;
  monetary_gain: number;
  manual_effort_minutes: number;
  successful_hosts_total: number;
  elapsed: number;
  template_success_rate: number;
  successful_hosts_savings: number;
  failed_hosts_total: number;
  total_count: number;
  total_org_count: number;
  total_cluster_count: number;
  total_inventory_count: number;
  host_count: number;
}

export interface Tag {
  key: TagName;
  name: string;
  description: string;
}
