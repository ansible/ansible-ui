import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import {
  IPageActionButton,
  IPageActionDropdown,
  PageActionSelection,
  PageActionType,
  ToolbarFilterType,
} from '@ansible/ansible-ui-framework';
import type { IFilterState, IToolbarFilter } from '@ansible/ansible-ui-framework';
import { AutomationDashboardDateRangeFilterPresets } from '../constants';
import type { IDashboardFilterSet, IJobTemplate } from '../types';
import {
  IDashboardReportAction,
  useAutomationDashboardToolbarActions,
} from './useAutomationDashboardToolbarActions';

type Dropdown = IPageActionDropdown<IJobTemplate>;

const { mockStatus } = vi.hoisted(() => ({ mockStatus: vi.fn() }));
vi.mock('./useAutomationDashboardCollectionStatus', () => ({
  useAutomationDashboardCollectionStatus: mockStatus,
}));

// ─── Mocks ────────────────────────────────────────────────────────────────────

const { mockCreateFn, mockUpdateFn, mockRemoveFn, mockActiveAwxUser } = vi.hoisted(() => ({
  mockCreateFn: vi.fn(),
  mockUpdateFn: vi.fn(),
  mockRemoveFn: vi.fn(),
  mockActiveAwxUser: { is_superuser: true },
}));

vi.mock('./useCreateToolbarFilterSet', () => ({
  useCreateToolbarFilterSet: vi.fn(() => mockCreateFn),
}));

vi.mock('./useUpdateToolbarFilterSet', () => ({
  useUpdateToolbarFilterSet: vi.fn(() => mockUpdateFn),
}));

vi.mock('./useRemoveToolbarFilterSet', () => ({
  useRemoveToolbarFilterSet: vi.fn(() => mockRemoveFn),
}));

vi.mock('../../../common/useAwxActiveUser', () => ({
  useAwxActiveUser: vi.fn(() => ({ activeAwxUser: mockActiveAwxUser })),
}));

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const defaultFilterState: IFilterState = {
  period: [AutomationDashboardDateRangeFilterPresets.last_7_days],
};

const nonDefaultFilterState: IFilterState = {
  period: [AutomationDashboardDateRangeFilterPresets.last_30_days],
};

const invalidCustomRangeFilterState: IFilterState = {
  period: ['custom'],
};

const validCustomRangeFilterState: IFilterState = {
  period: ['custom', '2024-01-01'],
};

const requiredDateRangeToolbarFilters: IToolbarFilter[] = [
  {
    type: ToolbarFilterType.DateRange,
    key: 'period',
    label: 'Period',
    query: 'period',
    options: [
      { label: 'Last 7 days', value: AutomationDashboardDateRangeFilterPresets.last_7_days },
      { label: 'Custom', value: 'custom', isCustom: true },
    ],
    placeholder: 'Filter by period',
    isRequired: true,
  },
];

const filterSet: IDashboardFilterSet = {
  id: 1,
  name: 'Report A',
  filters: '{}',
  is_default: false,
};

const mockOnDelete = vi.fn();
const mockOnSave = vi.fn();

function renderActions(
  filterState: IFilterState | undefined,
  selectedFilterSet: IDashboardFilterSet | undefined,
  toolbarFilters?: IToolbarFilter[],
  isStartDateIncomplete?: boolean
) {
  return renderHook(() =>
    useAutomationDashboardToolbarActions({
      filterState,
      toolbarFilters,
      isStartDateIncomplete,
      selectedFilterSet,
      onDelete: mockOnDelete,
      onSave: mockOnSave,
    })
  ).result.current;
}

