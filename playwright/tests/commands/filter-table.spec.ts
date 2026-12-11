import { expect, Page, test } from '@playwright/test';
import { filterTable } from '../../commands/filterTable';

async function renderToolbar(page: Page, delay: number, multipleFilters: boolean) {
  await page.route('https://hub.test/collections**', (route) =>
    route.fulfill({ json: {}, headers: { 'Access-Control-Allow-Origin': '*' } })
  );
  const controls = `
    <div data-testid="filter-controls">
      ${multipleFilters ? '<button id="filter">Collection</button><div id="options" role="listbox" hidden><button role="option">Namespace</button></div>' : ''}
      <div id="filter-input"><input aria-label="Type to filter"><button aria-label="apply filter">Apply</button></div>
    </div>`;
  await page.setContent(`
    <main></main>
    <script>
      setTimeout(() => {
        document.querySelector('main').innerHTML = ${JSON.stringify(controls)};
        let filter = 'name';
        const selector = document.querySelector('#filter');
        if (selector) {
          selector.onclick = () => { document.querySelector('#options').hidden = false; };
          document.querySelector('[role=option]').onclick = () => {
            filter = 'namespace';
            selector.textContent = 'Namespace';
            document.querySelector('#options').hidden = true;
          };
        }
        document.querySelector('[aria-label="apply filter"]').onclick = () => {
          const query = new URLSearchParams({ [filter]: document.querySelector('input').value });
          fetch('https://hub.test/collections?' + query);
        };
      }, ${delay});
    </script>`);
}

test.describe('Table filter readiness', () => {
  test(
    'should honor the requested filter when the toolbar appears late',
    { tag: ['@mock'] },
    async ({ page }) => {
      // Reproduce a toolbar that mounts after the former fixed 200ms pause.
      await renderToolbar(page, 1500, true);
      const applied = page.waitForRequest('https://hub.test/collections**');

      await filterTable({ filterLabel: 'Namespace', filterValue: 'e2e_namespace' }, page);

      const query = new URL((await applied).url()).searchParams;
      expect(query.get('namespace')).toBe('e2e_namespace');
      expect(query.has('name')).toBe(false);
    }
  );

  test(
    'should support a single text filter without a filter selector',
    { tag: ['@mock'] },
    async ({ page }) => {
      await renderToolbar(page, 0, false);
      const applied = page.waitForRequest('https://hub.test/collections**');

      await filterTable({ filterLabel: 'Collection', filterValue: 'test_collection' }, page);

      expect(new URL((await applied).url()).searchParams.get('name')).toBe('test_collection');
    }
  );
});
