import {
  IPageAction,
  PageActionSelection,
  PageActionType,
  PageLayout,
  PageTable,
} from '@ansible/ansible-ui-framework';
import { useGet } from '@ansible/common-ui/crud/useGet';
import { ButtonVariant } from '@patternfly/react-core';
import { CubesIcon } from '@patternfly/react-icons';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { edaAPI } from '../../common/eda-utils';
import { useEdaActiveUser } from '../../common/useEdaActiveUser';
import { useEdaView } from '../../common/useEventDrivenView';
import { EdaActivationInstance } from '../../interfaces/EdaActivationInstance';
import { EdaRulebookActivation } from '../../interfaces/EdaRulebookActivation';
import { StatusEnum } from '../../interfaces/generated/eda-api';
import { useActivationHistoryColumns } from '../hooks/useActivationHistoryColumns';
import { useActivationHistoryFilters } from '../hooks/useActivationHistoryFilters';
import { useDeleteLogs } from '../hooks/useDeleteLogs';

export function RulebookActivationHistory() {
  const params = useParams<{ id: string }>();
  const { t } = useTranslation();
  const deleteLogs = useDeleteLogs();
  const { activeEdaUser } = useEdaActiveUser();
  const isSuperuser = activeEdaUser?.is_superuser === true;
  const { data: activation } = useGet<EdaRulebookActivation>(
    edaAPI`/activations/${params?.id || ''}/`
  );

  const toolbarFilters = useActivationHistoryFilters();

  const tableColumns = useActivationHistoryColumns();
  const view = useEdaView<EdaActivationInstance>({
    url: edaAPI`/activations/${params?.id || ''}/instances/`,
    toolbarFilters,
    tableColumns,
  });
  const toolbarActions = useMemo<IPageAction<EdaActivationInstance>[]>(
    () =>
      activation && isSuperuser && activation.status !== StatusEnum.Deleting
        ? [
            {
              type: PageActionType.Button,
              selection: PageActionSelection.None,
              label: t('Delete logs'),
              isPinned: true,
              variant: ButtonVariant.secondary,
              isDanger: true,
              onClick: () =>
                deleteLogs([{ id: activation.id, name: activation.name, scope: 'activation' }]),
            },
          ]
        : [],
    [activation, deleteLogs, isSuperuser, t]
  );
  return (
    <PageLayout>
      <PageTable
        tableColumns={tableColumns}
        toolbarFilters={toolbarFilters}
        toolbarActions={toolbarActions}
        errorStateTitle={t('Error loading history')}
        emptyStateTitle={t('No activation history')}
        emptyStateIcon={CubesIcon}
        emptyStateDescription={t('No history for this rulebook activation')}
        {...view}
        defaultSubtitle={t('Rulebook Activation History')}
      />
    </PageLayout>
  );
}
