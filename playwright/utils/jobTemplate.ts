import { JobTemplate as JobTemplateType } from '@ansible/awx-ui/interfaces/JobTemplate';
import { Page, expect } from '@playwright/test';
import { awxAPI } from '../commands/apiClient';
import { clickTableRow } from '../commands/clickTableRow';
import { confirmAndAssertDeletion } from '../commands/confirmAndAssertDeletion';
import { createE2EName } from '../commands/createE2EName';
import { filterTable } from '../commands/filterTable';
import { navigateTo } from '../commands/navigateTo';
import { expectJobOutputSuccess } from '../commands/jobOutputStatus';
import { waitForJobStatus } from '../commands/waitForJobStatus';
import { waitForResourceCopyResponse } from './copyResourceName';
import { Project } from './project';

export interface CreateJobTemplateOptions {
  name?: string;
  inventoryName?: string;
  projectName?: string;
  labels?: string[];
  PromptOnLaunch?: boolean;
  skipTagsPrompt?: boolean;
  extraVarsPrompt?: boolean;
  jobTagsPrompt?: boolean;
  survey?: boolean;
  createLabel?: boolean;
}

export interface RunJobTemplateOptions {
  doNotWait?: boolean;
  inventoryName?: string;
  labels?: string[];
  view?: 'list' | 'details';
  PromptOnLaunch?: boolean;
  survey?: {
    question: string;
    answerVar: string;
  };
}

export interface CreateJobTemplateAPIOptions {
  name?: string;
  inventoryId?: number;
  projectId?: number;
  playbook?: string;
  ask_inventory_on_launch?: boolean;
  ask_variables_on_launch?: boolean;
  ask_skip_tags_on_launch?: boolean;
  ask_labels_on_launch?: boolean;
  ask_credential_on_launch?: boolean;
  ask_instance_groups_on_launch?: boolean;
  labels?: string[];
}

async function lookupDemoProjectId(page: Page): Promise<number> {
  const result = await awxAPI.get<{ results: { id: number; name: string }[] }>(page, 'projects/', {
    params: { name: 'Demo Project' },
  });
  const match = result?.results?.find((p) => p.name === 'Demo Project');
  if (!match) {
    throw new Error('Demo Project not found on this server — specify a projectId explicitly');
  }
  return match.id;
}

async function selectTypeaheadOption(page: Page, name: string): Promise<void> {
  // Accessible name includes the option description (e.g. API-created resources).
  const option = page.getByRole('option', { name });
  await expect(option).toBeVisible({ timeout: 15_000 });
  await option.click();
}

