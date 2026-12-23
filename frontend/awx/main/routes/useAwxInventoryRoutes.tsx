import { PageNavigationItem } from '@ansible/ansible-ui-framework';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { awxAPI } from '../../common/api/awx-utils';
import { GroupDetails } from '../../resources/groups/GroupDetails';
import { GroupHosts } from '../../resources/groups/GroupHosts';
import { GroupPage } from '../../resources/groups/GroupPage';
import { GroupRelatedGroups } from '../../resources/groups/GroupRelatedGroups';
import { Inventories } from '../../resources/inventories/Inventories';
import { CreateInventory, EditInventory } from '../../resources/inventories/InventoryForm';
import { InventoryDetails } from '../../resources/inventories/InventoryPage/InventoryDetails';
import { InventoryGroups } from '../../resources/inventories/InventoryPage/InventoryGroups';
import { InventoryHosts } from '../../resources/inventories/InventoryPage/InventoryHosts';
import { InventoryJobTemplates } from '../../resources/inventories/InventoryPage/InventoryJobTemplates';
import { InventoryJobs } from '../../resources/inventories/InventoryPage/InventoryJobs';
import { InventoryPage } from '../../resources/inventories/InventoryPage/InventoryPage';
import { InventorySources } from '../../resources/inventories/InventoryPage/InventorySources';
import { InventoryTeamAccess } from '../../resources/inventories/InventoryPage/InventoryTeamAccess';
import { InventoryUserAccess } from '../../resources/inventories/InventoryPage/InventoryUserAccess';
import { InventoryRunCommand } from '../../resources/inventories/InventoryRunCommand';
import { InventoryAddUsers } from '../../resources/inventories/components/InventoryAddUsers';
import { InventoryAssignTeams } from '../../resources/inventories/components/InventoryAssignTeams';
import {
  CreateGroup,
  CreateRelatedGroup,
  EditGroup,
} from '../../resources/inventories/inventoryGroup/InventoryGroupForm';
import { InventoryHostDetails } from '../../resources/inventories/inventoryHostsPage/InventoryHostDetails';
import { InventoryHostFacts } from '../../resources/inventories/inventoryHostsPage/InventoryHostFacts';
import {
  CreateHost,
  EditHost,
} from '../../resources/inventories/inventoryHostsPage/InventoryHostForm';
import { InventoryHostGroups } from '../../resources/inventories/inventoryHostsPage/InventoryHostGroups';
import { InventoryHostJobs } from '../../resources/inventories/inventoryHostsPage/InventoryHostJobs';
import { InventoryHostPage } from '../../resources/inventories/inventoryHostsPage/InventoryHostPage';
import { InventorySourceDetails } from '../../resources/inventories/inventorySources/InventorySourceDetails';
import { InventorySourcePage } from '../../resources/inventories/inventorySources/InventorySourcePage';
import { ResourceNotifications } from '../../resources/notifications/ResourceNotifications';
import {
  CreateInventorySource,
  EditInventorySource,
} from '../../resources/sources/InventorySourceForm';
import { ScheduleDetails } from '../../views/schedules/SchedulePage/ScheduleDetails';
import { SchedulePage } from '../../views/schedules/SchedulePage/SchedulePage';
import { SchedulesList } from '../../views/schedules/SchedulesList';
import { ScheduleAddWizard } from '../../views/schedules/wizard/ScheduleAddWizard';
import { ScheduleEditWizard } from '../../views/schedules/wizard/ScheduleEditWizard';
import { AwxRoute } from '../AwxRoutes';
import { InventoryManageUsers } from '../../resources/inventories/components/InventoryManageUsers';

