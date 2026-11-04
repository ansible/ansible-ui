import {
  ColumnModalOption,
  ColumnTableOption,
  DateTimeCell,
  ITableColumn,
  TextCell,
  useGetPageUrl,
} from '@ansible/ansible-ui-framework';
import { ElapsedTimeCell } from '@ansible/ansible-ui-framework/PageCells/ElapsedTimeCell';
import { StatusCell } from '@ansible/common-ui/Status';
import { useOrganizationNameColumn } from '@ansible/common-ui/columns';
import { useOptions } from '@ansible/common-ui/crud/useOptions';
import { LabelGroup } from '@patternfly/react-core';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { CredentialLabel } from '../../../common/CredentialLabel';
import { awxAPI } from '../../../common/api/awx-utils';
import { ActionsResponse, OptionsResponse } from '../../../interfaces/OptionsResponse';
import { SummaryFieldCredential } from '../../../interfaces/summary-fields/summary-fields';
import { UnifiedJob } from '../../../interfaces/UnifiedJob';
import { AwxRoute } from '../../../main/AwxRoutes';
import { useGetLaunchedByDetails, useGetScheduleUrl } from '../jobUtils';
import { useGetJobOutputUrl } from '../useGetJobOutputUrl';

/** Prefer credentials[]; fall back to singular credential (ad hoc / Run Command jobs). */
function getJobCredentials(job: UnifiedJob): SummaryFieldCredential[] {
  if (job.summary_fields.credentials?.length) {
    return job.summary_fields.credentials;
  }
  if (job.summary_fields.credential) {
    return [job.summary_fields.credential];
  }
  return [];
}

