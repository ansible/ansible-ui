import type { ReactNode } from 'react';
import { Suspense } from 'react';
import { render } from '@testing-library/react';
import type { WorkflowJobTemplate } from '../../../interfaces/WorkflowJobTemplate';
import type { WorkflowNode } from '../../../interfaces/WorkflowNode';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const visualizations: Array<{
    addEventListener: ReturnType<typeof vi.fn>;
    fromModel: ReturnType<typeof vi.fn>;
    getGraph: ReturnType<typeof vi.fn>;
    removeEventListener: ReturnType<typeof vi.fn>;
  }> = [];
  const createVisualization = vi.fn(() => {
    const graph = {
      fit: vi.fn(),
      getNodes: vi.fn(() => []),
      layout: vi.fn(),
      reset: vi.fn(),
      scaleBy: vi.fn(),
    };
    const visualization = {
      addEventListener: vi.fn(),
      fromModel: vi.fn(),
      getGraph: vi.fn(() => graph),
      getState: vi.fn(() => ({ selectedIds: [] })),
      registerComponentFactory: vi.fn(),
      registerLayoutFactory: vi.fn(),
      removeEventListener: vi.fn(),
      toModel: vi.fn(() => ({ graph: { visible: true } })),
    };
    visualizations.push(visualization);
    return visualization;
  });

  return {
    createEdge: vi.fn((_source: string, target: string) => ({ target })),
    createNodeComponent: vi.fn(),
    createVisualization,
    dedupeOldNodes: vi.fn(),
    visualizations,
  };
});

vi.mock('@patternfly/react-topology', () => ({
  ComponentFactory: vi.fn(),
  DagreLayout: vi.fn(),
  DefaultGroup: () => null,
  GraphComponent: () => null,
  LabelPosition: { bottom: 'bottom' },
  ModelKind: { graph: 'graph', node: 'node', edge: 'edge' },
  NodeShape: { circle: 'circle' },
  NodeStatus: { default: 'default' },
  SELECTION_EVENT: 'selection',
  TopologyControlBar: 'div',
  TopologyView: 'div',
  Visualization: vi.fn(function MockVisualization() {
    return mocks.createVisualization();
  }),
  VisualizationProvider: ({ children }: { children: ReactNode }) => children,
  VisualizationSurface: 'div',
  action: (callback: () => void) => callback,
  createTopologyControlButtons: vi.fn(() => []),
  defaultControlButtonsOptions: {},
  observer: (component: unknown) => component,
  withContextMenu: () => (component: unknown) => component,
  withPanZoom: () => (component: unknown) => component,
  withSelection: () => (component: unknown) => component,
  useVisualizationController: () => mocks.visualizations[0],
}));

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (value: string) => value }) }));

vi.mock('@ansible/ansible-ui-framework/components/EmptyStateNoData', () => ({
  EmptyStateNoData: () => null,
}));

vi.mock('../../../views/jobs/WorkflowOutput/WorkflowOutput', () => ({ greyBadgeLabel: {} }));

vi.mock('./components', () => ({
  AddNodeButton: () => null,
  CustomEdge: () => null,
  EdgeContextMenu: () => null,
  Legend: () => null,
  Sidebar: () => null,
  ToolbarHeader: () => null,
  WorkflowVisualizerToolbar: () => null,
}));

vi.mock('./hooks', () => ({
  useCreateEdge: () => mocks.createEdge,
  useDedupeOldNodes: () => mocks.dedupeOldNodes,
  useRemoveGraphElements: () => ({ removeLink: vi.fn(), removeNodes: vi.fn() }),
}));

vi.mock('./hooks/useCreateNodeComponent', () => ({
  useCreateNodeComponent: () => mocks.createNodeComponent,
}));

import { WorkflowTopology } from './WorkflowTopology';

const template = {
  summary_fields: { user_capabilities: { edit: true, start: true } },
} as WorkflowJobTemplate;

const node = {
  id: 1,
  identifier: 'node-one',
  success_nodes: [],
  failure_nodes: [],
  always_nodes: [],
} as unknown as WorkflowNode;

const suspend = new Promise<never>(() => undefined);

const SuspendAfterTopology = () => {
  throw suspend;
};

describe('WorkflowTopology visualization lifecycle', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.visualizations.length = 0;
  });

  it('does not create a visualization for a render that never commits', () => {
    render(
      <Suspense fallback={<div>Loading topology</div>}>
        <WorkflowTopology data={{ workflowNodes: [], template }} />
        <SuspendAfterTopology />
      </Suspense>
    );

    expect(mocks.createVisualization).not.toHaveBeenCalled();
  });

  it('preserves one visualization while replacing and cleaning up the selection handler', () => {
    const { rerender, unmount } = render(
      <WorkflowTopology data={{ workflowNodes: [], template }} />
    );
    const visualization = mocks.visualizations[0];

    expect(visualization).toBeDefined();
    expect(mocks.createVisualization).toHaveBeenCalledTimes(1);
    expect(visualization?.fromModel).toHaveBeenCalledWith(expect.any(Object), false);

    const firstListener = visualization?.addEventListener.mock.calls[0]?.[1] as
      | ((selection: unknown) => void)
      | undefined;
    expect(firstListener).toEqual(expect.any(Function));

    rerender(<WorkflowTopology data={{ workflowNodes: [node], template }} />);

    expect(mocks.createVisualization).toHaveBeenCalledTimes(1);
    expect(visualization?.removeEventListener).toHaveBeenCalledWith('selection', firstListener);
    expect(visualization?.addEventListener).toHaveBeenCalledTimes(2);

    const updatedListener = visualization?.addEventListener.mock.calls[1]?.[1] as
      | ((selection: unknown) => void)
      | undefined;
    const updatedModel = visualization?.fromModel.mock.calls
      .filter(([, isUpdate]) => isUpdate)
      .at(-1)?.[0] as { nodes?: Array<{ id: string }> } | undefined;
    expect(updatedModel?.nodes?.map(({ id }) => id)).toContain('1');

    unmount();

    expect(visualization?.removeEventListener).toHaveBeenCalledWith('selection', updatedListener);
  });
});
