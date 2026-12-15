import { expect, test } from '@playwright/test';
import { setupAfter, setupBefore } from '@ansible/playwright/commands/setup';
import { installVisualMockApi } from './visualMockApi';
import { stabilizeVisualPage } from './visualStabilization';

test.beforeEach(async ({ page }) => {
  await installVisualMockApi(page, ['templates']);
});

test.afterEach(async ({ page }) => {
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await setupAfter({ page });
});

test.describe('Templates Loading - Visual Regression', () => {
  test(
    'should keep the templates loading table headerless with full-height placeholders',
    { tag: ['@visual'] },
    async ({ page }) => {
      let releaseTemplates: () => void = () => {};
      const templatesReady = new Promise<void>((resolve) => {
        releaseTemplates = resolve;
      });
      await page.route(
        (url) => url.pathname === '/api/controller/v2/unified_job_templates/',
        async (route) => {
          await templatesReady;
          await route.fallback();
        }
      );

      try {
        await setupBefore({ path: '/execution/templates' })({ page });
        const skeleton = page.locator('.pf-v6-c-skeleton');
        const table = page.locator('table.page-table').filter({ has: skeleton });
        await expect(table).toBeVisible({ timeout: 15_000 });
        await expect(table.getByRole('row')).toHaveCount(10);
        await expect(table.getByRole('columnheader')).toHaveCount(0);
        await expect(table.locator('.pf-v6-c-skeleton').first()).toHaveCSS('height', '27px');
        await expect(table).toHaveScreenshot('templates-list-loading-table.png', {
          maxDiffPixels: 0,
          animations: 'disabled',
        });
      } finally {
        releaseTemplates();
      }
    }
  );
});

test.describe('Templates List - Visual Regression', () => {
  test.beforeEach(async ({ page }) => {
    await setupBefore({ path: '/execution/templates' })({ page });
    await stabilizeVisualPage(page);
  });

  test(
    'should have no visual regressions on the templates list page',
    { tag: ['@visual'] },
    async ({ page }) => {
      await expect(page.getByRole('heading', { name: 'Templates' })).toBeVisible();
      await expect(page.getByText('Demo Job Template')).toBeVisible();

      await expect(page.locator('.pf-v6-c-page__main')).toHaveScreenshot(
        'templates-list-full-page.png',
        {
          maxDiffPixelRatio: 0.01,
          animations: 'disabled',
          mask: [page.locator('.pf-v6-c-pagination')],
        }
      );
    }
  );

  test(
    'should have no visual regressions in the templates list toolbar',
    { tag: ['@visual'] },
    async ({ page }) => {
      await expect(page.getByRole('heading', { name: 'Templates' })).toBeVisible();
      await expect(page.getByText('Demo Job Template')).toBeVisible();
      const toolbar = page.locator('.pf-v6-c-toolbar').first();
      await expect(toolbar).toBeVisible();
      await expect(toolbar).toHaveScreenshot('templates-list-toolbar.png', {
        maxDiffPixelRatio: 0.01,
        animations: 'disabled',
      });
    }
  );
});
