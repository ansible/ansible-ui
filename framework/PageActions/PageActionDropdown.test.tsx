import { ButtonVariant } from '@patternfly/react-core';
import { CaretDownIcon } from '@patternfly/react-icons';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import {
  IPageAction,
  IPageActionSwitchSingle,
  PageActionSelection,
  PageActionType,
} from './PageAction';
import { filterActionSeperators, PageActionDropdown } from './PageActionDropdown';

type Item = { id: number; enabled: boolean };

describe('filterActionSeperators', () => {
  it('removes leading, trailing, and adjacent separators', () => {
    const action = {
      type: PageActionType.Button,
      selection: PageActionSelection.None,
      label: 'Action',
      onClick: () => undefined,
    } satisfies IPageAction<object>;
    const separator = { type: PageActionType.Seperator } satisfies IPageAction<object>;

    expect(filterActionSeperators([separator, action, separator, separator, separator])).toEqual([
      action,
    ]);
    expect(filterActionSeperators([action, separator, separator, action])).toEqual([
      action,
      separator,
      action,
    ]);
  });

  it('removes separators from sparse action arrays', () => {
    const actions = [] as IPageAction<object>[];
    actions[1] = { type: PageActionType.Seperator } as IPageAction<object>;

    expect(filterActionSeperators(actions)).toEqual([]);
  });
});

