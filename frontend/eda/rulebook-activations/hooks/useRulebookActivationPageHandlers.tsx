import { AlertProps } from '@patternfly/react-core';

import { usePageAlertToaster, usePageNavigate } from '@ansible/ansible-ui-framework';
import { postRequest } from '@ansible/common-ui/crud/Data';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { edaAPI, hasCopyNamePattern } from '../../common/eda-utils';
import { useEdaErrorMessageParser } from '../../common/edaErrorAdapter';
import { useEdaActiveUser } from '../../common/useEdaActiveUser';
import { EdaRulebookActivation } from '../../interfaces/EdaRulebookActivation';
import { StatusEnum } from '../../interfaces/generated/eda-api';
import { EdaRoute } from '../../main/EdaRoutes';
import {
  useDisableRulebookActivations,
  useDisableRulebookActivationsWithWarning,
  useEnableRulebookActivationsWithWarning,
  useRestartRulebookActivations,
  useRestartRulebookActivationsWithWarning,
} from './useControlRulebookActivations';
import { useCopyRulebookActivation } from './useCopyRulebookactivation';
import { useDeleteLogs } from './useDeleteLogs';
import {
  useDeleteRulebookActivations,
  useDeleteRulebookActivationsWithWarning,
} from './useDeleteRulebookActivations';

export function useRulebookActivationPageHandlers(refresh: () => void) {
  const { t } = useTranslation();
  const pageNavigate = usePageNavigate();
  const alertToaster = usePageAlertToaster();
  const parseError = useEdaErrorMessageParser();
  const deleteLogs = useDeleteLogs();
  const { activeEdaUser } = useEdaActiveUser();
  const isSuperuser = activeEdaUser?.is_superuser === true;

  const disableActivations = useDisableRulebookActivations((disabled) => {
    if (disabled.length > 0) {
      refresh();
    }
  });

  const disableActivationsWithWarning = useDisableRulebookActivationsWithWarning((disabled) => {
    if (disabled.length > 0) {
      refresh();
    }
  });

  const restartActivations = useRestartRulebookActivations((restarted) => {
    if (restarted.length > 0) {
      refresh();
    }
  });

  const copyRulebookActivation = useCopyRulebookActivation();
  const enableActivationsWithWarning = useEnableRulebookActivationsWithWarning(refresh);

  const deleteActivations = useDeleteRulebookActivations((deleted) => {
    if (deleted.length > 0) {
      pageNavigate(EdaRoute.RulebookActivations);
    }
  });

  const deleteActivationsWithWarning = useDeleteRulebookActivationsWithWarning((deleted) => {
    if (deleted.length > 0) {
      pageNavigate(EdaRoute.RulebookActivations);
    }
  });

  const enableRulebookActivation: (activation: EdaRulebookActivation) => Promise<void> =
    useCallback(
      async (activation) => {
        const alert: AlertProps = {
          variant: 'success',
          title: `${activation.name} ${t('enabled')}.`,
          timeout: 5000,
        };
        if (!activation.is_enabled && hasCopyNamePattern(activation?.name)) {
          // Dialog handles enable and refresh via onComplete callback
          enableActivationsWithWarning([activation]);
          return;
        } else {
          await postRequest(edaAPI`/activations/${activation.id.toString()}/enable/`, undefined)
            .then(() => alertToaster.addAlert(alert))
            .catch((err: Error) => {
              const errorResults = parseError(err);
              alertToaster.addAlert({
                variant: 'danger',
                title: `${t('Failed to enable')} ${activation.name}`,
                children: (
                  <>{errorResults.parsedErrors.map((errorResult) => errorResult.message)}</>
                ),
                timeout: 5000,
              });
            });
          refresh();
        }
      },
      [t, enableActivationsWithWarning, refresh, alertToaster, parseError]
    );

  const restartActivationsWithWarning = useRestartRulebookActivationsWithWarning(refresh);

  const restartRulebookActivation: (activation: EdaRulebookActivation) => Promise<void> =
    useCallback(
      async (activation: EdaRulebookActivation) => {
        if (activation.status === StatusEnum.WorkersOffline) {
          restartActivationsWithWarning([activation]);
        } else {
          await restartActivations([activation]);
        }
      },
      [restartActivationsWithWarning, restartActivations]
    );

  const disableRulebookActivation: (activation: EdaRulebookActivation) => void = useCallback(
    (activation) => {
      if (activation.status === StatusEnum.WorkersOffline) {
        disableActivationsWithWarning([activation]);
      } else {
        disableActivations([activation]);
      }
    },
    [disableActivationsWithWarning, disableActivations]
  );

  const handleToggleActivation = useCallback(
    (activation: EdaRulebookActivation, enabled: boolean) => {
      const toggleAction = enabled ? enableRulebookActivation : disableRulebookActivation;
      toggleAction(activation);
    },
    [enableRulebookActivation, disableRulebookActivation]
  );

  const deleteRulebookActivations: (activation: EdaRulebookActivation) => void = useCallback(
    (activation) => {
      if (activation.status === StatusEnum.WorkersOffline) {
        deleteActivationsWithWarning([activation]);
      } else {
        deleteActivations([activation]);
      }
    },
    [deleteActivationsWithWarning, deleteActivations]
  );

  return {
    handleToggleActivation,
    restartRulebookActivation,
    copyRulebookActivation,
    deleteRulebookActivations,
    deleteLogs,
    isSuperuser,
  };
}