export function useJobsColumns(options?: { disableSort?: boolean; disableLinks?: boolean }) {
  const { t } = useTranslation();
  const getPageUrl = useGetPageUrl();
  const getScheduleUrl = useGetScheduleUrl();

  const { data } = useOptions<OptionsResponse<ActionsResponse>>(awxAPI`/inventory_sources/`);
  const inventorySourceChoices = useMemo(
    () =>
      Array.isArray(data?.actions?.['GET']?.source?.choices)
        ? data.actions['GET'].source.choices
        : [],
    [data]
  );

  const getJobOutputUrl = useGetJobOutputUrl();
  const getLaunchedByDetails = useGetLaunchedByDetails();
  const organizationNameColumn = useOrganizationNameColumn(AwxRoute.OrganizationDetails, options);
  const organizationColumn = useMemo(
    () => ({
      ...organizationNameColumn,
      table: ColumnTableOption.expanded,
      card: 'hidden' as const,
      list: 'hidden' as const,
      modal: ColumnModalOption.hidden,
    }),
    [organizationNameColumn]
  );

  const tableColumns = useMemo<ITableColumn<UnifiedJob>[]>(
    () => [
      {
        header: t('ID'),
        cell: (job: UnifiedJob) => job.id,
        sort: 'id',
        card: 'hidden',
        list: 'hidden',
        dashboard: 'hidden',
        minWidth: 0,
      },
      {
        header: t('Name'),
        cell: (job: UnifiedJob) => {
          return (
            <TextCell
              text={job.name}
              to={getJobOutputUrl(job)}
              disableLinks={options?.disableLinks}
            />
          );
        },
        sort: 'name',
        card: 'name',
        list: 'name',
      },
      {
        header: t('Status'),
        cell: (job: UnifiedJob) => <StatusCell status={job.status} />,
        sort: 'status',
      },
      {
        header: t('Type'),
        cell: (job: UnifiedJob) => {
          const jobTypes: { [key: string]: string } = {
            project_update: t`Source control update`,
            inventory_update: t`Inventory sync`,
            job: job.job_type === 'check' ? t`Playbook check` : t`Playbook run`,
            ad_hoc_command: t`Command`,
            system_job: t`Management job`,
            workflow_job: t`Workflow job`,
          };
          return <TextCell text={jobTypes[job.type]} />;
        },
        sort: 'type',
        card: 'subtitle',
        list: 'subtitle',
        dashboard: 'hidden',
      },
      {
        header: t('Labels'),
        type: 'labels',
        helpText: t('Labels used to describe job.'),
        value: (job: UnifiedJob) =>
          job.summary_fields?.labels
            ? job.summary_fields?.labels?.results.map((l) => l.name)
            : undefined,
        defaultSortDirection: 'desc',
        modal: ColumnModalOption.hidden,
        dashboard: 'hidden',
      },
      {
        header: t('Duration'),
        cell: (job: UnifiedJob) =>
          job.started && <ElapsedTimeCell start={job.started} finish={job.finished} />,
        modal: ColumnModalOption.hidden,
        list: 'secondary',
        dashboard: 'hidden',
      },
      {
        header: t('Started'),
        cell: (job: UnifiedJob) => job.started && <DateTimeCell value={job.started} />,
        sort: 'started',
        list: 'secondary',
        defaultSortDirection: 'desc',
        modal: ColumnModalOption.hidden,
        dashboard: 'hidden',
      },
      {
        header: t('Finished'),
        cell: (job: UnifiedJob) => (job.finished ? <DateTimeCell value={job.finished} /> : '--'),
        sort: 'finished',
        card: 'hidden',
        list: 'secondary',
        defaultSortDirection: 'desc',
        defaultSort: true,
        modal: ColumnModalOption.hidden,
        dashboard: 'hidden',
      },
      {
        header: t('Source'),
        cell: (job: UnifiedJob) =>
          inventorySourceChoices?.map(([string, label]) => (string === job.source ? label : null)),
        value: (job: UnifiedJob) => (job.source ? job.source : undefined),
        table: ColumnTableOption.expanded,
        card: 'hidden',
        list: 'hidden',
        defaultSortDirection: 'desc',
        modal: ColumnModalOption.hidden,
        dashboard: 'hidden',
      },
      {
        header: t('Launched by'),
        cell: (job: UnifiedJob) => {
          const { value: launchedByValue, link: launchedByLink } = getLaunchedByDetails(job) ?? {};
          if (launchedByLink) {
            return <Link to={`${launchedByLink}`}>{launchedByValue}</Link>;
          } else {
            return launchedByValue;
          }
        },
        table: ColumnTableOption.expanded,
        card: 'hidden',
        list: 'hidden',
        defaultSortDirection: 'desc',
        modal: ColumnModalOption.hidden,
        dashboard: 'hidden',
      },
      {
        header: t('Schedule'),
        cell: (job: UnifiedJob) => {
          return (
            <Link to={job.summary_fields?.schedule ? (getScheduleUrl(job) ?? '') : ''}>
              {job.summary_fields?.schedule?.name}
            </Link>
          );
        },
        value: (job: UnifiedJob) => job.summary_fields?.schedule?.name,
        table: ColumnTableOption.expanded,
        card: 'hidden',
        list: 'hidden',
        defaultSortDirection: 'desc',
        modal: ColumnModalOption.hidden,
        dashboard: 'hidden',
      },
      {
        header: t('Job template'),
        cell: (job: UnifiedJob) => (
          <Link
            to={getPageUrl(AwxRoute.JobTemplateDetails, {
              params: { id: job.summary_fields?.job_template?.id },
            })}
          >
            {job.summary_fields?.job_template?.name}
          </Link>
        ),
        value: (job: UnifiedJob) => job.summary_fields?.job_template?.name,
        table: ColumnTableOption.expanded,
        card: 'hidden',
        list: 'hidden',
        defaultSortDirection: 'desc',
        modal: ColumnModalOption.hidden,
        dashboard: 'hidden',
      },
      {
        header: t('Workflow job template'),
        cell: (job: UnifiedJob) => (
          <Link
            to={getPageUrl(AwxRoute.WorkflowJobTemplateDetails, {
              params: { id: job.summary_fields?.workflow_job_template?.id },
            })}
          >
            {job.summary_fields?.workflow_job_template?.name}
          </Link>
        ),
        value: (job: UnifiedJob) => job.summary_fields?.workflow_job_template?.name,
        table: ColumnTableOption.expanded,
        card: 'hidden',
        list: 'hidden',
        defaultSortDirection: 'desc',
        modal: ColumnModalOption.hidden,
        dashboard: 'hidden',
      },
      {
        header: t('Source workflow job'),
        cell: (job: UnifiedJob) => (
          <Link
            to={getPageUrl(AwxRoute.JobDetails, {
              params: {
                job_type: 'workflow',
                id: job.summary_fields.source_workflow_job?.id,
              },
            })}
          >
            {job.summary_fields.source_workflow_job?.name}
          </Link>
        ),
        value: (job: UnifiedJob) => job.summary_fields?.source_workflow_job?.name,
        table: ColumnTableOption.expanded,
        card: 'hidden',
        list: 'hidden',
        defaultSortDirection: 'desc',
        modal: ColumnModalOption.hidden,
        dashboard: 'hidden',
      },
      {
        header: t('Inventory'),
        cell: (job: UnifiedJob) => (
          <Link
            to={getPageUrl(AwxRoute.InventoryDetails, {
              params: {
                inventory_type: inventoryUrlPaths[job.summary_fields?.inventory?.kind ?? ''],
                id: job.summary_fields?.inventory?.id,
              },
            })}
          >
            {job.summary_fields?.inventory?.name}
          </Link>
        ),
        helpText: t('Inventory used on this job.'),
        value: (job: UnifiedJob) => job.summary_fields?.inventory?.name,
        table: ColumnTableOption.expanded,
        card: 'hidden',
        list: 'hidden',
        defaultSortDirection: 'desc',
        modal: ColumnModalOption.hidden,
        dashboard: 'hidden',
      },
      organizationColumn,
      {
        header: t('Project'),
        helpText: t('The project containing the playbook this job will execute.'),
        cell: (job: UnifiedJob) => (
          <Link
            to={getPageUrl(AwxRoute.ProjectDetails, {
              params: { id: job.summary_fields?.project?.id },
            })}
          >
            {job.summary_fields?.project?.name}
          </Link>
        ),
        value: (job: UnifiedJob) => job.summary_fields?.project?.name,
        table: ColumnTableOption.expanded,
        card: 'hidden',
        list: 'hidden',
        defaultSortDirection: 'desc',
        modal: ColumnModalOption.hidden,
        dashboard: 'hidden',
      },
      {
        header: t('Execution environment'),
        helpText: t('The execution environment used to run the job.'),
        cell: (job: UnifiedJob) => (
          <Link
            to={getPageUrl(AwxRoute.ExecutionEnvironmentDetails, {
              params: { id: job.summary_fields.execution_environment?.id },
            })}
          >
            {job.summary_fields.execution_environment?.name}
          </Link>
        ),
        value: (job: UnifiedJob) =>
          job.summary_fields?.execution_environment
            ? job.summary_fields?.execution_environment.name
            : undefined,
        table: ColumnTableOption.expanded,
        card: 'hidden',
        list: 'hidden',
        defaultSortDirection: 'desc',
        modal: ColumnModalOption.hidden,
        dashboard: 'hidden',
      },
      {
        header: t('Credentials'),
        helpText: t('Credential(s) used to access the nodes this job will be ran against.'),
        cell: (job: UnifiedJob) => {
          const credentials = getJobCredentials(job);
          return (
            <LabelGroup
              numLabels={5}
              collapsedText={t(`{{count}} more`, {
                count: credentials.length - 5,
              })}
            >
              {credentials.map((cred) => (
                <CredentialLabel credential={cred} key={cred.id} />
              ))}
            </LabelGroup>
          );
        },
        value: (job: UnifiedJob) => {
          const count = getJobCredentials(job).length;
          return count || undefined;
        },
        table: ColumnTableOption.expanded,
        card: 'hidden',
        list: 'hidden',
        defaultSortDirection: 'desc',
        modal: ColumnModalOption.hidden,
        dashboard: 'hidden',
      },
      {
        header: t('Explanation'),
        cell: (job: UnifiedJob) => job.job_explanation,
        value: (job: UnifiedJob) => (job.job_explanation ? job.job_explanation : undefined),
        table: ColumnTableOption.expanded,
        card: 'hidden',
        list: 'hidden',
        defaultSortDirection: 'desc',
        modal: ColumnModalOption.hidden,
        dashboard: 'hidden',
      },
      {
        header: t('Job slice'),
        helpText: t(
          'Divide the work done by this job template into the specified number of job slices, each running the same tasks against a portion of the inventory.'
        ),
        cell: (job: UnifiedJob) => (
          <span>{`${job.job_slice_number ?? 0}/${(job.job_slice_count ?? 0).toString()}`}</span>
        ),
        value: (job: UnifiedJob) => job.job_slice_count,
        table: ColumnTableOption.expanded,
        card: 'hidden',
        list: 'hidden',
        defaultSortDirection: 'desc',
        modal: ColumnModalOption.hidden,
        dashboard: 'hidden',
      },
      {
        header: t('Job slice parent'),
        cell: (_job: UnifiedJob) => <span>{t`True`}</span>,
        value: (job: UnifiedJob) => job.type === 'workflow_job' && job.is_sliced_job,
        table: ColumnTableOption.expanded,
        card: 'hidden',
        list: 'hidden',
        defaultSortDirection: 'desc',
        modal: ColumnModalOption.hidden,
        dashboard: 'hidden',
      },
    ],
    [
      getJobOutputUrl,
      getPageUrl,
      inventorySourceChoices,
      options?.disableLinks,
      t,
      getLaunchedByDetails,
      getScheduleUrl,
      organizationColumn,
    ]
  );
  return tableColumns;
}

const inventoryUrlPaths: { [key: string]: string } = {
  '': 'inventory',
  smart: 'smart_inventory',
  constructed: 'constructed_inventory',
};
