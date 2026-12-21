import { ToolbarFilterType } from '@ansible/ansible-ui-framework';
import { render, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useOrganizationFilters } from './useOrganizationFilters';

const mockQueryOrganizationsByName = vi.fn();
const mockQueryOrganizationsById = vi.fn();

vi.mock('../../../common/useQueryPlatformOptions', () => ({
  useQueryPlatformOptions: vi.fn((options: { valueKey: string }) => {
    if (options.valueKey === 'id') {
      return mockQueryOrganizationsById;
    }
    return mockQueryOrganizationsByName;
  }),
}));

vi.mock('@ansible/common-ui/AsyncQueryLabel', () => ({
  AsyncQueryLabel: ({
    id,
    field,
    url,
  }: {
    id: string;
    field?: string;
    url?: string;
  }) => <div data-testid="async-query-label" data-id={id} data-field={field} data-url={url} />,
}));

describe('useOrganizationFilters', () => {
  it('should return name, id, and description filter keys', () => {
    const { result } = renderHook(() => useOrganizationFilters());

    expect(result.current.map((filter) => filter.key)).toEqual(['name', 'id', 'description']);
  });

  it('should configure live/async name filter for dynamic search parity', () => {
    const { result } = renderHook(() => useOrganizationFilters());
    const nameFilter = result.current.find((filter) => filter.key === 'name');

    expect(nameFilter).toMatchObject({
      key: 'name',
      type: ToolbarFilterType.AsyncMultiSelect,
      query: 'name',
      placeholder: 'Select name',
      queryPlaceholder: 'Loading...',
      queryErrorText: 'Failed to load options.',
      queryOptions: mockQueryOrganizationsByName,
    });
    expect(nameFilter && 'queryLabel' in nameFilter && nameFilter.queryLabel?.('test-org')).toBe(
      'test-org'
    );
  });

  it('should configure async id filter with AsyncQueryLabel for chip display', () => {
    const { result } = renderHook(() => useOrganizationFilters());
    const idFilter = result.current.find((filter) => filter.key === 'id');

    expect(idFilter).toMatchObject({
      key: 'id',
      type: ToolbarFilterType.AsyncMultiSelect,
      query: 'id',
      placeholder: 'Select ID',
      queryPlaceholder: 'Loading...',
      queryErrorText: 'Failed to load options.',
      queryOptions: mockQueryOrganizationsById,
    });

    expect(idFilter && 'queryLabel' in idFilter).toBe(true);
    if (idFilter && 'queryLabel' in idFilter && idFilter.queryLabel) {
      const { getByTestId } = render(<>{idFilter.queryLabel('42')}</>);
      expect(getByTestId('async-query-label')).toHaveAttribute('data-id', '42');
      expect(getByTestId('async-query-label')).toHaveAttribute('data-field', 'name');
    }
  });

  it('should keep description as a contains text filter', () => {
    const { result } = renderHook(() => useOrganizationFilters());
    const descriptionFilter = result.current.find((filter) => filter.key === 'description');

    expect(descriptionFilter).toMatchObject({
      key: 'description',
      type: ToolbarFilterType.MultiText,
      query: 'description__icontains',
      comparison: 'contains',
      placeholder: 'Filter by description',
    });
  });
});
