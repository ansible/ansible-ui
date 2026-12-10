import { EmptyStateCustom } from '@ansible/ansible-ui-framework/components/EmptyStateCustom';
import { EmptyStateError } from '@ansible/ansible-ui-framework/components/EmptyStateError';
import { Button } from '@patternfly/react-core';
import { KeyIcon, MonitoringIcon } from '@patternfly/react-icons';
import { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { useAwxActiveUser } from '../../common/useAwxActiveUser';

interface ErrorTextsType {
  title: string;
  description: string;
  button?: ReactElement;
}

function AnalyticsReportsErrorState(props: {
  error: string;
  errorTexts: Record<string, ErrorTextsType>;
}) {
  const { error, errorTexts } = props;
  if (error && errorTexts[error]) {
    return (
      <EmptyStateCustom
        title={errorTexts[error]?.title}
        description={errorTexts[error]?.description}
        icon={KeyIcon}
        button={errorTexts[error]?.button}
      />
    );
  }
  return <EmptyStateError />;
}

function AnalyticsReportsDisabledState(props: { isSuperuser: boolean }) {
  const { t } = useTranslation();
  const { isSuperuser } = props;

  return (
    <>
      <EmptyStateCustom
        title={t('Automation Analytics is currently not enabled to send data.')}
        description={
          isSuperuser
            ? t('Please click the button below to visit the settings page to set your credentials.')
            : t("Please contact your organization's administrator to add credentials.")
        }
        icon={MonitoringIcon}
        button={
          isSuperuser ? <Button onClick={() => null}>{t('Go to settings')}</Button> : undefined
        }
        footNote={t(
          'Gain insights into your deployments through visual dashboards and organization statistics, calculate your return on investment, explore automation processes details.'
        )}
      />
    </>
  );
}

export function AnalyticsErrorState(props: { error?: string }) {
  const { t } = useTranslation();
  const { activeAwxUser } = useAwxActiveUser();
  const { error } = props;

  const errorTexts: Record<string, ErrorTextsType> = {
    'analytics-upload-not-enabled': {
      title: t('Missing Gather data for Automation Analytics.'),
      description: t(
        "Please contact your organization's administrator to enable Gather data for Automation Analytics."
      ),
    },
    'missing-user': {
      title: t('Missing User for Automation Analytics.'),
      description: t(
        "Please contact your organization's administrator to add User for Automation Analytics."
      ),
    },
    'missing-password': {
      title: t('Missing Password for Automation Analytics.'),
      description: t(
        "Please contact your organization's administrator to add Password for Automation Analytics."
      ),
    },
    'missing-url': {
      title: t('Missing URL for Automation Analytics.'),
      description: t(
        "Please contact your organization's administrator to add URL for Automation Analytics."
      ),
    },
    unauthorized: {
      title: t('Missing Authentication for Automation Analytics.'),
      description: t("Please contact your organization's administrator to add credentials."),
    },
    'no-data-or-entitlement': {
      title: t("You have no entitlement available. Or there's no data."),
      description: t("Please contact your organization's administrator to add entitlements."),
    },
    'not-found': {
      title: t('Not Found'),
      description: t('Not Found'),
    },
    unknown: {
      title: t('There was an error on the server.'),
      description: t("Please contact your organization's administrator."),
    },
  };

  return (activeAwxUser?.is_superuser || activeAwxUser?.is_system_auditor) && !!error ? (
    <AnalyticsReportsErrorState error={error} errorTexts={errorTexts} />
  ) : (
    <AnalyticsReportsDisabledState isSuperuser={!!activeAwxUser?.is_superuser} />
  );
}
