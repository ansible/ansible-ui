import { createE2EName } from '@ansible/playwright/commands/createE2EName';
import { navigateTo } from '@ansible/playwright/commands/navigateTo';
import { setupAfter, setupBefore } from '@ansible/playwright/commands/setup';
import { expect, test } from '@playwright/test';

test.use({ actionTimeout: 15_000 });
test.beforeEach(setupBefore({ path: '/execution/templates' }));
test.afterEach(setupAfter);

test.describe('Framework form controls in Controller workflows', () => {
  test(
    'should clear required and numeric-bound errors after correcting template inputs',
    { tag: ['@not_mock'] },
    async ({ page }) => {
      await page.getByText('Create template', { exact: true }).click();
      await page.getByRole('menuitem', { name: 'Create job template', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Create job template' })).toBeVisible();

      const name = page.getByRole('textbox', { name: 'Name', exact: true });
      const description = page.getByRole('textbox', { name: 'Description', exact: true });
      const requiredError = page.getByText('Name is required.');
      await name.fill('Temporary name');
      await name.clear();
      await description.click();
      await page.getByRole('button', { name: 'Create job template', exact: true }).click();
      await expect(requiredError).toBeVisible();

      await name.fill(createE2EName('form-controls'));
      await description.click();
      await expect(requiredError).toBeHidden();

      const forks = page.getByRole('spinbutton', { name: 'Forks', exact: true });
      const minimumError = page.getByText('Forks must be greater or equal to 0.');
      await forks.fill('-1');
      await description.click();
      await expect(minimumError).toBeVisible();

      await forks.fill('3');
      await description.click();
      await expect(forks).toHaveValue('3');
      await expect(minimumError).toBeHidden();

      await forks.clear();
      await description.click();
      await expect(forks).toHaveValue('');
      await expect(minimumError).toBeHidden();
    }
  );

  test(
    'should retain schedule date and time after correcting the required async selection',
    { tag: ['@not_mock'] },
    async ({ page }) => {
      await navigateTo(page, 'Automation Execution', 'Schedules');
      await page.getByRole('link', { name: 'Create schedule', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Create schedule' })).toBeVisible();

      await page.getByRole('button', { name: 'Select resource type', exact: true }).click();
      await page.getByRole('option', { name: 'Management job template', exact: true }).click();
      await page.getByRole('button', { name: 'Next', exact: true }).click();
      const resourceError = page.getByText('Management job template is required.');
      await expect(resourceError).toBeVisible();

      await page.getByLabel('Management job template *').click();
      await page.getByRole('option', { name: /^Cleanup Activity Stream/ }).click();
      await expect(resourceError).toBeHidden();
      await page
        .getByRole('textbox', { name: 'Schedule name', exact: true })
        .fill(createE2EName('schedule'));
      await page.getByRole('spinbutton', { name: 'Days of data to keep', exact: true }).fill('33');

      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 7);
      const dateValue = futureDate.toISOString().slice(0, 10);
      const date = page.getByRole('textbox', { name: 'Date picker', exact: true });
      const time = page.getByRole('textbox', { name: 'Time picker', exact: true });
      await date.fill(dateValue);
      await time.fill('03:45 PM');
      await time.press('Tab');

      await page.getByRole('button', { name: 'Next', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Save rule', exact: true })).toBeVisible();
      await page.getByRole('button', { name: 'Back', exact: true }).click();
      await expect(date).toHaveValue(dateValue);
      await expect(time).toHaveValue(/0?3:45 PM/);
      await expect(page.getByLabel('Management job template *')).toContainText(
        'Cleanup Activity Stream'
      );
    }
  );
});
