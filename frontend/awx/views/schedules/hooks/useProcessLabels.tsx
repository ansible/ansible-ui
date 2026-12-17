import { useAbortController } from '@ansible/ansible-ui-framework/hooks/useAbortController';
import { requestGet } from '@ansible/common-ui/crud/Data';
import { usePostRequest } from '@ansible/common-ui/crud/usePostRequest';
import { useCallback } from 'react';
import { AwxItemsResponse } from '../../../common/AwxItemsResponse';
import { awxAPI } from '../../../common/api/awx-utils';
import { getAddedAndRemoved } from '../../../common/util/getAddedAndRemoved';
import { Label } from '../../../interfaces/Label';
import { LaunchConfiguration } from '../../../interfaces/LaunchConfiguration';
import { Organization } from '../../../interfaces/Organization';
import { PromptFormValues } from '../../../resources/templates/WorkflowVisualizer/types';

async function getDefaultOrganization(): Promise<number> {
  const itemsResponse = await requestGet<AwxItemsResponse<Organization>>(awxAPI`/organizations/`);
  return itemsResponse.results[0].id || 1;
}
export const useProcessLabels = () => {
  const abortController = useAbortController();
  const postDisassociate = usePostRequest<{ id: number; disassociate: boolean }>();
  const postAssociateLabel = usePostRequest<
    { name: string; organization: number } | { id: number }
  >();

  return useCallback(
    async (
      scheduleId: number,
      labels: PromptFormValues['labels'],
      launch_config: LaunchConfiguration | null,
      organization?: number | null
    ) => {
      // Unknown launch config: do not associate/disassociate.
      if (!launch_config) {
        return;
      }

      const existingLabels = launch_config.defaults?.labels;

      if (launch_config.ask_labels_on_launch === true) {
        const defaultOrganization = organization ?? (await getDefaultOrganization());

        const { added, removed } = getAddedAndRemoved(
          existingLabels || [],
          labels ? labels || ([] as Label[]) : []
        );

        const disassociationPromises = removed.map((label: { id: number }) =>
          postDisassociate(
            awxAPI`/schedules/${scheduleId.toString()}/labels/`,
            {
              id: label.id,
              disassociate: true,
            },
            abortController.signal
          )
        );

        const associationPromises = added.map(
          (label: { name: string; id?: number; organization?: number }) =>
            postAssociateLabel(
              awxAPI`/schedules/${scheduleId.toString()}/labels/`,
              label.id
                ? { id: label.id }
                : {
                    name: label.name,
                    organization: label?.organization ?? defaultOrganization,
                  },
              abortController.signal
            )
        );

        await Promise.all([...disassociationPromises, ...associationPromises]);
      } else if (launch_config.ask_labels_on_launch === false && existingLabels) {
        const disassociationPromises = existingLabels.map((label: { id: number }) =>
          postDisassociate(
            awxAPI`/schedules/${scheduleId.toString()}/labels/`,
            {
              id: label.id,
              disassociate: true,
            },
            abortController.signal
          )
        );
        await Promise.all(disassociationPromises);
      }
    },
    [postDisassociate, postAssociateLabel, abortController]
  );
};
