import {
  DateTimeCell,
  PageDetail,
  PageDetails,
  TextCell,
  useGetPageUrl,
  usePageNavigate,
} from '@ansible/ansible-ui-framework';
import { LastModifiedPageDetail } from '@ansible/common-ui/LastModifiedPageDetail';
import { useGetItem } from '@ansible/common-ui/crud/useGet';
import { Label } from '@patternfly/react-core';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { awxAPI } from '../../../common/api/awx-utils';
import { ExecutionEnvironment } from '../../../interfaces/ExecutionEnvironment';
import { AwxRoute } from '../../../main/AwxRoutes';

export function ExecutionEnvironmentDetails() {
  const params = useParams<{ id: string }>();
  const { data: execution_environment } = useGetItem<ExecutionEnvironment>(
    awxAPI`/execution_environments/`,
    params.id
  );
  return execution_environment ? (
    <ExecutionEnvironmentDetailInner execution_env={execution_environment} />
  ) : null;
}

function executionEnvironmentPullLabel(pull: string, t: (text: string) => string) {
  switch (pull) {
    case 'always':
      return t('Always pull container before running');
    case 'missing':
      return t('Only pull the image if not present before running');
    case 'never':
      return t('Never pull container before running');
    default:
      return t('Missing');
  }
}

export function ExecutionEnvironmentDetailInner(props: { execution_env: ExecutionEnvironment }) {
  const { t } = useTranslation();
  const getPageUrl = useGetPageUrl();
  const pageNavigate = usePageNavigate();

  const execution_env = props.execution_env;

  return (
    <PageDetails
      data-cy="execution-environment-page-detail"
      data-testid="execution-environment-page-detail"
    >
      <PageDetail
        data-cy="execution-environment-name"
        data-testid="execution-environment-name"
        label={t('Name')}
      >
        {execution_env.name}
      </PageDetail>
      <PageDetail
        data-cy="execution-environment-image"
        data-testid="execution-environment-image"
        label={t('Image')}
        helpText={
          <span>
            {t(
              'The full image location, including the container registry, image name, and version tag.'
            )}
            <br />
            <br />
            {t(`Examples`)}
            <ul>
              <li>
                <code>
                  <b>quay.io/ansible/awx-ee:latest</b>
                </code>
              </li>
              <li>
                <code>
                  <b>repo/project/image-name:tag</b>
                </code>
              </li>
            </ul>
          </span>
        }
      >
        {execution_env.image}
      </PageDetail>
      <PageDetail
        data-cy="execution-environment-description"
        data-testid="execution-environment-description"
        label={t('Description')}
      >
        {execution_env.description}
      </PageDetail>
      <PageDetail
        data-cy="execution-environment-managed"
        data-testid="execution-environment-managed"
        label={t('Managed')}
      >{`${execution_env.managed}`}</PageDetail>
      <PageDetail data-cy="execution-environment-org" label={t('Organization')}>
        {execution_env.summary_fields?.organization ? (
          <TextCell
            text={execution_env.summary_fields?.organization?.name}
            to={getPageUrl(AwxRoute.OrganizationDetails, {
              params: { id: execution_env.summary_fields?.organization?.id },
            })}
          />
        ) : (
          t('Globally Available')
        )}
      </PageDetail>
      <PageDetail
        data-cy="execution-environment-pull"
        data-testid="execution-environment-pull"
        label={t('Pull')}
      >
        {executionEnvironmentPullLabel(execution_env.pull, t)}
      </PageDetail>
      <PageDetail
        data-cy="execution-environment-reg-cred"
        data-testid="execution-environment-reg-cred"
        label={t('Registry Credential')}
      >
        {execution_env?.summary_fields?.credential?.name ? (
          <Label variant="outline" color="blue">
            {execution_env?.summary_fields?.credential?.name}
          </Label>
        ) : undefined}
      </PageDetail>
      <PageDetail
        data-cy="execution-environment-created"
        data-testid="execution-environment-created"
        label={t('Created')}
      >
        <DateTimeCell
          value={execution_env.created}
          author={execution_env?.summary_fields?.created_by?.username}
          onClick={() =>
            pageNavigate(AwxRoute.UserDetails, {
              params: { id: execution_env?.summary_fields?.created_by?.id },
            })
          }
        />
      </PageDetail>
      <LastModifiedPageDetail
        data-cy="execution-environment-modified"
        data-testid="execution-environment-modified"
        value={execution_env.modified}
        author={execution_env?.summary_fields?.modified_by?.username}
        onClick={() =>
          pageNavigate(AwxRoute.UserDetails, {
            params: { id: execution_env?.summary_fields?.modified_by?.id },
          })
        }
      ></LastModifiedPageDetail>
    </PageDetails>
  );
}
