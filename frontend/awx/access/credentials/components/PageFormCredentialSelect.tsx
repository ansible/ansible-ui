import { ReactElement } from 'react';
import { FieldPath, FieldValues } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { QueryParams } from '@ansible/ansible-ui-framework';
import { awxAPI } from '../../../common/api/awx-utils';
import { Credential } from '../../../interfaces/Credential';
import { PageFormSingleSelectAwxResource } from '../../../common/PageFormSingleSelectAwxResource';
import { useCredentialsColumns } from '../hooks/useCredentialsColumns';
import { useCredentialsFilters } from '../hooks/useCredentialsFilters';
import { PageFormMultiSelectAwxResource } from '../../../common/PageFormMultiSelectAwxResource';
import { useCredentialsValidate } from '../hooks/useCredentialsValidate';

export function PageFormCredentialSelect<
  TFieldValues extends FieldValues = FieldValues,
  TFieldName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
>(props: {
  name: TFieldName;
  additionalControls?: ReactElement;
  id?: string;
  isDisabled?: string;
  isMultiple?: boolean;
  isRequired?: boolean;
  label?: string;
  labelHelp?: string;
  placeholder?: string;
  queryParams?: QueryParams;
  allowDuplicateCredentialTypes?: boolean;
  preventCredentialsThatNeedPasswordsOnLaunch?: boolean;
}) {
  const { t } = useTranslation();

  const credentialColumns = useCredentialsColumns({ disableLinks: true });
  const credentialFilters = useCredentialsFilters();
  const validateCredentials = useCredentialsValidate(
    !!props?.allowDuplicateCredentialTypes,
    props?.preventCredentialsThatNeedPasswordsOnLaunch
  );

  return props.isMultiple ? (
    <PageFormMultiSelectAwxResource<Credential>
      name={props.name}
      id={props.id ? props.id : 'credential'}
      label={props.label ? props.label : t('Credential')}
      placeholder={props.placeholder ? props.placeholder : t('Select credentials')}
      queryPlaceholder={t('Loading credentials...')}
      queryErrorText={t('Error loading credentials')}
      isRequired={props.isRequired}
      isDisabled={props.isDisabled}
      labelHelp={props.labelHelp}
      url={awxAPI`/credentials/`}
      tableColumns={credentialColumns}
      toolbarFilters={credentialFilters}
      queryParams={props.queryParams}
      additionalControls={props.additionalControls}
      compareOptionValues={(currentCredential: Credential, selectCredential: Credential) =>
        currentCredential.id === selectCredential.id
      }
      validate={validateCredentials}
      formatLabel={(credential: Credential) => {
        const orgName = credential.summary_fields.organization?.name;
        const typeName = credential.summary_fields.credential_type.name;
        return orgName
          ? `${credential.name} | ${typeName} | ${orgName}`
          : `${credential.name} | ${typeName}`;
      }}
      disableClearChips={false}
      disableClearSelection={false}
    />
  ) : (
    <PageFormSingleSelectAwxResource<Credential, TFieldValues, TFieldName>
      name={props.name}
      id={props.id ? props.id : 'credential'}
      label={props.label ? props.label : t('Credential')}
      placeholder={props.placeholder ? props.placeholder : t('Select credential')}
      queryPlaceholder={t('Loading credentials...')}
      queryErrorText={t('Error loading credentials')}
      isRequired={props.isRequired}
      isDisabled={props.isDisabled}
      labelHelp={props.labelHelp}
      url={awxAPI`/credentials/`}
      tableColumns={credentialColumns}
      toolbarFilters={credentialFilters}
      queryParams={props.queryParams}
      additionalControls={props.additionalControls}
    />
  );
}
