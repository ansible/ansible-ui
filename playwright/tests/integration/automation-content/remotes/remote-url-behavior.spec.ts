import { createE2EName } from '@ansible/playwright/commands/createE2EName';
import { setupAfter, setupBefore } from '@ansible/playwright/commands/setup';
import { installVisualMockApi } from '@ansible/playwright/tests/visual/visualMockApi';
import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }, testInfo) => {
  if (testInfo.project.metadata.mock) {
    await installVisualMockApi(page, []);
    await page.route('**/api/galaxy/_ui/v1/settings/**', (route) => route.fulfill({ json: {} }));
    await page.route('**/api/galaxy/_ui/v1/remotes/**', (route) =>
      route.fulfill({ json: { actions: { GET: {}, POST: {} } } })
    );
  }
  await page.route('**/api/galaxy/_ui/v1/feature-flags/**', (route) =>
    route.fulfill({ json: { collection_signing: true } })
  );
  if (testInfo.project.metadata.mock) {
    await page.route('**/api/**', (route) =>
      new URL(route.request().url()).pathname.startsWith('/api/')
        ? route.fallback()
        : route.continue()
    );
  }
  await setupBefore({ path: '/content/administration/remotes/create' })({ page }, testInfo);
});
test.afterEach(setupAfter);

test.describe('Hub - Remote URL behavior', () => {
  test('should require a requirements file only when the URL is a community remote', async ({
    page,
  }) => {
    await page.route('**/remotes/ansible/collection/**', (route) =>
      route.request().method() === 'POST'
        ? route.fulfill({
            status: 400,
            json: { non_field_errors: ['Submission intercepted by the browser test.'] },
          })
        : route.fallback()
    );
    const serverUrl = page.getByRole('textbox', { name: 'Server URL', exact: true });
    const submit = page.getByRole('button', { name: 'Create remote', exact: true });
    const requiredError = page.getByText('Requirements file is required.');

    await page
      .getByRole('textbox', { name: 'Name', exact: true })
      .fill(createE2EName('remote-url'));
    await serverUrl.fill('https://galaxy.ansible.com/api/');
    await submit.click();
    await expect(requiredError).toBeVisible();

    const submission = page.waitForRequest(
      (request) =>
        request.method() === 'POST' &&
        new URL(request.url()).pathname.endsWith('/remotes/ansible/collection/')
    );
    await serverUrl.fill('https://content.example.com/api/');
    await submit.click();
    await expect(requiredError).toBeHidden();
    expect((await submission).postDataJSON()).toMatchObject({
      url: 'https://content.example.com/api/',
    });
  });

  test('should recompute community requirements without resetting other inputs', async ({
    page,
  }) => {
    const serverUrl = page.getByRole('textbox', { name: 'Server URL', exact: true });
    const username = page.getByRole('textbox', { name: 'Server username', exact: true });
    const communityHelp = page.getByText(
      'This remote will only sync collections in this file and their dependencies.',
      { exact: true }
    );
    const optionalHelp = page.getByText(/^If you populate this requirements file, this remote/);

    await username.fill('remote-sync-user');
    await serverUrl.fill('https://galaxy.ansible.com/api/');
    await expect(communityHelp).toBeVisible();
    await expect(optionalHelp).toBeHidden();

    await serverUrl.fill('https://content.example.com/galaxy.ansible.com/');
    await expect(optionalHelp).toBeVisible();
    await expect(communityHelp).toBeHidden();

    await serverUrl.fill('not-a-url');
    await expect(optionalHelp).toBeVisible();
    await serverUrl.clear();
    await expect(optionalHelp).toBeVisible();

    await serverUrl.fill('https://GALAXY.ANSIBLE.COM/api/');
    await expect(communityHelp).toBeVisible();
    await expect(optionalHelp).toBeHidden();
    await expect(username).toHaveValue('remote-sync-user');
  });

  test('should show the signed-collection warning only for community URLs', async ({ page }) => {
    const serverUrl = page.getByRole('textbox', { name: 'Server URL', exact: true });
    const signedOnly = page.getByRole('checkbox', { name: 'Signed collections only', exact: true });
    const warning = page.getByRole('heading', {
      name: /Community content will never be synced if this setting is enabled/,
    });

    await signedOnly.check();
    await expect(warning).toBeHidden();

    await serverUrl.fill('https://galaxy.ansible.com/api/');
    await expect(warning).toBeVisible();

    await serverUrl.fill('https://galaxy.ansible.com.example.com/api/');
    await expect(warning).toBeHidden();
    await expect(signedOnly).toBeChecked();

    await serverUrl.fill('https://galaxy.ansible.com/api/');
    await expect(warning).toBeVisible();
    await signedOnly.uncheck();
    await expect(warning).toBeHidden();
  });
});
