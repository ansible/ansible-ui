import {
  ButtonVariant,
  Divider,
  Dropdown,
  DropdownItem,
  DropdownList,
  DropdownPopperProps,
  Icon,
  MenuToggle,
  MenuToggleElement,
  Tooltip,
} from '@patternfly/react-core';
import { CircleIcon, EllipsisVIcon } from '@patternfly/react-icons';
import { TableContext } from '@patternfly/react-table';
import { ComponentClass, FunctionComponent, useContext, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import styled from 'styled-components';
import { PFColorE, getPatternflyColor } from '../components/pfcolors';
import { getID } from '../hooks/useID';
import {
  IPageAction,
  IPageActionButton,
  IPageActionButtonMultiple,
  IPageActionButtonSingle,
  IPageActionLink,
  IPageActionLinkSingle,
  PageActionSelection,
  PageActionType,
} from './PageAction';
import { PageActionSwitch } from './PageActionSwitch';
import { isPageActionHidden, usePageActionDisabled } from './PageActionUtils';

const StyledDropdownItem = styled.div<{ $hasSwitches: boolean; $isDanger: boolean }>`
  --pf-v6-c-dropdown__menu-item-icon--Width: ${({ $hasSwitches }) =>
    $hasSwitches ? '40px' : undefined};
  --pf-v6-c-dropdown__menu-item-icon--MarginRight: ${({ $hasSwitches }) =>
    $hasSwitches ? '16px' : undefined};
  --pf-v6-c-menu__item--Color: ${({ $isDanger }) =>
    $isDanger ? 'var(--pf-t--global--text--color--status--danger--default)' : undefined};
`;

const ActionSwitchDiv = styled.div`
  margin-left: 16px;
  margin-right: 16px;
  margin-bottom: 16px;
`;

interface PageActionDropdownProps<T extends object> {
  actions: IPageAction<T>[];
  icon?: ComponentClass | FunctionComponent;
  iconOnly?: boolean;
  isDisabled?: string | undefined;
  label?: string;
  onOpen?: (label: string, open: boolean) => void;
  position?: DropdownPopperProps['position'];
  selectedItem?: T;
  selectedItems?: T[];
  tooltip?: string;
  variant?: ButtonVariant;
  ariaLabel?: string;
}

export function PageActionDropdown<T extends object>(props: PageActionDropdownProps<T>) {
  const {
    icon,
    iconOnly,
    isDisabled,
    label,
    onOpen,
    position,
    selectedItem,
    selectedItems,
    tooltip,
    variant,
  } = props;

  let { actions } = props;
  const { variant: TableVariant } = useContext(TableContext);

  actions = actions.filter((action) => !isPageActionHidden(action, selectedItem));
  actions = filterActionSeperators(actions);

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const hasBulkActions = useMemo(
    () =>
      !actions.every(
        (action) => !('selection' in action) || action.selection !== PageActionSelection.Multiple
      ),
    [actions]
  );
  const hasIcons = useMemo(
    () =>
      actions.find(
        (action) => action.type !== PageActionType.Seperator && action.icon !== undefined
      ) !== undefined,
    [actions]
  );
  const hasSwitches = useMemo(
    () =>
      actions.find(
        (action) =>
          action.type !== PageActionType.Seperator && action.type === PageActionType.Switch
      ) !== undefined,
    [actions]
  );

  useEffect(() => {
    onOpen?.(label ?? 'default', dropdownOpen);
  }, [dropdownOpen, label, onOpen, props]);

  // isOpen is gated by !isDisabled, so also clear state or the menu reopens on re-enable.
  useEffect(() => {
    if (isDisabled) {
      setDropdownOpen(false);
    }
  }, [isDisabled]);

  const id = getID(props.label ?? 'actions-dropdown');

  if (actions.length === 0) return <></>;
  const isPrimary =
    !props.iconOnly &&
    (variant === ButtonVariant.primary || (hasBulkActions && !!selectedItems?.length));
  /** Turn primary button to secondary if there are items selected */
  const isSecondary =
    variant === ButtonVariant.primary && !hasBulkActions && !!selectedItems?.length;
  const isKebab = Boolean(!label && !icon);
  const CustomIcon = icon;

  const getToolTipContent = () => {
    if (isDisabled) {
      return isDisabled;
    } else if (tooltip) {
      return tooltip;
    } else if (iconOnly) {
      return label;
    } else {
      return undefined;
    }
  };

  const tooltipContent = getToolTipContent();

  const dropdownMenuLabel: string | JSX.Element | undefined = iconOnly ? undefined : label;

  // Keep a single MenuToggle mounted as isDisabled changes; swapping toggle types
  // remounts the control and flashes adjacent pinned actions.
  return (
    <Tooltip content={tooltipContent} trigger={tooltipContent ? undefined : 'manual'}>
      <Dropdown
        isOpen={dropdownOpen && !isDisabled}
        onSelect={() => {
          if (!isDisabled) {
            setDropdownOpen(false);
          }
        }}
        onOpenChange={(isOpen) => {
          if (!isDisabled) {
            setDropdownOpen(isOpen);
          }
        }}
        popperProps={{
          appendTo: () => document.body,
          preventOverflow: true,
          enableFlip: true,
          position: position,
          maxWidth: '300px',
        }}
        toggle={(toggleRef: React.Ref<MenuToggleElement>) => (
          <MenuToggle
            ref={toggleRef}
            data-cy={id}
            data-testid={id}
            size={TableVariant === 'compact' ? 'sm' : 'default'}
            id={isKebab ? 'toggle-kebab' : 'toggle-dropdown'}
            // Keep focusable for tooltip a11y: aria-disabled + pf-m-disabled, not native disabled.
            className={[
              isKebab ? 'toggle-kebab' : 'toggle-dropdown',
              isDisabled ? 'pf-m-disabled' : undefined,
            ]
              .filter(Boolean)
              .join(' ')}
            aria-disabled={Boolean(isDisabled)}
            style={{
              // Allow hover/focus tooltips while the toggle looks and acts disabled
              pointerEvents: isDisabled ? 'unset' : undefined,
              cursor: isDisabled ? 'not-allowed' : undefined,
            }}
            aria-label={
              props.ariaLabel
                ? props.ariaLabel
                : label
                  ? label
                  : isKebab
                    ? 'kebab dropdown toggle'
                    : 'dropdown toggle'
            }
            variant={isSecondary ? 'secondary' : isPrimary ? 'primary' : 'plain'}
            onClick={() => {
              if (!isDisabled) {
                setDropdownOpen(!dropdownOpen);
              }
            }}
            isExpanded={dropdownOpen && !isDisabled}
            icon={CustomIcon ? <CustomIcon /> : undefined}
          >
            {dropdownMenuLabel ?? (CustomIcon ? null : <EllipsisVIcon />)}
          </MenuToggle>
        )}
      >
        <DropdownList>
          {actions.map((action, index) => (
            <PageDropdownActionItem
              key={'label' in action ? action.label : `action-${index}`}
              action={action}
              selectedItems={selectedItems ?? []}
              selectedItem={selectedItem}
              hasIcons={hasIcons}
              hasSwitches={hasSwitches}
              index={index}
            />
          ))}
        </DropdownList>
      </Dropdown>
    </Tooltip>
  );
}

function PageActionButton<T extends object>(
  props: Readonly<{
    action: IPageActionButton | IPageActionButtonSingle<T> | IPageActionButtonMultiple<T>;
    tooltip: string | undefined;
    CustomIcon: ComponentClass<object, unknown> | FunctionComponent<object> | undefined;
    isButtonDisabled: boolean;
    hasSwitches: boolean;
    selectedItem?: T;
    selectedItems: T[];
    isDisabled: string | undefined;
  }>
) {
  const {
    action,
    tooltip,
    CustomIcon,
    isButtonDisabled,
    hasSwitches,
    selectedItem,
    selectedItems,
    isDisabled,
  } = props;

  return (
    <Tooltip key={action.label} content={tooltip} trigger={tooltip ? undefined : 'manual'}>
      <StyledDropdownItem $hasSwitches={hasSwitches} $isDanger={Boolean(action.isDanger)}>
        <DropdownItem
          id={getID(action)}
          data-cy={getID(action)?.split('.').join('-')}
          data-testid={getID(action)?.split('.').join('-')}
          isAriaDisabled={isButtonDisabled}
          onClick={() => {
            switch (action.selection) {
              case PageActionSelection.None:
                action.onClick();
                break;
              case PageActionSelection.Single:
                if (selectedItem) action.onClick(selectedItem);
                break;
              case PageActionSelection.Multiple:
                if (selectedItems) action.onClick(selectedItems);
                break;
            }
          }}
          style={{
            color: action.isDanger && !isDisabled ? getPatternflyColor(PFColorE.Danger) : undefined,
          }}
          icon={
            CustomIcon ? (
              <Icon
                size="lg"
                iconSize="md"
                status={action.isDanger && !isButtonDisabled ? 'danger' : undefined}
                style={
                  {
                    '--pf-v6-c-icon__content--Color': isButtonDisabled
                      ? '--pf-v6-c-menu--icon--disabled--Color'
                      : undefined,
                  } as React.CSSProperties
                }
              >
                <CustomIcon />
              </Icon>
            ) : undefined
          }
        >
          {action.label}
        </DropdownItem>
      </StyledDropdownItem>
    </Tooltip>
  );
}

function PageActionLink<T extends object>(
  props: Readonly<{
    action: IPageActionLink | IPageActionLinkSingle<T>;
    tooltip: string | undefined;
    to: string;
    CustomIcon: ComponentClass<object, unknown> | FunctionComponent<object> | undefined;
    isDisabled: string | undefined;
  }>
) {
  const { action, tooltip, to, CustomIcon, isDisabled } = props;
  return (
    <Tooltip key={action.label} content={tooltip} trigger={tooltip ? undefined : 'manual'}>
      <DropdownItem
        isAriaDisabled={Boolean(isDisabled)}
        component={(p) => <Link {...p} to={to} />}
        data-cy={getID(action)?.split('.').join('-')}
        data-testid={getID(action)?.split('.').join('-')}
        style={{
          color: action.isDanger && !isDisabled ? getPatternflyColor(PFColorE.Danger) : undefined,
        }}
        icon={
          CustomIcon ? (
            <Icon size="lg" iconSize="md">
              <CustomIcon />
            </Icon>
          ) : undefined
        }
      >
        {action.label}
      </DropdownItem>
    </Tooltip>
  );
}

function PageDropdownActionItem<T extends object>(props: {
  action: IPageAction<T>;
  selectedItems: T[];
  selectedItem?: T;
  hasIcons: boolean;
  hasSwitches: boolean;
  index: number;
}): JSX.Element {
  const { action, selectedItems, selectedItem, hasIcons, hasSwitches, index } = props;
  const { t } = useTranslation();
  const isPageActionDisabled = usePageActionDisabled<T>();
  const isDisabled = isPageActionDisabled(action, selectedItem, selectedItems);

  const getToolTip = (
    action: IPageActionButton | IPageActionButtonSingle<T> | IPageActionButtonMultiple<T>,
    isEmptyMultiSelect: boolean
  ) => {
    let tooltip;
    if (isEmptyMultiSelect) {
      tooltip = t(`Select at least one item from the list`);
    } else if (isDisabled) {
      tooltip = isDisabled;
    } else if (action.tooltip) {
      tooltip = action.tooltip;
    } else if (action.icon) {
      tooltip = action.label;
    } else {
      tooltip = undefined;
    }

    return tooltip;
  };

  const getTo = (action: IPageActionLink | IPageActionLinkSingle<T>) => {
    let to: string;
    switch (action.selection) {
      case PageActionSelection.None:
        to = action.href;
        break;
      case PageActionSelection.Single:
        if (selectedItem) {
          to = action.href(selectedItem);
        } else to = '';
        break;
      default:
        to = '';
        break;
    }

    return to;
  };

  const getActionItem = () => {
    switch (action.type) {
      case PageActionType.Button: {
        let CustomIcon: ComponentClass | FunctionComponent | undefined = action.icon;
        if (!CustomIcon && hasIcons) CustomIcon = TransparentIcon;

        const isEmptyMultiSelect =
          action.selection === PageActionSelection.Multiple && !selectedItems?.length;

        const tooltip = getToolTip(action, isEmptyMultiSelect);

        const isButtonDisabled = isEmptyMultiSelect ? true : !!isDisabled;

        return (
          <PageActionButton
            action={action}
            tooltip={tooltip}
            CustomIcon={CustomIcon}
            isButtonDisabled={isButtonDisabled}
            hasSwitches={hasSwitches}
            selectedItem={selectedItem}
            selectedItems={selectedItems}
            isDisabled={isDisabled}
          />
        );
      }

      case PageActionType.Link: {
        let CustomIcon: ComponentClass | FunctionComponent | undefined = action.icon;
        if (!CustomIcon && hasIcons) CustomIcon = TransparentIcon;
        const tooltip = isDisabled ?? action.tooltip;
        const to = getTo(action);

        return (
          <PageActionLink
            action={action}
            tooltip={tooltip}
            to={to}
            CustomIcon={CustomIcon}
            isDisabled={isDisabled}
          />
        );
      }

      case PageActionType.Switch: {
        return (
          <ActionSwitchDiv>
            <PageActionSwitch action={action} selectedItem={selectedItem} />
          </ActionSwitchDiv>
        );
      }

      case PageActionType.Dropdown: {
        const tooltip = action.label;
        return (
          <PageActionDropdown<T>
            key={action.label}
            label={action.label}
            actions={action.actions}
            selectedItem={selectedItem}
            selectedItems={selectedItems}
            isDisabled={isDisabled}
            tooltip={tooltip}
            // variant={action.variant}
          />
        );
      }

      case PageActionType.Seperator:
        return <Divider component="li" key={`separator-${index}`} />;
    }
  };

  const item = getActionItem();

  return item;
}

const TransparentIcon = () => <CircleIcon style={{ opacity: 0 }} />;

export function filterActionSeperators<T extends object>(actions: IPageAction<T>[]) {
  let filteredActions = [...actions];

  // Remove seperators at beginning of actions
  while (filteredActions[0]?.type === PageActionType.Seperator) {
    filteredActions.shift();
  }

  // Remove seperators at end of actions
  while (
    filteredActions.length > 0 &&
    filteredActions[filteredActions.length - 1]?.type === PageActionType.Seperator
  ) {
    filteredActions.pop();
  }

  // Remove two seperators side by side
  filteredActions = collapseAdjacentSeperators(filteredActions);

  return filteredActions;
}

function collapseAdjacentSeperators<T extends object>(actions: IPageAction<T>[]): IPageAction<T>[] {
  const result: IPageAction<T>[] = [];
  let previousAction: IPageAction<T> | undefined;
  for (const action of actions) {
    if (!action) continue;
    if (action.type === PageActionType.Seperator) {
      if (!previousAction || previousAction.type !== PageActionType.Seperator) {
        result.push(action);
      }
    } else {
      result.push(action);
    }
    previousAction = action;
  }
  return result;
}
