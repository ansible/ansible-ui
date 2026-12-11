import { describe, expect, it, vi } from 'vitest';
import type { ChartSchemaElement } from '../types';
import { replaceStringsWithFunctions } from './stylePreprocess';

describe('replaceStringsWithFunctions', () => {
  it('returns the original schema when no style functions are configured', () => {
    const schema = [{ id: 1 }] as unknown as ChartSchemaElement[];

    expect(replaceStringsWithFunctions(schema, undefined)).toBe(schema);
    expect(replaceStringsWithFunctions(schema, {})).toBe(schema);
  });

  it('replaces named functions in nested styles and arrays only', () => {
    const schema = [
      {
        style: {
          data: { fill: 'brandFill', stroke: 'literal', opacity: 0.8 },
          labels: ['untouched'],
        },
        nested: { style: { label: { fill: 'brandFill' } } },
        children: [{ style: { data: { stroke: 'brandFill' } } }, null, 'plain text'],
      },
    ] as unknown as ChartSchemaElement[];
    const brandFill = vi.fn(() => 'blue');

    const result = replaceStringsWithFunctions(schema, { brandFill } as never);

    expect(result).not.toBe(schema);
    expect((result[0] as unknown as { style: { data: { fill: unknown } } }).style.data.fill).toBe(
      brandFill
    );
    expect(
      (result[0] as unknown as { nested: { style: { label: { fill: unknown } } } }).nested.style
        .label.fill
    ).toBe(brandFill);
    expect(
      (result[0] as unknown as { children: { style: { data: { stroke: unknown } } }[] }).children[0]
        .style.data.stroke
    ).toBe(brandFill);
    expect(
      (result[0] as unknown as { style: { data: { stroke: string } } }).style.data.stroke
    ).toBe('literal');
  });
});