function getDropdownSubAction(action: Dropdown, label: string): IDashboardReportAction {
  expect(action.type).toBe(PageActionType.Dropdown);
  const sub = action.actions.find(
    (a): a is IDashboardReportAction => a.type !== PageActionType.Seperator && a.label === label
  );
  expect(sub).toBeDefined();
  return sub!;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('useAutomationDashboardToolbarActions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockActiveAwxUser.is_superuser = true;
    mockStatus.mockReturnValue({ collectionStatus: {} });
  });

  test.each([
    { name: 'viewer', editA: false, saved: ['1'], current: ['1'], enabled: [false, false, false] },
    {
      name: 'editor within A',
      editA: true,
      saved: ['1'],
      current: ['1'],
      enabled: [true, true, true],
    },
    {
      name: 'narrow A+B to A',
      editA: true,
      saved: ['1', '2'],
      current: ['1'],
      enabled: [true, false, false],
    },
    {
      name: 'widen A to A+B',
      editA: true,
      saved: ['1'],
      current: ['1', '2'],
      enabled: [false, false, true],
    },
    {
      name: 'unfiltered mixed scope',
      editA: true,
      saved: [],
      current: [],
      enabled: [false, false, false],
    },
  ])('$name: gates create, update and delete separately', ({ editA, saved, current, enabled }) => {
    mockActiveAwxUser.is_superuser = false;
    mockStatus.mockReturnValue({
      collectionStatus: {
        scope: 'organization',
        organizations: [
          { id: 1, name: 'A', can_edit: editA },
          { id: 2, name: 'B', can_edit: false },
        ],
      },
    });
    const [dropdown] = renderActions(
      { ...nonDefaultFilterState, organization: current },
      { ...filterSet, filters: JSON.stringify({ organization: saved }) }
    );
    const labels = ['Create new report', 'Update report', 'Delete report'];
    expect(
      labels.map((label) => !getDropdownSubAction(dropdown as Dropdown, label).isDisabled)
    ).toEqual(enabled);
  });

  describe('when no selectedFilterSet', () => {
    test('should return a single Button action', () => {
      const actions = renderActions(defaultFilterState, undefined);

      expect(actions).toHaveLength(1);
      expect(actions[0].type).toBe(PageActionType.Button);
    });

    test('should not describe the standalone "Create new report" button', () => {
      const action = renderActions(nonDefaultFilterState, undefined)[0] as IDashboardReportAction;

      expect(action.description).toBeUndefined();
    });

    test('should label the button "Create new report"', () => {
      const action = renderActions(defaultFilterState, undefined)[0] as IPageActionButton;

      expect(action.label).toBe('Create new report');
    });

    test('should have None selection', () => {
      const action = renderActions(defaultFilterState, undefined)[0] as IPageActionButton;

      expect(action.selection).toBe(PageActionSelection.None);
    });

    test('should disable the button when filter state equals the default', () => {
      const action = renderActions(defaultFilterState, undefined)[0] as IPageActionButton;

      expect(action.isDisabled).toBeTruthy();
    });

    test('should enable the button when filter state differs from the default', () => {
      const action = renderActions(nonDefaultFilterState, undefined)[0] as IPageActionButton;

      expect(action.isDisabled).toBeFalsy();
    });

    test('should disable the button with admin-only message when user is not a superuser', () => {
      mockActiveAwxUser.is_superuser = false;

      const action = renderActions(nonDefaultFilterState, undefined)[0] as IPageActionButton;

      expect(action.isDisabled).toBe('Only administrators can save reports');
    });

    test('should disable the button even on non-default filter state when user is not a superuser', () => {
      mockActiveAwxUser.is_superuser = false;

      const action = renderActions(nonDefaultFilterState, undefined)[0] as IPageActionButton;

      expect(action.isDisabled).toBeTruthy();
    });

    test('should call createToolbarFilterSet on click', () => {
      const action = renderActions(nonDefaultFilterState, undefined)[0] as IPageActionButton;
      action.onClick();
      expect(mockCreateFn).toHaveBeenCalledWith(nonDefaultFilterState);
    });

    test('should disable the button with an invalid-filter message when a required custom date range has no start date', () => {
      const action = renderActions(
        invalidCustomRangeFilterState,
        undefined,
        requiredDateRangeToolbarFilters
      )[0] as IPageActionButton;

      expect(action.isDisabled).toBe('Enter a valid custom date range before saving');
    });

    test('should enable the button when the required custom date range has a valid start date', () => {
      const action = renderActions(
        validCustomRangeFilterState,
        undefined,
        requiredDateRangeToolbarFilters
      )[0] as IPageActionButton;

      expect(action.isDisabled).toBeFalsy();
    });
  });

  describe('when selectedFilterSet is defined', () => {
    test('should return a single Dropdown action', () => {
      const actions = renderActions(defaultFilterState, filterSet);

      expect(actions).toHaveLength(1);
      expect(actions[0].type).toBe(PageActionType.Dropdown);
    });

    test('should label the dropdown "Report actions"', () => {
      const action = renderActions(defaultFilterState, filterSet)[0] as Dropdown;

      expect(action.label).toBe('Report actions');
    });

    test('should never disable the dropdown itself', () => {
      const action = renderActions(defaultFilterState, filterSet)[0] as Dropdown;

      expect(action.isDisabled).toBeFalsy();
    });

    test('should disable "Create new report" when filter state equals the default', () => {
      const action = renderActions(defaultFilterState, filterSet)[0] as Dropdown;
      const subAction = getDropdownSubAction(action, 'Create new report');
      expect(subAction?.isDisabled).toBeTruthy();
    });

    test('should enable "Create new report" when filter state differs from the default', () => {
      const action = renderActions(nonDefaultFilterState, filterSet)[0] as Dropdown;
      const subAction = getDropdownSubAction(action, 'Create new report');
      expect(subAction?.isDisabled).toBeFalsy();
    });

    test('should keep "Update report" enabled when filter state equals the default', () => {
      const action = renderActions(defaultFilterState, filterSet)[0] as Dropdown;
      const subAction = getDropdownSubAction(action, 'Update report');
      expect(subAction?.isDisabled).toBeFalsy();
    });

    test('should keep "Update report" enabled when filter state differs from the default', () => {
      const action = renderActions(nonDefaultFilterState, filterSet)[0] as Dropdown;
      const subAction = getDropdownSubAction(action, 'Update report');
      expect(subAction?.isDisabled).toBeFalsy();
    });

    test('should disable "Update report" with an invalid-filter message when a required custom date range is invalid', () => {
      const action = renderActions(
        invalidCustomRangeFilterState,
        filterSet,
        requiredDateRangeToolbarFilters
      )[0] as Dropdown;
      const subAction = getDropdownSubAction(action, 'Update report');
      expect(subAction?.isDisabled).toBe('Enter a valid custom date range before updating');
    });

    test('should enable "Update report" once the required custom date range becomes valid', () => {
      const action = renderActions(
        validCustomRangeFilterState,
        filterSet,
        requiredDateRangeToolbarFilters
      )[0] as Dropdown;
      const subAction = getDropdownSubAction(action, 'Update report');
      expect(subAction?.isDisabled).toBeFalsy();
    });

    test('should disable "Create new report" and "Update report" while the start date is incomplete', () => {
      const action = renderActions(
        validCustomRangeFilterState,
        filterSet,
        requiredDateRangeToolbarFilters,
        true
      )[0] as Dropdown;

      expect(getDropdownSubAction(action, 'Create new report').isDisabled).toBe(
        'Enter a valid custom date range before saving'
      );
      expect(getDropdownSubAction(action, 'Update report').isDisabled).toBe(
        'Enter a valid custom date range before updating'
      );
      expect(getDropdownSubAction(action, 'Delete report').isDisabled).toBeFalsy();
    });

    test('should disable "Delete report" with admin-only message when user is not a superuser', () => {
      mockActiveAwxUser.is_superuser = false;
      const action = renderActions(defaultFilterState, filterSet)[0] as Dropdown;
      const subAction = getDropdownSubAction(action, 'Delete report');
      expect(subAction?.isDisabled).toBe('Only administrators can delete reports');
    });

    test('should enable "Delete report" for superusers', () => {
      const action = renderActions(defaultFilterState, filterSet)[0] as Dropdown;
      const subAction = getDropdownSubAction(action, 'Delete report');
      expect(subAction?.isDisabled).toBeFalsy();
    });

    test('should keep "Delete report" enabled when a required custom date range is invalid', () => {
      const action = renderActions(
        invalidCustomRangeFilterState,
        filterSet,
        requiredDateRangeToolbarFilters
      )[0] as Dropdown;
      const subAction = getDropdownSubAction(action, 'Delete report');
      expect(subAction?.isDisabled).toBeFalsy();
    });

    test('should disable "Create new report" with admin-only message when user is not a superuser', () => {
      mockActiveAwxUser.is_superuser = false;
      const action = renderActions(nonDefaultFilterState, filterSet)[0] as Dropdown;
      const subAction = getDropdownSubAction(action, 'Create new report');
      expect(subAction?.isDisabled).toBe('Only administrators can save reports');
    });

    test('should disable "Update report" with admin-only message when user is not a superuser', () => {
      mockActiveAwxUser.is_superuser = false;
      const action = renderActions(nonDefaultFilterState, filterSet)[0] as Dropdown;
      const subAction = getDropdownSubAction(action, 'Update report');
      expect(subAction?.isDisabled).toBe('Only administrators can save reports');
    });

    test('should disable "Update report" with admin-only message even when the filter state is default', () => {
      mockActiveAwxUser.is_superuser = false;
      const action = renderActions(defaultFilterState, filterSet)[0] as Dropdown;
      const subAction = getDropdownSubAction(action, 'Update report');
      expect(subAction?.isDisabled).toBe('Only administrators can save reports');
    });

    test('should contain exactly 3 sub-actions and a separator', () => {
      const action = renderActions(defaultFilterState, filterSet)[0] as Dropdown;
      expect(action.type).toBe(PageActionType.Dropdown);
      expect(action.actions).toHaveLength(4);
      expect(action.actions.filter((a) => a.type !== PageActionType.Seperator)).toHaveLength(3);
    });

    test('should place the separator directly before "Delete report"', () => {
      const action = renderActions(defaultFilterState, filterSet)[0] as Dropdown;
      const labels = action.actions.map((a) =>
        a.type === PageActionType.Seperator ? 'separator' : a.label
      );
      expect(labels).toEqual(['Create new report', 'Update report', 'separator', 'Delete report']);
    });

    test('should describe "Create new report"', () => {
      const action = renderActions(nonDefaultFilterState, filterSet)[0] as Dropdown;
      const subAction = getDropdownSubAction(action, 'Create new report');
      expect(subAction.description).toBe('Save the current filter set as a new report');
    });

    test('should describe "Update report"', () => {
      const action = renderActions(nonDefaultFilterState, filterSet)[0] as Dropdown;
      const subAction = getDropdownSubAction(action, 'Update report');
      expect(subAction.description).toBe(
        "Replace this report's saved filters with the current view"
      );
    });

    test('should not describe "Delete report"', () => {
      const action = renderActions(nonDefaultFilterState, filterSet)[0] as Dropdown;
      const subAction = getDropdownSubAction(action, 'Delete report');
      expect(subAction.description).toBeUndefined();
    });

    test('should keep the default-filters tooltip on "Create new report"', () => {
      const action = renderActions(defaultFilterState, filterSet)[0] as Dropdown;
      const subAction = getDropdownSubAction(action, 'Create new report');
      expect(subAction.isDisabled).toBe('Modify filters before saving as a report');
    });

    test('should not count values that select nothing as modified filters', () => {
      const templateFilter: IToolbarFilter = {
        type: ToolbarFilterType.AsyncMultiSelect,
        key: 'template',
        label: 'Template',
        query: 'template',
        placeholder: 'Select template',
        queryOptions: vi.fn(),
        queryLabel: vi.fn(),
      };
      const action = renderActions(
        { ...defaultFilterState, excluded_template: ['5'], template__all: ['', '1-abc'] },
        filterSet,
        [templateFilter]
      )[0] as Dropdown;
      const subAction = getDropdownSubAction(action, 'Create new report');
      expect(subAction.isDisabled).toBe('Modify filters before saving as a report');
    });

    test('should include "Create new report", "Update report", "Delete report" sub-actions', () => {
      const action = renderActions(defaultFilterState, filterSet)[0] as Dropdown;
      expect(action.type).toBe(PageActionType.Dropdown);

      const labels = action.actions.flatMap((a) =>
        a.type === PageActionType.Seperator ? [] : [a.label]
      );
      expect(labels).toContain('Create new report');
      expect(labels).toContain('Update report');
      expect(labels).toContain('Delete report');
    });

    test('should call createToolbarFilterSet when "Create new report" is clicked', () => {
      const action = renderActions(nonDefaultFilterState, filterSet)[0] as Dropdown;
      const subAction = getDropdownSubAction(action, 'Create new report');
      subAction?.onClick();
      expect(mockCreateFn).toHaveBeenCalledWith(nonDefaultFilterState);
    });

    test('should call updateToolbarFilterSet when "Update report" is clicked', () => {
      const action = renderActions(nonDefaultFilterState, filterSet)[0] as Dropdown;
      const subAction = getDropdownSubAction(action, 'Update report');
      subAction?.onClick();
      expect(mockUpdateFn).toHaveBeenCalledWith(filterSet, nonDefaultFilterState);
    });

    test('should call updateToolbarFilterSet when "Update report" is clicked on the default filter state', () => {
      const action = renderActions(defaultFilterState, filterSet)[0] as Dropdown;
      const subAction = getDropdownSubAction(action, 'Update report');
      subAction?.onClick();
      expect(mockUpdateFn).toHaveBeenCalledWith(filterSet, defaultFilterState);
    });

    test('should call removeToolbarFilterSet when "Delete report" is clicked', () => {
      const action = renderActions(nonDefaultFilterState, filterSet)[0] as Dropdown;
      const subAction = getDropdownSubAction(action, 'Delete report');
      subAction?.onClick();
      expect(mockRemoveFn).toHaveBeenCalledWith(filterSet);
    });

    test('should still return the Dropdown (not fall back to a single Button) when the required custom date range is invalid', () => {
      const action = renderActions(
        invalidCustomRangeFilterState,
        filterSet,
        requiredDateRangeToolbarFilters
      )[0];

      expect(action.type).toBe(PageActionType.Dropdown);
    });

    test('should disable "Create new report" with an invalid-filter message when the required custom date range is invalid', () => {
      const action = renderActions(
        invalidCustomRangeFilterState,
        filterSet,
        requiredDateRangeToolbarFilters
      )[0] as Dropdown;
      const subAction = getDropdownSubAction(action, 'Create new report');

      expect(subAction?.isDisabled).toBe('Enter a valid custom date range before saving');
    });

    test('should enable "Create new report" once the required custom date range becomes valid', () => {
      const action = renderActions(
        validCustomRangeFilterState,
        filterSet,
        requiredDateRangeToolbarFilters
      )[0] as Dropdown;
      const subAction = getDropdownSubAction(action, 'Create new report');

      expect(subAction?.isDisabled).toBeFalsy();
    });
  });
});
