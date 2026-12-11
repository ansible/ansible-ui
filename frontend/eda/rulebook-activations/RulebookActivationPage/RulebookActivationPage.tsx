import {
  IPageAction,
  PageActionSelection,
  PageActionType,
  PageActions,
  PageHeader,
  PageLayout,
  useGetPageUrl,
  usePageNavigate,
} from '@ansible/ansible-ui-framework';
import { PageRoutedTabs } from '@ansible/common-ui/PageRoutedTabs';
import { useGet } from '@ansible/common-ui/crud/useGet';
import { useOptions } from '@ansible/common-ui/crud/useOptions';
import { CopyIcon, PencilAltIcon, RedoIcon, TrashIcon } from '@patternfly/react-icons';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { edaAPI } from '../../common/eda-utils';
import { EdaRulebookActivation } from '../../interfaces/EdaRulebookActivation';
import { ActionsResponse, OptionsResponse } from '../../interfaces/OptionsResponse';
import { StatusEnum } from '../../interfaces/generated/eda-api';
import { EdaRoute } from '../../main/EdaRoutes';
import { useRulebookActivationPageHandlers } from '../hooks/useRulebookActivationPageHandlers';

export function RulebookActivationPage() {
  const { t } = useTranslation();
  const params = useParams<{ id: string }>();
  const pageNavigate = usePageNavigate();
  const getPageUrl = useGetPageUrl();

  const { data } = useOptions<OptionsResponse<ActionsResponse>>(
    edaAPI`/activations/${params.id ?? ''}/`
  );
  const canPatchActivation = Boolean(data?.actions?.['PATCH']);

  const { data: rulebookActivation, refresh } = useGet<EdaRulebookActivation>(
    edaAPI`/activations/${params.id ?? ''}/`
  );

  const canEditRulebookActivation = Boolean(
    data?.actions?.['PATCH'] && !rulebookActivation?.is_enabled
  );

  const {
    handleToggleActivation,
    restartRulebookActivation,
    copyRulebookActivation,
    deleteRulebookActivations,
    deleteLogs,
    isSuperuser,
  } = useRulebookActivationPageHandlers(refresh);

  const isActionTab = location.href.includes(
    getPageUrl(EdaRoute.RulebookActivationDetails, { params: { id: rulebookActivation?.id } })
  );

  const itemActions = useMemo<IPageAction<EdaRulebookActivation>[]>(() => {
    const actions: IPageAction<EdaRulebookActivation>[] = isActionTab
      ? [
          {
            type: PageActionType.Switch,
            selection: PageActionSelection.Single,
            ariaLabel: (isEnabled) =>
              isEnabled ? t('Click to disable instance') : t('Click to enable instance'),
            isPinned: true,
            label: rulebookActivation?.is_enabled
              ? t('Rulebook activation enabled')
              : t('Rulebook activation disabled'),
            onToggle: handleToggleActivation,
            isSwitchOn: (activation: EdaRulebookActivation) => activation.is_enabled ?? false,
            isDisabled: (activation: EdaRulebookActivation) =>
              activation?.status === StatusEnum.Stopping
                ? t('Cannot change activation status while stopping')
                : undefined,
          },
          {
            type: PageActionType.Button,
            selection: PageActionSelection.Single,
            icon: PencilAltIcon,
            label: t('Edit rulebook activation'),
            isPinned: true,
            isDisabled: () =>
              canEditRulebookActivation
                ? ''
                : t(`To edit this rulebook activation, you must first disable it.`),
            onClick: (activation: EdaRulebookActivation) =>
              pageNavigate(EdaRoute.EditRulebookActivation, { params: { id: activation.id } }),
          },
          {
            type: PageActionType.Button,
            selection: PageActionSelection.Single,
            icon: RedoIcon,
            label: t('Restart rulebook activation'),
            isDanger: false,
            isHidden: (activation: EdaRulebookActivation) => !activation.is_enabled,
            onClick: (activation: EdaRulebookActivation) => restartRulebookActivation(activation),
          },
          {
            type: PageActionType.Button,
            selection: PageActionSelection.Single,
            icon: CopyIcon,
            label: t(`Duplicate rulebook activation`),
            onClick: (activation: EdaRulebookActivation) => copyRulebookActivation(activation),
            isDisabled: () =>
              canPatchActivation
                ? ''
                : t(`The rulebook activation cannot be duplicated due to insufficient permission.`),
            isDanger: false,
          },
          {
            type: PageActionType.Seperator,
          },
          {
            type: PageActionType.Button,
            selection: PageActionSelection.Single,
            icon: TrashIcon,
            label: t('Delete logs'),
            isHidden: (activation: EdaRulebookActivation) =>
              !isSuperuser || activation?.status === StatusEnum.Deleting,
            onClick: (activation: EdaRulebookActivation) =>
              deleteLogs([{ id: activation.id, name: activation.name, scope: 'activation' }]),
            isDanger: true,
          },
          {
            type: PageActionType.Button,
            selection: PageActionSelection.Single,
            icon: TrashIcon,
            label: t('Delete rulebook activation'),
            onClick: (rulebookActivation: EdaRulebookActivation) =>
              deleteRulebookActivations(rulebookActivation),
            isDisabled: () =>
              canPatchActivation
                ? ''
                : t(`The rulebook activation cannot be deleted due to insufficient permission`),
            isDanger: true,
          },
        ]
      : [];
    return actions;
  }, [
    isActionTab,
    rulebookActivation?.is_enabled,
    t,
    handleToggleActivation,
    canEditRulebookActivation,
    pageNavigate,
    restartRulebookActivation,
    copyRulebookActivation,
    canPatchActivation,
    deleteRulebookActivations,
    deleteLogs,
    isSuperuser,
  ]);

  return (
    <PageLayout>
      <PageHeader
        title={rulebookActivation?.name}
        breadcrumbs={[
          { label: t('Rulebook Activations'), to: getPageUrl(EdaRoute.RulebookActivations) },
          { label: rulebookActivation?.name },
        ]}
        headerActions={
          <PageActions<EdaRulebookActivation>
            actions={itemActions}
            position={'right'}
            selectedItem={rulebookActivation}
          />
        }
      />
      <PageRoutedTabs
        backTab={{
          label: t('Back to Rulebook Activations'),
          page: EdaRoute.RulebookActivations,
          persistentFilterKey: 'rulebook-activations',
        }}
        tabs={[
          { label: t('Details'), page: EdaRoute.RulebookActivationDetails },
          { label: t('History'), page: EdaRoute.RulebookActivationHistory },
          { label: t('Team Access'), page: EdaRoute.RulebookActivationTeamAccess },
          { label: t('User Access'), page: EdaRoute.RulebookActivationUserAccess },
        ]}
        params={{ id: params.id }}
      />
    </PageLayout>
  );
}
