/**
 * PR screenshots for AAP-86490 (inline Dotted, DetailInfo, Unavailable).
 *
 * User org/teams pages live on standalone AWX routes (/access/users/…).
 * Instance surfaces use platform preview under /execution/infrastructure/….
 *
 * Usage (repo root, after platform + awx preview are running):
 *   DEV_SERVER_PROTOCOL=http PLATFORM_USERNAME=automation-admin \
 *     node --import tsx scripts/capture-aap-86490-screenshots.mjs
 */
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const playwrightDir = path.join(root, 'playwright');

const platformUI = (process.env.PLATFORM_UI ?? 'http://localhost:4100').replace(/\/+$/, '');
const awxUI = (process.env.AWX_UI ?? 'http://localhost:4101').replace(/\/+$/, '');
const outDir =
  process.env.OUT_DIR ?? path.join(root, '.cursor', 'pr-gallery', 'aap-86490');

const awxUser = {
  id: 31,
  type: 'user',
  url: '/api/v2/users/31/',
  username: 'automation-admin',
  email: 'automation-admin@example.test',
  first_name: 'Automation',
  last_name: 'Administrator',
  is_superuser: true,
  is_system_auditor: false,
  created: '2024-01-01T00:00:00Z',
  modified: '2024-01-01T00:00:00Z',
  summary_fields: { user_capabilities: { edit: true, delete: true } },
};

const instanceBase = {
  type: 'instance',
  uuid: 'visual-instance',
  health_check_pending: false,
  node_state: 'ready',
  cpu: 4,
  memory: 8589934592,
  cpu_capacity: 32,
  mem_capacity: 68,
  capacity_adjustment: '1.0',
  managed: false,
  errors: '',
  ip_address: '',
  listener_port: null,
  peers_from_control_nodes: false,
  jobs_running: 2,
  jobs_total: 10,
  summary_fields: { user_capabilities: { edit: true } },
  created: '2024-01-01T00:00:00Z',
  modified: '2024-01-01T00:00:00Z',
};

const instances = [
  {
    ...instanceBase,
    id: 1,
    hostname: 'awx-hybrid-1',
    node_type: 'hybrid',
    enabled: false,
    capacity: 100,
    consumed_capacity: 0,
    percent_capacity_remaining: 100,
  },
  {
    ...instanceBase,
    id: 2,
    hostname: 'receptor-hop',
    node_type: 'hop',
    enabled: true,
    capacity: 0,
    consumed_capacity: 0,
    percent_capacity_remaining: 0,
    jobs_running: 0,
  },
  {
    ...instanceBase,
    id: 3,
    hostname: 'awx-execution-1',
    node_type: 'execution',
    enabled: true,
    capacity: 80,
    consumed_capacity: 40,
    percent_capacity_remaining: 50,
    mem_capacity: 0,
    cpu_capacity: 0,
  },
];

const instanceGroup = {
  id: 1,
  type: 'instance_group',
  name: 'default',
  is_container_group: false,
  policy_instance_minimum: 0,
  policy_instance_percentage: 0,
  max_concurrent_jobs: 0,
  max_forks: 0,
  capacity: 0,
  percent_capacity_remaining: 0,
  summary_fields: { user_capabilities: { edit: true, delete: true } },
  created: '2024-01-01T00:00:00Z',
  modified: '2024-01-01T00:00:00Z',
};

const json = (body, status = 200) => ({
  status,
  contentType: 'application/json',
  body: JSON.stringify(body),
});

const meResponse = {
  count: 1,
  next: null,
  previous: null,
  results: [awxUser],
};

const emptyList = { count: 0, next: null, previous: null, results: [] };
const userOptions = { actions: { GET: {}, POST: {} } };
const awxConfig = {
  version: '4.6.0',
  license_info: { compliant: true, time_remaining: 99999 },
};
const authOptions = {};

async function installPlatformMocks(page) {
  const { installVisualMockApi } = await import(
    path.join(playwrightDir, 'tests/visual/visualMockApi.ts')
  );
  await installVisualMockApi(page, ['overview', 'platformUsers']);
  await page.route('**/api/controller/v2/config/**', (route) =>
    route.fulfill(json({ ...awxConfig, license_info: { compliant: true, time_remaining: 99999 } }))
  );
  await installControllerApiMocks(page);
}

