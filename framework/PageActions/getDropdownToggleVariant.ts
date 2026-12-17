import { ButtonVariant } from '@patternfly/react-core';

export function getDropdownToggleVariant(
  variant: ButtonVariant | undefined,
  iconOnly: boolean | undefined,
  hasBulkActions: boolean,
  hasSelections: boolean
): 'secondary' | 'primary' | 'plain' {
  if (variant === ButtonVariant.primary && !hasBulkActions && hasSelections) {
    return 'secondary';
  }
  if (!iconOnly && (variant === ButtonVariant.primary || (hasBulkActions && hasSelections))) {
    return 'primary';
  }
  return 'plain';
}