export const JobTemplate = {
  api: {
    create: async (
      page: Page,
      options: CreateJobTemplateAPIOptions = {}
    ): Promise<JobTemplateType> => {
      const name = options.name ?? `e2e-job-template-${Date.now()}`;
      const playbook = options.playbook ?? 'hello_world.yml';
      const projectId = options.projectId ?? (await lookupDemoProjectId(page));

      const jobTemplate = await awxAPI.post<JobTemplateType>(page, 'job_templates/', {
        name,
        job_type: 'run',
        inventory: options.inventoryId ?? 1,
        project: projectId,
        playbook,
        ask_inventory_on_launch: options.ask_inventory_on_launch ?? false,
        ask_credential_on_launch: options.ask_credential_on_launch ?? false,
        ask_instance_groups_on_launch: options.ask_instance_groups_on_launch ?? false,
        ask_variables_on_launch: options.ask_variables_on_launch ?? false,
        ask_skip_tags_on_launch: options.ask_skip_tags_on_launch ?? false,
        ask_labels_on_launch: options.ask_labels_on_launch ?? false,
      });

      if (!jobTemplate) {
        throw new Error('Failed to create job template: API returned null');
      }

      return jobTemplate;
    },

    delete: async (page: Page, id: number): Promise<void> => {
      await awxAPI.delete(page, `job_templates/${id}/`);
    },

    cancelJob: async (page: Page, jobId: number): Promise<void> => {
      await awxAPI.post(page, `/jobs/${jobId}/cancel/`, {}).catch(() => {});
    },

    launch: async (
      page: Page,
      jobTemplateId: number,
      options: { waitForStatus?: string | string[] } = {}
    ): Promise<{ id: number; status: string }> => {
      const job = await awxAPI.post<{ id: number; status: string }>(
        page,
        `/job_templates/${jobTemplateId}/launch/`,
        {}
      );

      if (!job) {
        throw new Error('Failed to launch job template: API returned null');
      }

      const desiredStatus = options.waitForStatus ?? ['successful', 'failed', 'error', 'canceled'];
      const completedJob = await waitForJobStatus<{ id: number; status: string }>(
        {
          jobType: 'jobs',
          jobId: job.id,
          desiredStatus,
          throwOnFailure: false,
        },
        page
      );

      return { id: completedJob.id, status: completedJob.status };
    },

    /**
     * Deletes a job template after related jobs finish processing their events.
     * This is useful for cleanup when jobs may still be running.
     */
    deleteByName: async (page: Page, jobTemplateName: string): Promise<void> => {
      const templates = await awxAPI.get<{ results: { id: number; name: string }[] }>(
        page,
        '/job_templates/',
        { params: { name: jobTemplateName } }
      );

      if (!templates || templates.results.length === 0) {
        return;
      }

      const match = templates.results.find((t) => t.name === jobTemplateName);
      if (!match) {
        return;
      }
      const templateId = match.id;

      // Find all jobs for this template
      const jobs = await awxAPI.get<{
        results: { id: number; status: string; job_template: number }[];
      }>(page, '/jobs/', {
        params: { job_template: templateId },
      });

      if (jobs && jobs.results.length > 0) {
        const terminalStatuses = ['successful', 'failed', 'error', 'canceled'];
        // Cancel any running jobs
        for (const job of jobs.results) {
          const isRunning = !terminalStatuses.includes(job.status);
          if (isRunning) {
            await awxAPI
              .post(page, `/jobs/${job.id}/cancel/`, undefined, {
                expectStatus: 202,
              })
              .catch(() => {
                // Job may have already completed or cancellation not allowed
              });
          }
        }

        // A terminal job can still block deletion while its events are processed.
        for (const job of jobs.results) {
          await expect
            .poll(
              async () => {
                const updatedJob = await awxAPI.get<{
                  status: string;
                  event_processing_finished: boolean;
                }>(page, `/jobs/${job.id}/`);
                return (
                  updatedJob !== null &&
                  terminalStatuses.includes(updatedJob.status) &&
                  updatedJob.event_processing_finished
                );
              },
              {
                timeout: 30_000,
                message: `Job ${job.id} must finish processing events before deleting its template`,
              }
            )
            .toBe(true);
        }
      }

      // Now delete the template
      await awxAPI.delete(page, `/job_templates/${templateId}/`);
    },
  },

  ui: {
    create: async (page: Page, options: CreateJobTemplateOptions = {}): Promise<string> => {
      const jobTemplateName = options.name ?? createE2EName('job-template');
      const jobTemplateDescription = 'This is a JT description';
      const inventoryName = options.inventoryName ?? 'Demo Inventory';
      await navigateTo(page, 'Automation Execution', 'Templates');
      await expect(page.getByRole('heading', { name: 'Templates' })).toBeVisible({
        timeout: 5000,
      });
      await expect(page.getByRole('button', { name: 'Create template', exact: true })).toBeVisible({
        timeout: 5000,
      });
      await page.getByText('Create template', { exact: true }).click();
      await expect(page.getByRole('menuitem', { name: 'Create job template' })).toBeVisible();
      await page.getByRole('menuitem', { name: 'Create job template' }).click();
      await page.getByPlaceholder('Enter job template name').fill(jobTemplateName);
      await page.getByPlaceholder('Enter description').fill(jobTemplateDescription);
      if (options.PromptOnLaunch) {
        await page.locator('#ask_inventory_on_launch').check();
        await page.locator('#ask_execution_environment_on_launch').check();
        await page.locator('#ask_credential_on_launch').check();
        await page.locator('#ask_instance_groups_on_launch').check();
        await page.locator('#ask_labels_on_launch').check();
      } else {
        await page.getByRole('button', { name: 'Inventory' }).click();
        await page.getByRole('textbox', { name: 'Search input' }).fill(inventoryName);
        await selectTypeaheadOption(page, inventoryName);
      }
      const projectName = options.projectName ?? 'Demo Project';
      if (options.projectName) {
        await Project.api.waitForPlaybook(page, projectName);
      }
      await page.locator('#project-select').click();
      await page.getByRole('textbox', { name: 'Search input' }).fill(projectName);
      await page.getByRole('option', { name: projectName }).click();
      await expect(page.getByPlaceholder('Add a project, then select a')).toBeVisible();
      await page.getByRole('button', { name: 'Typeahead menu toggle', exact: true }).click();
      await page.getByPlaceholder('Add a project, then select a').fill('hello');
      await expect(page.getByRole('option', { name: 'hello_world.yml' })).toBeVisible();
      await page.getByRole('option', { name: 'hello_world.yml' }).click();
      if (options.labels) {
        for (const label of options.labels) {
          await expect(page.getByPlaceholder('Select or create labels')).toBeVisible();
          await page.getByPlaceholder('Select or create labels').fill(label);
          if (options.createLabel) {
            await page.getByRole('option', { name: 'Create' }).click();
          } else {
            await page.getByRole('option', { name: label, exact: true }).click();
          }
        }
      }
      if (options.extraVarsPrompt) {
        await page.locator('#ask_variables_on_launch').check();
      }
      if (options.skipTagsPrompt) {
        await page.locator('#ask_skip_tags_on_launch').check();
      }
      if (options.jobTagsPrompt) {
        await page.locator('#ask_tags_on_launch').check();
      }
      await expect(page.getByPlaceholder('Add a project, then select a')).toHaveValue(
        /hello_world\.yml$/
      );
      await expect(page.getByRole('button', { name: 'Create job template' })).toBeVisible();
      await page.getByRole('button', { name: 'Create job template' }).click();
      await expect(page.getByRole('heading', { name: jobTemplateName })).toBeVisible();
      await expect(page.getByTestId('name').getByText(jobTemplateName)).toBeVisible();
      await expect(page.getByTestId('description').getByText(jobTemplateDescription)).toBeVisible();
      await expect(page.getByTestId('job-type').getByText('run')).toBeVisible();

      if (!options.PromptOnLaunch) {
        await expect(page.locator('#inventory')).toContainText(inventoryName);
      }
      await expect(page.locator('#project')).toContainText(projectName);
      await expect(page.locator('#playbook')).toContainText('hello_world.yml');
      if (options.survey) {
        await page.getByRole('tab', { name: 'Survey' }).click();
        await page.getByRole('link', { name: 'Create survey question' }).click();
        await page.getByRole('textbox', { name: 'Question' }).click();
        await page.getByRole('textbox', { name: 'Question' }).fill('Question 1');
        await page.getByRole('textbox', { name: 'Answer variable name' }).click();
        await page.getByRole('textbox', { name: 'Answer variable name' }).fill('Variable1');
        await page.getByRole('button', { name: 'Create survey question' }).click();
        await expect(page.getByText('Survey enabled')).toBeVisible();
        await page.getByText('Survey enabled').click();
      }
      return jobTemplateName;
    },

    run: async (
      page: Page,
      jobTemplateName: string,
      options: RunJobTemplateOptions = {}
    ): Promise<void> => {
      const inventoryName = options?.inventoryName ?? 'Demo Inventory';
      await navigateTo(page, 'Automation Execution', 'Templates');
      if (options?.view === 'details') {
        await clickTableRow({ text: jobTemplateName }, page);
        await expect(page.getByRole('main')).toContainText(jobTemplateName);
        await page.locator('#launch-template').click();
      } else {
        await filterTable(
          { filterLabel: 'Name', filterValue: jobTemplateName, clearFilters: true },
          page
        );
        await page
          .getByRole('row', { name: jobTemplateName })
          .getByLabel('Launch template')
          .click();
      }
      if (options?.PromptOnLaunch) {
        await expect(
          page.getByRole('heading', { name: 'Prompt on Launch', exact: true })
        ).toBeVisible({
          timeout: 30000,
        });
        await page.getByRole('button', { name: 'Inventory' }).click();
        await page.getByRole('textbox', { name: 'Search input' }).fill(inventoryName);
        await selectTypeaheadOption(page, inventoryName);
        await page.getByLabel('Execution environment').click();
        await page.getByRole('option', { name: 'Control Plane Execution' }).click();
        await page.getByLabel('Instance groups').click();
        await page.getByLabel('default').check();
        await page.getByRole('button', { name: 'Next' }).click();
        if (options?.survey) {
          await expect(page.getByLabel('Steps').getByRole('list')).toContainText('Survey');
          await page.getByRole('textbox', { name: options.survey.question }).fill('a1');
          await page.getByRole('button', { name: 'Next' }).click();
          await expect(page.getByRole('code')).toContainText(options.survey.answerVar + ': a1');
        }
        await expect(page.locator('#inventory')).toContainText(inventoryName);
        await expect(page.locator('#execution-environment')).toContainText(
          'Control Plane Execution'
        );
        await expect(page.locator('#instance-groups')).toContainText('default');
        for (const label of options.labels ?? []) {
          await page.locator('#labels').scrollIntoViewIfNeeded();
          await expect(page.locator('#labels')).toContainText(label);
        }
        await page.getByRole('button', { name: 'Finish' }).click();
      }
      await expect(page).toHaveURL(/\/jobs\/playbook\/\d+\/output/, { timeout: 30000 });
      await expect(page.getByRole('main')).toContainText('Output');
      if (!options?.doNotWait) {
        await expectJobOutputSuccess(page);
      }
      await page.getByRole('tab', { name: 'Details' }).click();
      await expect(page.locator('#name')).toContainText(jobTemplateName);
      if (!options?.doNotWait) {
        await expect(page.locator('#status')).toContainText('Success');
      }
      await expect(page.locator('#job-template')).toContainText(jobTemplateName);
    },

    delete: async (
      page: Page,
      jobTemplateName: string,
      view?: 'list' | 'details'
    ): Promise<void> => {
      await navigateTo(page, 'Automation Execution', 'Templates');
      await page.getByLabel('table view', { exact: true }).click();
      if (view === 'details') {
        await clickTableRow({ text: jobTemplateName }, page);
        await page.getByLabel('kebab dropdown toggle').click();
        await page.getByRole('menuitem', { name: 'Delete template' }).click();
      } else {
        await filterTable(
          { filterLabel: 'Name', filterValue: jobTemplateName, clearFilters: true },
          page
        );
        await page.getByRole('row', { name: jobTemplateName }).getByLabel('Select row').click();
        await page.getByLabel('toolbar actions').click();
        await page.getByRole('menuitem', { name: 'Delete template' }).click();
      }
      await confirmAndAssertDeletion(page);
    },

    copy: async (
      page: Page,
      jobTemplateName: string,
      view: 'list' | 'details' = 'list'
    ): Promise<string> => {
      await navigateTo(page, 'Automation Execution', 'Templates');
      await page.getByLabel('table view', { exact: true }).click();

      const copyResponsePromise = waitForResourceCopyResponse(page, jobTemplateName, {
        urlIncludes: '/job_templates/',
      });

      if (view === 'details') {
        await clickTableRow({ text: jobTemplateName }, page);
        await expect(page.getByRole('heading', { name: jobTemplateName })).toBeVisible();
        await page.getByLabel('kebab dropdown toggle').click();
        await page.waitForTimeout(1000);
        await page.getByRole('menuitem', { name: 'Duplicate template' }).click();
      } else {
        await filterTable(
          { filterLabel: 'Name', filterValue: jobTemplateName, clearFilters: true },
          page
        );
        await page
          .getByRole('row', { name: jobTemplateName })
          .getByLabel('kebab dropdown toggle')
          .click();
        await page.waitForTimeout(1000);
        await page.getByRole('menuitem', { name: 'Duplicate template' }).click();
      }

      const copiedName = await copyResponsePromise;

      await expect(page.locator('h4')).toContainText(
        `Success alert:${jobTemplateName} duplicated.`,
        {
          timeout: 10000,
        }
      );

      return copiedName;
    },
  },
} as const;
