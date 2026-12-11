import type { WorkflowJobNode } from '../../interfaces/WorkflowNode';

export interface WorkflowOutputNavigationSelectionUpdate {
  selected: string | undefined;
  filteredNodes?: WorkflowJobNode[];
}

export function getWorkflowOutputNavigationSelectionUpdate(params: {
  selected: string | undefined;
  rawValue: string | number | undefined;
  workflowNodes: WorkflowJobNode[];
  flatStatuses: string[];
  statuses: Record<string, string[]>;
  currentJobId: string | undefined;
}): WorkflowOutputNavigationSelectionUpdate | null {
  const { selected, rawValue, workflowNodes, flatStatuses, statuses, currentJobId } = params;

  if (typeof rawValue === 'undefined') {
    return null;
  }

  const value = rawValue.toString();

  if (value === selected) {
    return { selected: undefined, filteredNodes: workflowNodes };
  }

  if (!flatStatuses.includes(value)) {
    return { selected: value };
  }

  return {
    selected: value,
    filteredNodes: workflowNodes.filter(
      (node) =>
        node.summary_fields?.job?.status &&
        statuses[value].includes(node.summary_fields?.job?.status) &&
        node.job?.toString() !== currentJobId
    ),
  };
}
