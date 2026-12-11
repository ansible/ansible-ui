import { usePageAlertToaster } from '@ansible/ansible-ui-framework';
import { usePostRequest } from '@ansible/common-ui/crud/usePostRequest';
import { getCopyResourceName } from '@ansible/common-ui/utils/copyResourceName';
import { AlertProps } from '@patternfly/react-core';
import { useTranslation } from 'react-i18next';
import { useAwxErrorMessageParser } from '../../../common/adapters/awxErrorAdapter';
import { awxAPI } from '../../../common/api/awx-utils';
import { JobTemplate } from '../../../interfaces/JobTemplate';
import { WorkflowJobTemplate } from '../../../interfaces/WorkflowJobTemplate';

export function useCopyTemplate(onComplete: () => void) {
  const { t } = useTranslation();
  const postRequest = usePostRequest();
  const alertToaster = usePageAlertToaster();
  const parseErrorMessage = useAwxErrorMessageParser();

  const copyTemplate = (template: JobTemplate | WorkflowJobTemplate) => {
    const successAlert: AlertProps = {
      variant: 'success',
      title: t(`${template.name} duplicated.`),
      timeout: 2000,
    };
    let copyUrl: string | undefined;
    if (template.type === 'job_template') {
      copyUrl = awxAPI`/job_templates/${template.id.toString()}/copy/`;
    } else if (template.type === 'workflow_job_template') {
      copyUrl = awxAPI`/workflow_job_templates/${template.id.toString()}/copy/`;
    }

    if (!copyUrl) {
      return;
    }

    postRequest(copyUrl, {
      name: getCopyResourceName(template.name),
    })
      .then(() => {
        alertToaster.addAlert(successAlert);
      })
      .catch((error: unknown) => {
        // Use addAlert (not replaceAlert): the success toast was never shown, so
        // replaceAlert would silently no-op and leave the user with no feedback
        // (e.g. on 403 from /copy/ when RBAC is stricter than user_capabilities.copy).
        const fallback = t(
          'Unable to duplicate this template. Please try again or contact your administrator.'
        );
        // Narrow unknown without String(error) → "[object Object]" becoming the toast text.
        const err = error instanceof Error ? error : new Error(fallback);
        const { message } = parseErrorMessage(err, fallback);
        alertToaster.addAlert({
          variant: 'danger',
          title: t('Failed to duplicate template'),
          children: message,
          timeout: 5000,
        });
      })
      .finally(onComplete);
  };
  return copyTemplate;
}
