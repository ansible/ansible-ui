import { ITableColumn } from '@ansible/ansible-ui-framework';
import { render, renderHook, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, test } from 'vitest';
import { Instance } from '../../../interfaces/Instance';
import { useInstancesColumns } from './useInstancesColumns';

function testInstance(overrides: Partial<Instance> = {}): Instance {
  return {
    id: 1,
    hostname: 'awx-node-1',
    node_type: 'execution',
    node_state: 'ready',
    health_check_pending: false,
    enabled: true,
    capacity: 100,
    consumed_capacity: 20,
    percent_capacity_remaining: 80,
    mem_capacity: 0,
    cpu_capacity: 0,
    capacity_adjustment: '1.0',
    jobs_running: 0,
    jobs_total: 0,
    memory: 0,
    managed_by_policy: false,
    ...overrides,
  } as Instance;
}

function columnCell(column: ITableColumn<Instance>, instance: Instance) {
  if (typeof column.cell !== 'function') {
    throw new Error('Expected column cell to be a function');
  }
  return column.cell(instance);
}

describe('useInstancesColumns', () => {
  test('returns instance table columns', () => {
    const { result } = renderHook(() => useInstancesColumns(), {
      wrapper: ({ children }) => <MemoryRouter>{children}</MemoryRouter>,
    });

    expect(result.current.map((column) => column.header)).toEqual([
      'Name',
      'Status',
      'Node type',
      'Capacity adjustment',
      'Used capacity',
      'Running jobs',
      'Total jobs',
      'Memory',
      'Policy type',
      'Created',
      'Last modified',
    ]);
  });

  test('renders unavailable used capacity for disabled instances', () => {
    const { result } = renderHook(() => useInstancesColumns(), {
      wrapper: ({ children }) => <MemoryRouter>{children}</MemoryRouter>,
    });
    const usedCapacityColumn = result.current.find((column) => column.header === 'Used capacity');
    expect(usedCapacityColumn).toBeDefined();

    render(
      <MemoryRouter>
        {columnCell(usedCapacityColumn as ITableColumn<Instance>, testInstance({ enabled: false }))}
      </MemoryRouter>
    );

    const unavailable = screen.getByText('Unavailable');
    expect(unavailable).toHaveClass('pf-v6-u-text-color-status-danger');
  });

  test('renders dotted node type label', () => {
    const { result } = renderHook(() => useInstancesColumns(), {
      wrapper: ({ children }) => <MemoryRouter>{children}</MemoryRouter>,
    });
    const nodeTypeColumn = result.current.find((column) => column.header === 'Node type');
    expect(nodeTypeColumn).toBeDefined();

    render(
      <MemoryRouter>
        {columnCell(
          nodeTypeColumn as ITableColumn<Instance>,
          testInstance({ node_type: 'hybrid' })
        )}
      </MemoryRouter>
    );

    expect(screen.getByText('Hybrid')).toHaveStyle({ textDecoration: 'underline dotted' });
  });
});
