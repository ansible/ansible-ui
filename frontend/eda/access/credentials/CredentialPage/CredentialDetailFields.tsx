import { PageDetail, useGetPageUrl } from '@ansible/ansible-ui-framework';
import { PageDetailCodeEditor } from '@ansible/ansible-ui-framework/PageDetails/PageDetailCodeEditor';
import { capitalizeFirstLetter } from '@ansible/ansible-ui-framework/utils/strings';
import { useGet } from '@ansible/common-ui/crud/useGet';
import { Label, LabelGroup } from '@patternfly/react-core';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { edaAPI } from '../../../common/eda-utils';
import { EdaCredential } from '../../../interfaces/EdaCredential';
import { EdaRoute } from '../../../main/EdaRoutes';
import { CredentialPluginsInputSource } from '../hooks/useCredentialSecretModal';

export function CredentialDetailFields(props: {
  credential: EdaCredential;
  inputSources?: Record<string, CredentialPluginsInputSource>;
}) {
  const { t } = useTranslation();
  const { credential, inputSources = {} } = props;
  const credentialInputs = credential.inputs ?? {};

  if (Object.keys(credentialInputs).length === 0 && Object.keys(inputSources).length === 0) {
    return <></>;
  }

  const enabledOptions: string[] = [];
  Object.entries(credentialInputs).forEach(([label, value]) => {
    if (typeof value === 'boolean' && value === true) {
      enabledOptions.push(capitalizeFirstLetter(label));
    }
  });

  const extraFieldNames = Object.keys(inputSources).filter(
    (fieldName) => !(fieldName in credentialInputs)
  );

  return (
    <>
      {Object.entries(credentialInputs).map(([fieldName, fieldValue]) => {
        const inputSource = inputSources[fieldName];
        const isBoolean = typeof fieldValue === 'boolean';

        if (isBoolean && !inputSource) {
          return null;
        }

        if (inputSource) {
          return (
            <CredentialExternalField
              key={fieldName}
              fieldName={fieldName}
              inputSource={inputSource}
            />
          );
        }

        return (
          <PageDetail key={fieldName} label={capitalizeFirstLetter(fieldName)}>
            {fieldValue === '$encrypted$' ? t('Encrypted') : String(fieldValue)}
          </PageDetail>
        );
      })}
      {extraFieldNames.map((fieldName) => {
        const inputSource = inputSources[fieldName];
        if (!inputSource) {
          return null;
        }
        return (
          <CredentialExternalField
            key={fieldName}
            fieldName={fieldName}
            inputSource={inputSource}
          />
        );
      })}
      {enabledOptions.length > 0 && (
        <PageDetail key={'enabled_options'} label={t('Enabled options')}>
          {enabledOptions.join(', ')}
        </PageDetail>
      )}
    </>
  );
}

function CredentialExternalField(props: {
  fieldName: string;
  inputSource: CredentialPluginsInputSource;
}) {
  const { t } = useTranslation();
  const { fieldName, inputSource } = props;
  const getPageUrl = useGetPageUrl();

  const { data: sourceCredential } = useGet<EdaCredential>(
    inputSource.source_credential
      ? edaAPI`/eda-credentials/${inputSource.source_credential}/`
      : undefined
  );

  const credentialKind = sourceCredential?.credential_type?.kind || 'external';
  const credentialName = sourceCredential?.name || 'External credential';

  return (
    <>
      <PageDetail key={fieldName} label={capitalizeFirstLetter(fieldName) + ' *'}>
        <LabelGroup numLabels={1}>
          <Label color="blue" isClickable>
            <Link
              to={getPageUrl(EdaRoute.CredentialPage, {
                params: { id: inputSource.source_credential },
              })}
              style={{ textDecoration: 'none', color: 'inherit' }}
            >
              <strong>{capitalizeFirstLetter(credentialKind)}: </strong>
              {credentialName}
            </Link>
          </Label>
        </LabelGroup>
      </PageDetail>
      {inputSource.metadata && Object.keys(inputSource.metadata).length > 0 && (
        <PageDetailCodeEditor
          label={t('Metadata')}
          value={JSON.stringify(inputSource.metadata, null, 2)}
        />
      )}
    </>
  );
}