describe('PageActionDropdown component', () => {
  const item: Item = { id: 2, enabled: true };

  it('shows disabled toggle when dropdown is disabled', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <MemoryRouter>
        <PageActionDropdown
          label="Actions"
          isDisabled="Disabled reason"
          actions={[
            {
              type: PageActionType.Button,
              selection: PageActionSelection.None,
              label: 'Hidden',
              onClick: vi.fn(),
            },
          ]}
        />
      </MemoryRouter>
    );
    const disabledToggle = screen.getByRole('button', { name: 'Actions' });
    expect(disabledToggle).toHaveAttribute('aria-disabled', 'true');
    expect(disabledToggle).not.toBeDisabled();
    expect(disabledToggle).toHaveClass('pf-m-disabled');

    await user.hover(disabledToggle);
    expect(await screen.findByText('Disabled reason')).toBeInTheDocument();

    // Enabling must keep the same MenuToggle mounted (no Button ↔ MenuToggle swap).
    rerender(
      <MemoryRouter>
        <PageActionDropdown
          label="Actions"
          actions={[
            {
              type: PageActionType.Button,
              selection: PageActionSelection.None,
              label: 'Hidden',
              onClick: vi.fn(),
            },
          ]}
        />
      </MemoryRouter>
    );
    const enabledToggle = screen.getByRole('button', { name: 'Actions' });
    expect(enabledToggle).toBe(disabledToggle);
    expect(enabledToggle).not.toBeDisabled();
    expect(enabledToggle).not.toHaveAttribute('aria-disabled', 'true');
    expect(enabledToggle).not.toHaveClass('pf-m-disabled');
  });

  it('clears open state when the dropdown becomes disabled', async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    const actions = [
      {
        type: PageActionType.Button,
        selection: PageActionSelection.None,
        label: 'Hidden',
        onClick: vi.fn(),
      },
    ] satisfies IPageAction<object>[];
    const { rerender } = render(
      <MemoryRouter>
        <PageActionDropdown label="Actions" onOpen={onOpen} actions={actions} />
      </MemoryRouter>
    );

    const toggle = screen.getByRole('button', { name: 'Actions' });
    await user.click(toggle);
    expect(await screen.findByRole('menuitem', { name: 'Hidden' })).toBeInTheDocument();

    rerender(
      <MemoryRouter>
        <PageActionDropdown
          label="Actions"
          isDisabled="Disabled reason"
          onOpen={onOpen}
          actions={actions}
        />
      </MemoryRouter>
    );
    await waitFor(() =>
      expect(screen.queryByRole('menuitem', { name: 'Hidden' })).not.toBeInTheDocument()
    );
    expect(screen.getByRole('button', { name: 'Actions' })).toBe(toggle);
    expect(toggle).toHaveAttribute('aria-disabled', 'true');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(onOpen).toHaveBeenLastCalledWith('Actions', false);

    rerender(
      <MemoryRouter>
        <PageActionDropdown label="Actions" onOpen={onOpen} actions={actions} />
      </MemoryRouter>
    );
    expect(screen.queryByRole('menuitem', { name: 'Hidden' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Actions' })).toBe(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    await user.click(toggle);
    expect(await screen.findByRole('menuitem', { name: 'Hidden' })).toBeInTheDocument();
    expect(onOpen).toHaveBeenLastCalledWith('Actions', true);
  });

  it('runs actions and closes after selection', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const onOpen = vi.fn();
    render(
      <MemoryRouter>
        <PageActionDropdown
          label="Actions"
          onOpen={onOpen}
          actions={[
            { type: PageActionType.Seperator },
            {
              type: PageActionType.Button,
              selection: PageActionSelection.Single,
              label: 'Edit',
              onClick,
              isDanger: true,
            },
            {
              type: PageActionType.Link,
              selection: PageActionSelection.Single,
              label: 'Open',
              href: (selected) => `/items/${selected.id}`,
            },
          ]}
          selectedItem={item}
          variant={ButtonVariant.primary}
        />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: 'Actions' }));
    expect(onOpen).toHaveBeenCalledWith('Actions', true);
    await user.click(await screen.findByRole('menuitem', { name: 'Edit' }));
    expect(onClick).toHaveBeenCalledWith(item);
    await waitFor(() =>
      expect(screen.queryByRole('menuitem', { name: 'Edit' })).not.toBeInTheDocument()
    );
  });

  it.each([false, true])(
    'keeps non-bulk menus secondary when rows are selected (iconOnly: %s)',
    (iconOnly) => {
      render(
        <MemoryRouter>
          <PageActionDropdown
            label="Actions"
            variant={ButtonVariant.primary}
            iconOnly={iconOnly}
            selectedItems={[item]}
            actions={[
              {
                type: PageActionType.Button,
                selection: PageActionSelection.None,
                label: 'Export',
                onClick: vi.fn(),
              },
            ]}
          />
        </MemoryRouter>
      );

      expect(screen.getByRole('button', { name: 'Actions' })).toHaveClass('pf-m-secondary');
    }
  );

  it('renders switch and nested separator items', async () => {
    const user = userEvent.setup();
    const switchAction: IPageActionSwitchSingle<Item> = {
      type: PageActionType.Switch,
      selection: PageActionSelection.Single,
      label: 'Enable',
      isSwitchOn: (selected) => selected.enabled,
      onToggle: vi.fn(),
      ariaLabel: () => 'enable',
    };

    render(
      <MemoryRouter>
        <PageActionDropdown
          label="Rich"
          selectedItem={item}
          actions={[
            switchAction,
            { type: PageActionType.Seperator },
            { type: PageActionType.Seperator },
          ]}
        />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: 'Rich' }));
    expect(screen.getByRole('switch')).toBeInTheDocument();
  });

  it('renders kebab menus and nested dropdown actions', async () => {
    const user = userEvent.setup();
    const nestedClick = vi.fn();
    render(
      <MemoryRouter>
        <PageActionDropdown
          actions={[
            {
              type: PageActionType.Button,
              selection: PageActionSelection.Multiple,
              label: 'Bulk delete',
              onClick: vi.fn(),
            },
            {
              type: PageActionType.Dropdown,
              selection: PageActionSelection.None,
              label: 'Nested',
              actions: [
                {
                  type: PageActionType.Button,
                  selection: PageActionSelection.None,
                  label: 'Nested action',
                  onClick: nestedClick,
                },
              ],
            },
          ]}
          selectedItems={[]}
          tooltip="Kebab tooltip"
        />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: 'kebab dropdown toggle' }));
    expect(screen.getByRole('menuitem', { name: 'Bulk delete' })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    await user.click(screen.getByTestId('nested'));
    await user.click(await screen.findByRole('menuitem', { name: 'Nested action' }));
    expect(nestedClick).toHaveBeenCalled();
  });

  it('invokes multiple-selection and static link dropdown items', async () => {
    const user = userEvent.setup();
    const onBulk = vi.fn();
    render(
      <MemoryRouter>
        <PageActionDropdown
          label="Actions"
          actions={[
            {
              type: PageActionType.Button,
              selection: PageActionSelection.Multiple,
              label: 'Bulk edit',
              onClick: onBulk,
            },
            {
              type: PageActionType.Link,
              selection: PageActionSelection.None,
              label: 'Help',
              href: '/help',
            },
          ]}
          selectedItems={[{ id: 1 }, { id: 2 }]}
        />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: 'Actions' }));
    expect(screen.getByRole('menuitem', { name: 'Help' })).toHaveAttribute('href', '/help');
    await user.click(await screen.findByRole('menuitem', { name: 'Bulk edit' }));
    expect(onBulk).toHaveBeenCalledWith([{ id: 1 }, { id: 2 }]);
  });

  it('shows tooltips for disabled and icon-only dropdown buttons', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <PageActionDropdown
          label="Menu"
          actions={[
            {
              type: PageActionType.Button,
              selection: PageActionSelection.Multiple,
              label: 'Bulk',
              icon: CaretDownIcon,
              onClick: vi.fn(),
            },
          ]}
          selectedItems={[]}
        />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: 'Menu' }));
    const bulk = await screen.findByRole('menuitem', { name: 'Bulk' });
    expect(bulk).toHaveAttribute('aria-disabled', 'true');
    await user.hover(bulk);
    expect(await screen.findByText('Select at least one item from the list')).toBeInTheDocument();
  });
});
