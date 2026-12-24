import { describe, expect, it } from 'vitest';
import { buildInventoryStatusCellProps } from './useInventoriesColumns';

type TestInventory = {
  has_inventory_sources: boolean;
  inventory_sources_with_failures: number;
  status?: string;
};

function createTestInventory(overrides: Partial<TestInventory> = {}): TestInventory {
  return {
    has_inventory_sources: true,
    inventory_sources_with_failures: 0,
    ...overrides,
  };
}

describe('buildInventoryStatusCellProps', () => {
  it('reports sync failures when sources have failures', () => {
    // AAP-94051: the status cell shows 'error' but the tooltip used to claim
    // there were no sync failures. The tooltip must agree with the status.
    const props = buildInventoryStatusCellProps(
      createTestInventory({ inventory_sources_with_failures: 2 })
    );
    expect(props.status).toBe('error');
    expect(props.tooltipKey).toBe('hasFailures');
  });

  it('shows the no-failures tooltip when all sources synced', () => {
    const props = buildInventoryStatusCellProps(createTestInventory());
    expect(props.status).toBe('successful');
    expect(props.tooltipKey).toBe('noFailures');
  });

  it('shows the not-configured tooltip without inventory sources', () => {
    const props = buildInventoryStatusCellProps(
      createTestInventory({ has_inventory_sources: false })
    );
    expect(props.status).toBe('disabled');
    expect(props.tooltipKey).toBe('notConfigured');
  });

  it('reports failures from a live websocket status', () => {
    const props = buildInventoryStatusCellProps(
      createTestInventory({ inventory_sources_with_failures: 0, status: 'error' })
    );
    expect(props.status).toBe('error');
    expect(props.tooltipKey).toBe('hasFailures');
  });

  it('keeps the no-failures tooltip while a sync is running', () => {
    const props = buildInventoryStatusCellProps(
      createTestInventory({ inventory_sources_with_failures: 0, status: 'running' })
    );
    expect(props.status).toBe('running');
    expect(props.tooltipKey).toBe('noFailures');
  });
});
