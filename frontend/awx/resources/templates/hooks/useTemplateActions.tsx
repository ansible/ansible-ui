import {
  IPageAction,
  PageActionSelection,
  PageActionType,
  useGetPageUrl,
} from '@ansible/ansible-ui-framework';
import { ButtonVariant } from '@patternfly/react-core';
import {
  CopyIcon,
  PencilAltIcon,
  ProjectDiagramIcon,
  RocketIcon,
  TrashIcon,
} from '@patternfly/react-icons';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { JobTemplate } from '../../../interfaces/JobTemplate';
import { WorkflowJobTemplate } from '../../../interfaces/WorkflowJobTemplate';
import { AwxRoute } from '../../../main/AwxRoutes';
import { useDeleteTemplates } from '../hooks/useDeleteTemplates';
import { useCopyTemplate } from './useCopyTemplate';
import { useLaunchTemplate } from './useLaunchTemplate';

type Template = JobTemplate | WorkflowJobTemplate;
type TemplateActionOptions = {
  onTemplatesDeleted: (templates: Template[]) => void;
  onTemplateCopied?: () => unknown;
  isJobTemplate?: boolean;
};

export function useTemplateActions({
  onTemplatesDeleted,
  onTemplateCopied = () => null,
  isJobTemplate,
}: TemplateActionOptions) {
  const { t } = useTranslation();
  const deleteTemplates = useDeleteTemplates(onTemplatesDeleted);
  const launchTemplate = useLaunchTemplate();
  const copyTemplate = useCopyTemplate(onTemplateCopied);
  const getPageUrl = useGetPageUrl();

  return useMemo<IPageAction<Template>[]>(() => {
    const itemActions: IPageAction<Template>[] = [
      {
        type: PageActionType.Link,
        isHidden: (template) => template?.type !== 'workflow_job_template',
        selection: PageActionSelection.Single,
        isPinned: true,
        icon: ProjectDiagramIcon,
        label: t('View workflow visualizer'),
        variant: ButtonVariant.primary,
        ouiaId: 'job-template-detail-edit-button',
        href: (template) =>
          getPageUrl(AwxRoute.WorkflowVisualizer, { params: { id: template.id } }),
      },
      {
        type: PageActionType.Button,
        selection: PageActionSelection.Single,
        icon: RocketIcon,
        label: t('Launch template'),
        onClick: (template: Template) => void launchTemplate(template),
        isDisabled: (template: Template) =>
          !template?.summary_fields.user_capabilities.start
            ? t('You do not have permission to launch this template')
            : undefined,
        variant: isJobTemplate ? ButtonVariant.primary : ButtonVariant.secondary,
        ouiaId: 'job-template-detail-launch-button',
        isDanger: false,
        isPinned: true,
      },
      {
        type: PageActionType.Link,
        selection: PageActionSelection.Single,
        isPinned: true,
        isHidden: (template) => !template?.summary_fields?.user_capabilities?.edit,
        icon: PencilAltIcon,
        label: t('Edit template'),
        ouiaId: 'job-template-detail-edit-button',
        href: (template) =>
          getPageUrl(
            template.type === 'job_template'
              ? AwxRoute.EditJobTemplate
              : AwxRoute.EditWorkflowJobTemplate,
            { params: { id: template?.id.toString() } }
          ),
      },
      {
        type: PageActionType.Button,
        selection: PageActionSelection.Single,
        icon: CopyIcon,
        label: t('Duplicate template'),
        onClick: (template: Template) => copyTemplate(template),
        isDisabled: (template: Template) =>
          !template?.summary_fields.user_capabilities.copy
            ? t('You do not have permission to duplicate this template')
            : undefined,
        ouiaId: 'job-template-detail-copy-button',
        isDanger: false,
      },
      { type: PageActionType.Seperator },
      {
        type: PageActionType.Button,
        selection: PageActionSelection.Single,
        icon: TrashIcon,
        isDisabled: (template) =>
          !template?.summary_fields?.user_capabilities?.delete
            ? t('You do not have permission to delete this template')
            : undefined,
        label: t('Delete template'),
        onClick: (template) => {
          if (!template) return;
          void deleteTemplates([template]);
        },
        ouiaId: 'job-template-detail-delete-button',
        isDanger: true,
      },
    ];
    return itemActions;
  }, [isJobTemplate, copyTemplate, deleteTemplates, getPageUrl, launchTemplate, t]);
}
