import { usePageAlertToaster, usePageDialog } from '@ansible/ansible-ui-framework';
import { usePostRequest } from '@ansible/common-ui/crud/usePostRequest';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { edaAPI } from '../../common/eda-utils';
import { useEdaErrorMessageParser } from '../../common/edaErrorAdapter';
import { DeleteLogsDialog } from '../components/DeleteLogsDialog';
import {
  buildPurgeRequest,
  DeleteLogsOptions,
  DeleteLogsTarget,
  PurgeRequest,
} from './purgeRequest';

// no refresh after success: the purge is queued, so the data has not changed yet
export function useDeleteLogs() {
  const { t } = useTranslation();
  const [, setDialog] = usePageDialog();
  const alertToaster = usePageAlertToaster();
  const parseError = useEdaErrorMessageParser();
  const postRequest = usePostRequest<PurgeRequest, { job_id: string }>();

  const submit = useCallback(
    async (targets: readonly DeleteLogsTarget[], options: DeleteLogsOptions) => {
      setDialog(undefined);
      try {
        const { job_id } = await postRequest(
          edaAPI`/logs/purge/`,
          buildPurgeRequest(targets, options)
        );
        alertToaster.addAlert({
          variant: 'success',
          title: t('Log deletion queued'),
          children: t('Job ID: {{jobId}}', { jobId: job_id }),
          timeout: 5000,
        });
      } catch (error) {
        alertToaster.addAlert({
          variant: 'danger',
          title: t('Failed to delete logs'),
          children: <>{parseError(error as Error).parsedErrors.map((e) => e.message)}</>,
          timeout: 5000,
        });
      }
    },
    [alertToaster, parseError, postRequest, setDialog, t]
  );

  return useCallback(
    (targets: readonly DeleteLogsTarget[]) =>
      setDialog(
        <DeleteLogsDialog
          targets={targets}
          onClose={() => setDialog(undefined)}
          onConfirm={(options) => void submit(targets, options)}
        />
      ),
    [setDialog, submit]
  );
}
