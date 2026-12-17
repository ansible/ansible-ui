import type { ChartFunctions, ChartSchemaElement } from '../types';

type StyleFunctions = NonNullable<ChartFunctions['style']>;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const replaceStyleFunction = (
  style: Record<string, unknown>,
  functions: StyleFunctions
): Record<string, unknown> => {
  const functionNames = new Set(Object.keys(functions));
  Object.values(style).forEach((styleValue) => {
    if (!isRecord(styleValue)) return;

    Object.entries(styleValue).forEach(([stylingKey, value]) => {
      if (typeof value === 'string' && functionNames.has(value)) {
        styleValue[stylingKey] = functions[value];
      }
    });
  });
  return style;
};

const recursiveReplace = <T extends object>(item: T, functions: StyleFunctions): T => {
  const record = item as Record<string, unknown>;
  Object.entries(record).forEach(([key, value]) => {
    if (key === 'style' && isRecord(value)) {
      record[key] = replaceStyleFunction(value, functions);
    } else if (Array.isArray(value)) {
      const entries: unknown[] = value;
      record[key] = entries.map((entry: unknown) =>
        isRecord(entry) ? recursiveReplace(entry, functions) : entry
      );
    } else if (isRecord(value)) {
      record[key] = recursiveReplace(value, functions);
    }
  });
  return item;
};

export const replaceStringsWithFunctions = (
  schema: ChartSchemaElement[],
  functions: ChartFunctions['style']
): ChartSchemaElement[] => {
  const styleFunctions = functions ?? {};
  if (Object.keys(styleFunctions).length < 1) return schema;

  return schema.map((item) => recursiveReplace(item, styleFunctions));
};
