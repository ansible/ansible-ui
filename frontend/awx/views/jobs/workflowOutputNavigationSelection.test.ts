import { describe, expect, it } from 'vitest';
import type { WorkflowJobNode } from '../../interfaces/WorkflowNode';
import { getWorkflowOutputNavigationSelectionUpdate } from './workflowOutputNavigationSelection';

const workflowNodes = [
  { id: 1, job: '100', summary_fields: { job: { status: 'successful' } } },
  { id: 2, job: '101', summary_fields: { job: { status: 'error' } } },
] as WorkflowJobNode[];

const flatStatuses = ['failed', 'successful', 'error'];
const statuses = { failed: ['error', 'failed'], successful: ['successful'] };

describe('getWorkflowOutputNavigationSelectionUpdate', () => {
  it('returns null when the select value is undefined', () => {
    expect(
      getWorkflowOutputNavigationSelectionUpdate({
        selected: undefined,
        rawValue: undefined,
        workflowNodes,
        flatStatuses,
        statuses,
        currentJobId: '999',
      })
    ).toBeNull();
  });

  it('clears the filter when the same status is selected again', () => {
    expect(
      getWorkflowOutputNavigationSelectionUpdate({
        selected: 'failed',
        rawValue: 'failed',
        workflowNodes,
        flatStatuses,
        statuses,
        currentJobId: '999',
      })
    ).toEqual({ selected: undefined, filteredNodes: workflowNodes });
  });

  it('only updates selected when a workflow node label is chosen', () => {
    expect(
      getWorkflowOutputNavigationSelectionUpdate({
        selected: undefined,
        rawValue: 'successful-node',
        workflowNodes,
        flatStatuses,
        statuses,
        currentJobId: '999',
      })
    ).toEqual({ selected: 'successful-node' });
  });

  it('filters nodes for failed statuses including error', () => {
    expect(
      getWorkflowOutputNavigationSelectionUpdate({
        selected: undefined,
        rawValue: 'failed',
        workflowNodes,
        flatStatuses,
        statuses,
        currentJobId: '999',
      })
    ).toEqual({
      selected: 'failed',
      filteredNodes: [workflowNodes[1]],
    });
  });

  it('excludes the current job output from filtered results', () => {
    expect(
      getWorkflowOutputNavigationSelectionUpdate({
        selected: undefined,
        rawValue: 'successful',
        workflowNodes,
        flatStatuses,
        statuses,
        currentJobId: '100',
      })
    ).toEqual({
      selected: 'successful',
      filteredNodes: [],
    });
  });
});
