import { ITableColumn, useGetPageUrl } from '@ansible/ansible-ui-framework';
import { StatusCell } from '@ansible/common-ui/Status';
import {
  useCreatedColumn,
  useDescriptionColumn,
  useLabelsColumn,
  useModifiedColumn,
  useNameColumn,
  useOrganizationNameColumn,
} from '@ansible/common-ui/columns';
import { Tooltip } from '@patternfly/react-core';
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Inventory } from '../../../interfaces/Inventory';
import { AwxRoute } from '../../../main/AwxRoutes';

export type InventoryStatusTooltipKey = 'noFailures' | 'hasFailures' | 'notConfigured';

/**
 * Computes the sync status and which tooltip message applies for the Status
 * column of the inventories list. The tooltip must agree with the status: an
 * inventory whose sources have sync failures must not claim "No inventory sync
 * failures" (AAP-94051).
 */
export function buildInventoryStatusCellProps(inventory: {
  has_inventory_sources: boolean;
  inventory_sources_with_failures: number;
  status?: string;
}): { status: string; tooltipKey: InventoryStatusTooltipKey } {
  let syncStatus = 'disabled';
  if (inventory.has_inventory_sources) {
    if (inventory.inventory_sources_with_failures) {
      syncStatus = 'error';
    } else {
      syncStatus = 'successful';
    }
    if (typeof inventory.status === 'string') {
      syncStatus = inventory.status;
    }
  }

  let tooltipKey: InventoryStatusTooltipKey = 'notConfigured';
  if (inventory.has_inventory_sources) {
    // AAP-94051: the tooltip must agree with the status cell — an error status
    // must not claim "No inventory sync failures".
    tooltipKey = syncStatus === 'error' ? 'hasFailures' : 'noFailures';
  }
  return { status: syncStatus, tooltipKey };
}

export function useInventoriesColumns(options?: { disableSort?: boolean; disableLinks?: boolean }) {
  const getPageUrl = useGetPageUrl();
  const { t } = useTranslation();
  const nameTo = useCallback(
    (inventory: Inventory) => {
      const kinds: { [key: string]: string } = {
        '': 'inventory',
        smart: 'smart_inventory',
        constructed: 'constructed_inventory',
      };
      return getPageUrl(AwxRoute.InventoryDetails, {
        params: { inventory_type: kinds[inventory.kind], id: inventory.id },
      });
    },
    [getPageUrl]
  );
  const nameColumn = useNameColumn({
    ...options,
    to: nameTo,
  });
  const createdColumn = useCreatedColumn(options);
  const descriptionColumn = useDescriptionColumn();
  const modifiedColumn = useModifiedColumn(options);
  const organizationColumn = useOrganizationNameColumn(AwxRoute.OrganizationDetails, options);
  const typeColumn = useMemo<ITableColumn<Inventory>>(
    () => ({
      header: t('Type'),
      type: 'text',
      value: (inventory: Inventory) => {
        switch (inventory.kind) {
          case 'smart':
            return t('Smart inventory');
          case 'constructed':
            return t('Constructed inventory');
          default:
            return t('Inventory');
        }
      },
      card: 'subtitle',
      list: 'subtitle',
      dashboard: 'hidden',
    }),
    [t]
  );
  const labelsColumn = useLabelsColumn();
  const statusColumn = useMemo<ITableColumn<Inventory>>(
    () => ({
      header: t('Status'),
      cell: (inventory: Inventory) => {
        if (inventory.kind !== '') {
          return null;
        }
        const { status, tooltipKey } = buildInventoryStatusCellProps(inventory);
        let tooltip = '';
        if (tooltipKey === 'hasFailures') {
          tooltip = t`Inventory sources with active failures`;
        } else if (tooltipKey === 'noFailures') {
          tooltip = t`No inventory sync failures`;
        } else {
          tooltip = t`Not configured for inventory sync.`;
        }

        return (
          <Tooltip content={tooltip} position="top">
            <StatusCell status={status} />
          </Tooltip>
        );
      },
    }),
    [t]
  );
  const tableColumns = useMemo<ITableColumn<Inventory>[]>(
    () => [
      nameColumn,
      descriptionColumn,
      statusColumn,
      typeColumn,
      organizationColumn,
      labelsColumn,
      {
        header: t('Hosts'),
        type: 'count',
        value: (inventory: Inventory) => {
          return inventory.total_hosts;
        },
        modal: 'hidden',
        dashboard: 'hidden',
      },
      {
        header: t('Host failures'),
        type: 'count',
        value: (inventory: Inventory) => {
          return inventory.hosts_with_active_failures === 0
            ? undefined
            : inventory.hosts_with_active_failures;
        },
        modal: 'hidden',
        dashboard: 'hidden',
      },
      {
        header: t('Groups'),
        type: 'count',
        value: (inventory: Inventory) => {
          return inventory.total_groups === 0 ? undefined : inventory.total_groups;
        },
        modal: 'hidden',
        dashboard: 'hidden',
      },
      {
        header: t('Sources'),
        type: 'count',
        value: (inventory: Inventory) => {
          return inventory.total_inventory_sources === 0
            ? undefined
            : inventory.total_inventory_sources;
        },
        modal: 'hidden',
        dashboard: 'hidden',
      },
      {
        header: t('Source Failures'),
        type: 'count',
        value: (inventory: Inventory) => {
          return inventory.inventory_sources_with_failures === 0
            ? undefined
            : inventory.inventory_sources_with_failures;
        },
        modal: 'hidden',
        dashboard: 'hidden',
      },
      createdColumn,
      modifiedColumn,
    ],
    [
      nameColumn,
      descriptionColumn,
      statusColumn,
      typeColumn,
      organizationColumn,
      labelsColumn,
      t,
      createdColumn,
      modifiedColumn,
    ]
  );
  return tableColumns;
}