async function installAwxMocks(page) {
  await page.route('**/api/v2/**', async (route) => {
    const url = route.request().url();
    const method = route.request().method();

    if (method === 'OPTIONS') {
      return route.fulfill(json(userOptions));
    }
    if (url.includes('/me/')) {
      return route.fulfill(json(meResponse));
    }
    if (url.includes('/config/')) {
      return route.fulfill(json(awxConfig));
    }
    if (url.includes('/auth/')) {
      return route.fulfill(json(authOptions));
    }
    if (url.includes('/settings/system')) {
      return route.fulfill(json({ IS_K8S: false }));
    }
    if (url.match(/\/users\/31\//)) {
      if (url.includes('/organizations/') || url.includes('/teams/') || url.includes('/roles/')) {
        return route.fulfill(json(emptyList));
      }
      return route.fulfill(json(awxUser));
    }
    if (url.endsWith('/users/') || url.includes('/users/?')) {
      return route.fulfill(json({ count: 1, next: null, previous: null, results: [awxUser] }));
    }
    return route.continue();
  });
}

async function installControllerApiMocks(page) {
  await page.route('**/api/controller/v2/settings/system/**', (route) =>
    route.fulfill(json({ IS_K8S: false }))
  );

  await page.route('**/api/controller/v2/instances/**', async (route) => {
    const url = route.request().url();
    if (route.request().method() === 'OPTIONS') {
      return route.fulfill(json(userOptions));
    }
    if (url.match(/\/instances\/\d+\/instance_groups\//)) {
      return route.fulfill(json(emptyList));
    }
    if (url.match(/\/instances\/1\//)) {
      return route.fulfill(json(instances[0]));
    }
    if (url.match(/\/instances\/\d+\//)) {
      const id = Number(url.match(/\/instances\/(\d+)\//)?.[1]);
      const instance = instances.find((item) => item.id === id) ?? instances[0];
      return route.fulfill(json(instance));
    }
    if (url.includes('/instances/?') || url.endsWith('/instances/')) {
      return route.fulfill(
        json({ count: instances.length, next: null, previous: null, results: instances })
      );
    }
    return route.continue();
  });

  await page.route('**/api/controller/v2/instance_groups/**', async (route) => {
    const url = route.request().url();
    if (route.request().method() === 'OPTIONS') {
      return route.fulfill(json(userOptions));
    }
    if (url.match(/\/instance_groups\/1\//)) {
      return route.fulfill(json(instanceGroup));
    }
    if (url.includes('/instance_groups/?') || url.endsWith('/instance_groups/')) {
      return route.fulfill(json({ count: 1, next: null, previous: null, results: [instanceGroup] }));
    }
    return route.continue();
  });
}

async function loginPlatform(page) {
  const username = process.env.PLATFORM_USERNAME ?? 'automation-admin';
  await page.goto(platformUI, { waitUntil: 'commit', timeout: 120_000 });
  const usernameField = page.locator('#pf-login-username-id');
  const toolbarUser = page.getByTestId('toolbar').getByRole('button', { name: username });
  await usernameField.or(toolbarUser).first().waitFor({ state: 'visible', timeout: 120_000 });
  if (await toolbarUser.isVisible().catch(() => false)) {
    return;
  }
  await usernameField.fill(username);
  await page.locator('#pf-login-password-id').fill(process.env.PLATFORM_PASSWORD ?? '');
  await page.locator('button[type="submit"]').click();
  await toolbarUser.waitFor({ state: 'visible', timeout: 120_000 });
}

async function loginAwx(page) {
  await page.goto(awxUI, { waitUntil: 'commit', timeout: 120_000 });
  await page.getByTestId('toolbar').waitFor({ state: 'visible', timeout: 120_000 });
}

async function captureMain(page, url, fileName, waitFor) {
  await page.goto(url, { waitUntil: 'commit', timeout: 120_000 });
  try {
    await waitFor(page);
  } catch (error) {
    await page.screenshot({
      path: path.join(outDir, fileName.replace('.png', '-debug-full.png')),
      fullPage: true,
    });
    throw error;
  }
  await page.waitForTimeout(500);
  const main = page.locator('.pf-v6-c-page__main');
  await main.waitFor({ state: 'visible', timeout: 60_000 });
  await main.screenshot({ path: path.join(outDir, fileName) });
}

async function main() {
  await mkdir(outDir, { recursive: true });
  const browser = await chromium.launch();

  {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.addInitScript(() => {
      window.__SWR_DEDUPING_INTERVAL__ = 0;
      window.__SWR_REFRESH_INTERVAL__ = 5000;
    });
    await installAwxMocks(page);
    await loginAwx(page);

    await captureMain(
      page,
      `${awxUI}/access/users/31/organizations`,
      'user-organizations-info-alert.png',
      async (p) => {
        await p
          .getByText('Adding a user to an organization adds them as a member only.')
          .waitFor({ state: 'visible', timeout: 60_000 });
      }
    );

    await captureMain(
      page,
      `${awxUI}/access/users/31/teams`,
      'user-teams-info-alert.png',
      async (p) => {
        await p
          .getByText('Being a team member grants the user all the permissions of the team.')
          .waitFor({ state: 'visible', timeout: 60_000 });
      }
    );
    await page.close();
  }

  {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.addInitScript(() => {
      window.__SWR_DEDUPING_INTERVAL__ = 0;
      window.__SWR_REFRESH_INTERVAL__ = 5000;
    });
    await installPlatformMocks(page);
    await loginPlatform(page);

    await captureMain(
      page,
      `${platformUI}/execution/infrastructure/instances`,
      'instances-list-dotted-and-unavailable.png',
      async (p) => {
        await p.getByRole('heading', { name: 'Instances' }).waitFor({ state: 'visible', timeout: 60_000 });
        await p.getByText('Hybrid').first().waitFor({ state: 'visible', timeout: 60_000 });
      }
    );

    await captureMain(
      page,
      `${platformUI}/execution/infrastructure/instances/1/details`,
      'instance-details-unavailable-capacity.png',
      async (p) => {
        await p.getByTestId('used-capacity').getByText('Unavailable').waitFor({
          state: 'visible',
          timeout: 60_000,
        });
      }
    );

    await captureMain(
      page,
      `${platformUI}/execution/infrastructure/instance-groups/1/details`,
      'instance-group-details-unavailable-capacity.png',
      async (p) => {
        await p.getByTestId('label-used-capacity').waitFor({ state: 'visible', timeout: 60_000 });
        await p.getByText('Unavailable').waitFor({ state: 'visible', timeout: 60_000 });
      }
    );
    await page.close();
  }

  await browser.close();
  console.log(`Screenshots written to ${outDir}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});