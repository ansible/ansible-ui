import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ToolbarDateRangeFilter } from './ToolbarDateRangeFilter';

const defaultOptions = [
  { label: 'Last 7 days', value: 'last7days' },
  { label: 'Last 30 days', value: 'last30days' },
  { label: 'Custom', value: 'custom', isCustom: true },
];

describe('ToolbarDateRangeFilter', () => {
  it('should render preset options in select', async () => {
    const user = userEvent.setup();

    render(
      <ToolbarDateRangeFilter
        placeholder="Select range"
        options={defaultOptions}
        setFilterValues={vi.fn()}
      />
    );

    await user.click(screen.getByText('Select range'));

    expect(screen.getByText('Last 7 days')).toBeInTheDocument();
    expect(screen.getByText('Last 30 days')).toBeInTheDocument();
    expect(screen.getByText('Custom')).toBeInTheDocument();
  });

  it('should call setFilterValues when preset selected', async () => {
    const user = userEvent.setup();
    const setFilterValues = vi.fn();

    render(
      <ToolbarDateRangeFilter
        placeholder="Select range"
        options={defaultOptions}
        setFilterValues={setFilterValues}
      />
    );

    await user.click(screen.getByText('Select range'));
    await user.click(screen.getByText('Last 7 days'));

    expect(setFilterValues).toHaveBeenCalled();
    const setterFn = setFilterValues.mock.calls[0][0] as () => string[];
    expect(setterFn()).toEqual(['last7days']);
  });

  it('should auto-select defaultValue when isRequired and no selection', () => {
    const setFilterValues = vi.fn();

    render(
      <ToolbarDateRangeFilter
        placeholder="Select range"
        options={defaultOptions}
        setFilterValues={setFilterValues}
        isRequired={true}
        defaultValue="last30days"
      />
    );

    expect(setFilterValues).toHaveBeenCalled();
    const setterFn = setFilterValues.mock.calls[0][0] as () => string[];
    expect(setterFn()).toEqual(['last30days']);
  });

  it('should use the first option when a required filter has no defaultValue', () => {
    const setFilterValues = vi.fn();

    render(
      <ToolbarDateRangeFilter
        placeholder="Select range"
        options={defaultOptions}
        setFilterValues={setFilterValues}
        isRequired={true}
      />
    );

    expect(setFilterValues).toHaveBeenCalled();
    const setterFn = setFilterValues.mock.calls[0][0] as () => string[];
    expect(setterFn()).toEqual(['last7days']);
  });

  it('should render DateRange pickers when custom option selected', () => {
    render(
      <ToolbarDateRangeFilter
        placeholder="Select range"
        options={defaultOptions}
        filterValues={['custom']}
        setFilterValues={vi.fn()}
      />
    );

    expect(screen.getByLabelText('Start date')).toBeInTheDocument();
    expect(screen.getByLabelText('End date')).toBeInTheDocument();
  });

  it('should add the start date to custom filter values', async () => {
    const user = userEvent.setup();
    const setFilterValues = vi.fn();

    render(
      <ToolbarDateRangeFilter
        placeholder="Select range"
        options={defaultOptions}
        filterValues={['custom']}
        setFilterValues={setFilterValues}
      />
    );

    await user.type(screen.getByLabelText('Start date'), '2026-11-20');

    expect(setFilterValues).toHaveBeenCalled();
    const updateValues = setFilterValues.mock.calls[
      setFilterValues.mock.calls.length - 1
    ][0] as () => string[];
    expect(updateValues()).toEqual(['custom', '2026-11-20']);
  });

  it('should keep the start date when the end date changes', async () => {
    const user = userEvent.setup();
    const setFilterValues = vi.fn();

    render(
      <ToolbarDateRangeFilter
        placeholder="Select range"
        options={defaultOptions}
        filterValues={['custom', '2026-11-20']}
        setFilterValues={setFilterValues}
      />
    );

    await user.type(screen.getByLabelText('End date'), '2026-11-24');

    expect(setFilterValues).toHaveBeenCalled();
    const updateValues = setFilterValues.mock.calls[
      setFilterValues.mock.calls.length - 1
    ][0] as () => string[];
    expect(updateValues()).toEqual(['custom', '2026-11-20', '2026-11-24']);
  });

  it('should restore retained dates when selecting Custom after a preset', async () => {
    const user = userEvent.setup();
    let filterValues: string[] | undefined = ['custom', '2026-11-20', '2026-11-24'];
    const setFilterValues = vi.fn(
      (updateValues: (previousValues: string[] | undefined) => string[]) => {
        filterValues = updateValues(filterValues);
      }
    );

    const { rerender } = render(
      <ToolbarDateRangeFilter
        placeholder="Select range"
        options={defaultOptions}
        filterValues={filterValues}
        setFilterValues={setFilterValues}
      />
    );
    const renderFilter = () =>
      rerender(
        <ToolbarDateRangeFilter
          placeholder="Select range"
          options={defaultOptions}
          filterValues={filterValues}
          setFilterValues={setFilterValues}
        />
      );

    await user.click(screen.getByText('Custom'));
    await user.click(screen.getByText('Last 7 days'));
    renderFilter();

    await user.click(screen.getByText('Last 7 days'));
    await user.click(screen.getByText('Custom'));
    renderFilter();

    expect(filterValues).toEqual(['custom', '2026-11-20', '2026-11-24']);
    expect(screen.getByLabelText('Start date')).toHaveValue('2026-11-20');
    expect(screen.getByLabelText('End date')).toHaveValue('2026-11-24');
  });
});