export function useAwxInventoryRoutes() {
  const { t } = useTranslation();
  const inventoryRoutes = useMemo<PageNavigationItem>(
    () => ({
      id: AwxRoute.Inventories,
      label: t('Inventories'),
      path: 'inventories',
      children: [
        {
          id: AwxRoute.InventorySourceSchedulePage,
          path: ':inventory_type/:id/sources/:source_id/schedules/:schedule_id/',
          element: (
            <SchedulePage
              resourceEndPoint={awxAPI`/inventory_sources/`}
              initialBreadCrumbs={[
                { label: t('Inventories'), to: AwxRoute.Inventories },
                { id: 'inventory', to: AwxRoute.InventoryDetails },
                {
                  id: 'inventory_sources',
                  label: t('Inventory Sources'),
                  to: AwxRoute.InventorySources,
                },
                { id: 'data', to: AwxRoute.InventorySourceDetail },
                { label: t('Schedules'), id: 'schedules', to: AwxRoute.InventorySourceSchedules },
              ]}
              backTab={{
                label: t('Back to Schedules'),
                page: AwxRoute.InventorySourceSchedules,
                persistentFilterKey: 'inventory-schedules',
              }}
              tabs={[
                {
                  label: t('Details'),
                  page: AwxRoute.InventorySourceScheduleDetails,
                },
              ]}
            />
          ),
          children: [
            {
              id: AwxRoute.InventorySourceScheduleDetails,
              path: 'details',
              element: <ScheduleDetails />,
            },
          ],
        },
        {
          id: AwxRoute.InventorySourceScheduleCreate,
          path: ':inventory_type/:id/sources/:source_id/schedules/create',
          element: <ScheduleAddWizard resourceEndPoint={awxAPI`/inventory_sources/`} />,
        },
        {
          id: AwxRoute.InventorySourceScheduleEdit,
          path: ':inventory_type/:id/sources/:source_id/schedules/:schedule_id/edit',
          element: <ScheduleEditWizard resourceEndPoint={awxAPI`/inventory_sources/`} />,
        },
        {
          id: AwxRoute.InventorySourcePage,
          path: ':inventory_type/:id/sources/:source_id',
          element: <InventorySourcePage />,
          children: [
            {
              id: AwxRoute.InventorySourceDetail,
              path: 'details',
              element: <InventorySourceDetails />,
            },
            {
              id: AwxRoute.InventorySourceNotifications,
              path: 'notifications',
              element: <ResourceNotifications resourceType="inventory_sources" />,
            },
            {
              id: AwxRoute.InventorySourceSchedules,
              path: 'schedules',
              element: (
                <SchedulesList
                  createSchedulePageId={AwxRoute.InventorySourceScheduleCreate}
                  resourceType="inventory-sources"
                  sublistEndpoint={awxAPI`/inventory_sources`}
                />
              ),
            },
          ],
        },
        {
          id: AwxRoute.InventoryHostAdd,
          path: ':inventory_type/:id/add',
          element: <CreateHost />,
        },
        {
          id: AwxRoute.InventoryHostEdit,
          path: ':inventory_type/:id/host/:host_id/edit',
          element: <EditHost />,
        },
        {
          id: AwxRoute.InventoryGroupRelatedGroupsCreate,
          path: ':inventory_type/:id/groups/:group_id/nested-groups/add',
          element: <CreateRelatedGroup />,
        },
        {
          id: AwxRoute.InventoryRunCommand,
          path: ':inventory_type/:id/run_command',
          element: <InventoryRunCommand />,
        },
        {
          id: AwxRoute.InventoryGroupPage,
          path: ':inventory_type/:id/groups/:group_id',
          element: <GroupPage />,
          children: [
            {
              id: AwxRoute.InventoryGroupDetails,
              path: 'details',
              element: <GroupDetails />,
            },
            {
              id: AwxRoute.InventoryGroupRelatedGroups,
              path: 'nested-groups',
              element: <GroupRelatedGroups />,
            },
            {
              id: AwxRoute.InventoryGroupHost,
              path: 'nested-hosts',
              element: <GroupHosts />,
            },
          ],
        },
        {
          id: AwxRoute.InventoryGroupHostAdd,
          path: ':inventory_type/:id/group/:group_id/nested-hosts/add',
          element: <CreateHost />,
        },
        {
          id: AwxRoute.InventoryGroupEdit,
          path: ':inventory_type/:id/group/:group_id/edit',
          element: <EditGroup />,
        },
        {
          id: AwxRoute.InventoryGroupCreate,
          path: ':inventory_type/:id/group/add',
          element: <CreateGroup />,
        },
        {
          id: AwxRoute.InventoryPage,
          path: ':inventory_type/:id/',
          element: <InventoryPage />,
          children: [
            {
              id: AwxRoute.InventoryDetails,
              path: 'details',
              element: <InventoryDetails />,
            },
            {
              id: AwxRoute.InventoryGroups,
              path: 'groups',
              element: <InventoryGroups />,
            },
            {
              id: AwxRoute.InventoryHosts,
              path: 'hosts',
              element: <InventoryHosts />,
            },
            {
              id: AwxRoute.InventorySources,
              path: 'sources',
              element: <InventorySources />,
            },
            {
              id: AwxRoute.InventoryJobs,
              path: 'jobs',
              element: <InventoryJobs />,
            },
            {
              id: AwxRoute.InventoryJobTemplates,
              path: 'templates',
              element: <InventoryJobTemplates />,
            },
            {
              id: AwxRoute.InventoryTeamAccess,
              path: 'team-access',
              element: <InventoryTeamAccess />,
            },
            {
              id: AwxRoute.InventoryUserAccess,
              path: 'user-access',
              element: <InventoryUserAccess />,
            },
          ],
        },
        {
          id: AwxRoute.InventoryHostPage,
          path: ':inventory_type/:id/hosts/:host_id',
          element: <InventoryHostPage />,
          children: [
            {
              id: AwxRoute.InventoryHostDetails,
              path: 'details',
              element: <InventoryHostDetails />,
            },
            {
              id: AwxRoute.InventoryHostGroups,
              path: 'groups',
              element: <InventoryHostGroups page="inventory" />,
            },
            {
              id: AwxRoute.InventoryHostJobs,
              path: 'jobs',
              element: <InventoryHostJobs />,
            },
            {
              id: AwxRoute.InventoryHostFacts,
              path: 'facts',
              element: <InventoryHostFacts page="inventory" />,
            },
          ],
        },
        {
          id: AwxRoute.EditInventory,
          path: ':inventory_type/:id/edit',
          element: <EditInventory />,
        },
        {
          id: AwxRoute.CreateInventory,
          path: 'inventory/create',
          element: <CreateInventory inventoryKind="" />,
        },
        {
          id: AwxRoute.CreateSmartInventory,
          path: 'smart-inventory/create',
          element: <CreateInventory inventoryKind="smart" />,
        },
        {
          id: AwxRoute.CreateProjectInventory,
          path: 'project-inventory/create',
          element: <CreateInventory inventoryKind="project" />,
        },
        {
          id: AwxRoute.CreateConstructedInventory,
          path: 'constructed-inventory/create',
          element: <CreateInventory inventoryKind="constructed" />,
        },
        {
          id: AwxRoute.InventoryAddUsers,
          path: ':id/user-access/add',
          element: <InventoryAddUsers />,
        },
        {
          id: AwxRoute.InventoryManageUsers,
          path: ':resource_id/user-access/:resource_type/:user_id/manage',
          element: <InventoryManageUsers />,
        },
        {
          id: AwxRoute.InventoryAssignTeams,
          path: ':id/team-access/assign',
          element: <InventoryAssignTeams />,
        },
        {
          path: '',
          element: <Inventories />,
        },
        {
          id: AwxRoute.InventorySourceEdit,
          path: ':inventory_type/:id/sources/:source_id/edit',
          element: <EditInventorySource />,
        },
        {
          id: AwxRoute.InventorySourcesAdd,
          path: ':inventory_type/:id/sources/add',
          element: <CreateInventorySource />,
        },
      ],
    }),
    [t]
  );
  return inventoryRoutes;
}
