import { test, expect, type Page } from '@playwright/test';

const FAVORITES_KEY = 'toolbox4devs:favorites';
const RECENTS_KEY = 'toolbox4devs:recent-tools';

async function gotoHydrated(page: Page, path: string) {
  await page.goto(path, { waitUntil: 'networkidle' });
  await page.locator('h1').first().waitFor({ state: 'visible' });
  // Hydration is done once React has attached its props to a DOM node.
  await expect
    .poll(
      () =>
        page.evaluate(() =>
          Array.from(document.querySelectorAll('button')).some((el) =>
            Object.keys(el).some((key) => key.startsWith('__reactProps$'))
          )
        ),
      { timeout: 10000 }
    )
    .toBe(true);
}

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
  });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  return errors;
}

const PAGES = ['/', '/tools', '/dashboard', '/json-formatter', '/base64', '/qr-code-generator'];
const TOOL_PAGES = ['/json-formatter', '/base64', '/qr-code-generator'];

const STORAGE_STATES: Record<string, Record<string, string>> = {
  'empty localStorage': {},
  'seeded favorites and recents': {
    [FAVORITES_KEY]: JSON.stringify(['json-formatter', 'base64', 'qr-code-generator']),
    [RECENTS_KEY]: JSON.stringify(['base64', 'json-formatter']),
  },
};

async function seedStorage(page: Page, seed: Record<string, string>) {
  await page.addInitScript((entries) => {
    for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v);
  }, seed);
}

test.describe('no console or hydration errors', () => {
  for (const [label, seed] of Object.entries(STORAGE_STATES)) {
    for (const path of PAGES) {
      test(`${path} with ${label}`, async ({ page }) => {
        await seedStorage(page, seed);
        const errors = collectErrors(page);
        await gotoHydrated(page, path);
        expect(errors).toEqual([]);
      });
    }

    for (const path of TOOL_PAGES) {
      test(`${path} with ${label} and slow lazy chunks`, async ({ page }) => {
        await seedStorage(page, seed);
        // Delay every JS chunk except the entry (app-*.js) so the lazy tool component
        // resolves well after hydration starts.
        await page.route('**/assets/*.js', async (route) => {
          const file = new URL(route.request().url()).pathname.split('/').pop() ?? '';
          if (!file.startsWith('app-')) await new Promise((r) => setTimeout(r, 1000));
          await route.continue();
        });
        const errors = collectErrors(page);
        await gotoHydrated(page, path);
        expect(errors).toEqual([]);
      });
    }
  }
});

test.describe('layout regressions', () => {
  test('desktop sidebar stays in the viewport after scrolling', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoHydrated(page, '/tools');
    const sidebar = page.getByRole('complementary', { name: 'Sidebar' });
    await expect(sidebar).toBeVisible();

    const scrollable = await page.evaluate(
      () => document.documentElement.scrollHeight - window.innerHeight
    );
    expect(scrollable).toBeGreaterThan(300);

    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(300);

    const box = await sidebar.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.y).toBeGreaterThanOrEqual(-1);
    expect(box!.y).toBeLessThan(10);
    expect(box!.y + box!.height).toBeGreaterThan(890);
  });

  test('mobile menu panel reaches the viewport bottom', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoHydrated(page, '/');
    await page.getByRole('button', { name: 'Open menu' }).click();
    const panel = page.getByRole('complementary', { name: 'Menu' });
    await expect(panel).toBeVisible();
    // Let the fade-in animation settle before measuring.
    await page.waitForTimeout(500);
    const box = await panel.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.y + box!.height).toBeGreaterThanOrEqual(844 - 1);
  });

  test('json formatter shows its view tabs on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoHydrated(page, '/json-formatter');
    const tablist = page.getByRole('tablist', { name: 'View mode' });
    await expect(tablist).toBeVisible();
    await expect(tablist.getByRole('tab').first()).toBeVisible();
    const box = await tablist.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.y).toBeLessThan(844);
  });
});
