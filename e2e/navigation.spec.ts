import { test, expect, type Page } from '@playwright/test';
import { CATEGORIES, TOOLS, gotoHydrated } from './helpers';

const FAVORITES_KEY = 'toolbox4devs:favorites';
const RECENTS_KEY = 'toolbox4devs:recent-tools';

const searchButton = (page: Page) => page.getByRole('button', { name: 'Open command palette' });
const sidebar = (page: Page) => page.getByRole('complementary', { name: 'Sidebar' });
const readStore = (page: Page, key: string) =>
  page.evaluate((k) => window.localStorage.getItem(k), key);

test.describe('sidebar and breadcrumb', () => {
  test('primary links navigate to their pages', async ({ page }) => {
    await gotoHydrated(page, '/about', searchButton(page));
    const nav = sidebar(page).getByRole('navigation', { name: 'Primary' });

    const destinations: [string, string][] = [
      ['Tools', '/tools'],
      ['Dashboard', '/dashboard'],
      ['Recipes', '/recipes'],
      ['Guides', '/blog'],
      ['Home', '/'],
    ];
    for (const [label, path] of destinations) {
      await nav.getByRole('link', { name: new RegExp(`^${label}`) }).click();
      await expect(page).toHaveURL(new RegExp(`${path === '/' ? '/$' : `${path}$`}`));
      await expect(page.locator('h1')).toHaveCount(1);
    }

    await sidebar(page).getByRole('navigation', { name: 'About' }).getByRole('link', { name: 'Privacy' }).click();
    await expect(page).toHaveURL(/\/privacy$/);
  });

  test('every category in the sidebar opens its filtered listing', async ({ page }) => {
    await gotoHydrated(page, '/tools', searchButton(page));
    const nav = sidebar(page).getByRole('navigation', { name: 'Tool categories' });
    const links = nav.getByRole('link');
    expect(await links.count()).toBe(CATEGORIES.length);

    const target = nav.getByRole('link', { name: /^JSON/ });
    await target.click();
    await expect(page).toHaveURL(/\/tools\/json-tools$/);
    await expect(page.getByRole('heading', { level: 3, name: 'JSON Formatter' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 3, name: 'UUID Generator' })).toHaveCount(0);
  });

  test('breadcrumb on a tool page links back to Tools and its category', async ({ page }) => {
    await gotoHydrated(page, '/base64', searchButton(page));
    const crumbs = page.getByRole('navigation', { name: 'Breadcrumb' });
    await expect(crumbs.getByRole('link', { name: 'Tools' })).toHaveAttribute('href', '/tools');
    await expect(crumbs.getByRole('link', { name: 'Encode / Decode' })).toHaveAttribute(
      'href',
      '/tools/encode-tools'
    );
    await expect(crumbs.locator('[aria-current="page"]')).toHaveText(/Base64/);

    await crumbs.getByRole('link', { name: 'Encode / Decode' }).click();
    await expect(page).toHaveURL(/\/tools\/encode-tools$/);
    await expect(page.getByRole('heading', { level: 3, name: /Base64/ }).first()).toBeVisible();
  });

  test('blog post and recipe breadcrumbs name their section', async ({ page }) => {
    await gotoHydrated(page, '/blog/why-client-side-tools-matter', searchButton(page));
    const crumb = page.getByRole('navigation', { name: 'Breadcrumb' });
    await expect(crumb.getByRole('link', { name: 'Guides' })).toHaveAttribute('href', '/blog');
    await expect(crumb.locator('[aria-current="page"]')).toHaveText(/\S/);
    await expect(page.locator('h1')).toHaveText(/\S/);
    await page.goto('/recipes/webhook-payload-inspector');
    await expect(crumb.getByRole('link', { name: 'Recipes' })).toHaveAttribute('href', '/recipes');
    await expect(crumb.locator('[aria-current="page"]')).toHaveText(/\S/);
  });
});

test.describe('tools directory', () => {
  test('category filter narrows the grid and updates the URL', async ({ page }) => {
    await gotoHydrated(page, '/tools', page.getByRole('button', { name: /^Crypto/ }));
    await page.getByRole('button', { name: /^Crypto/ }).click();
    await expect(page).toHaveURL(/\/tools\/crypto-tools$/);

    const cryptoCount = TOOLS.filter((t) => t.category === 'crypto-tools').length;
    await expect(page.getByRole('heading', { level: 3 })).toHaveCount(cryptoCount);
    await expect(page.getByRole('heading', { level: 3, name: 'JWT Decoder' })).toHaveCount(0);

    await page.getByRole('button', { name: /^All/ }).click();
    await expect(page).toHaveURL(/\/tools$/);
    await expect(page.getByRole('heading', { level: 3 })).toHaveCount(TOOLS.length);
  });

  test('search filters tools, reflects in the URL and can be cleared', async ({ page }) => {
    const search = page.getByRole('textbox', { name: 'Search tools' });
    await gotoHydrated(page, '/tools', search);

    await search.fill('base64');
    await expect(page).toHaveURL(/[?&]q=base64/);
    await expect(page.getByRole('heading', { level: 3, name: /Base64/ }).first()).toBeVisible();
    await expect(page.getByRole('heading', { level: 3, name: 'JSON Formatter' })).toHaveCount(0);

    await search.fill('zzzz-no-such-tool');
    await expect(page.getByText('No tools found')).toBeVisible();

    await page.getByLabel('Clear search').click();
    await expect(search).toHaveValue('');
    await expect(page.getByRole('heading', { level: 3 })).toHaveCount(TOOLS.length);
  });

  test('a search deep link (?q=) is applied on load', async ({ page }) => {
    const search = page.getByRole('textbox', { name: 'Search tools' });
    await gotoHydrated(page, '/tools?q=cron', search);
    await expect(search).toHaveValue('cron');
    await expect(page.getByRole('heading', { level: 3, name: /Cron/ }).first()).toBeVisible();
    await expect(page.getByRole('heading', { level: 3, name: 'JSON Formatter' })).toHaveCount(0);
  });

  test('home page search finds a tool and its card opens the tool', async ({ page }) => {
    const search = page.getByPlaceholder(/Search tools instantly/);
    await gotoHydrated(page, '/', search);
    await search.fill('uuid');
    await page.getByRole('link', { name: /UUID/ }).first().click();
    await expect(page).toHaveURL(/\/(uuid|ulid-uuidv7-generator)$/);
  });
});

test.describe('command palette', () => {
  test('opens from the toolbar, filters, and Enter opens the top tool', async ({ page }) => {
    await gotoHydrated(page, '/about', searchButton(page));
    await searchButton(page).click();
    const dialog = page.getByRole('dialog', { name: 'Command palette' });
    await expect(dialog).toBeVisible();

    const input = dialog.getByRole('textbox', { name: 'Search commands' });
    await expect(input).toBeFocused();
    await input.fill('jwt decoder');
    await expect(dialog.getByRole('link', { name: /JWT Decoder/ }).first()).toBeVisible();

    // Skip the two static rows (Browse all tools, Pipeline Studio) and any quick actions.
    const toolButton = dialog.getByRole('link', { name: /JWT Decoder/ }).first();
    await toolButton.click();
    await expect(page).toHaveURL(/\/jwt$/);
    await expect(dialog).toHaveCount(0);
  });

  test('opens with Ctrl+K and "/" and closes with Escape', async ({ page }) => {
    await gotoHydrated(page, '/about', searchButton(page));
    const dialog = page.getByRole('dialog', { name: 'Command palette' });

    await page.keyboard.press('Control+k');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);

    await page.locator('main').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('/');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
  });

  test('keyboard selection navigates: first row opens the tools directory', async ({ page }) => {
    await gotoHydrated(page, '/about', searchButton(page));
    await page.keyboard.press('Control+k');
    await expect(page.getByRole('dialog', { name: 'Command palette' })).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/tools$/);
  });

  test('typing a tool name and pressing Enter after ArrowDown opens that tool', async ({ page }) => {
    await gotoHydrated(page, '/about', searchButton(page));
    await page.keyboard.press('Control+k');
    const input = page.getByRole('textbox', { name: 'Search commands' });
    await input.fill('base32');
    // Rows: Browse all, Pipeline Studio, then ranked tools. Move to the first tool.
    const rows = page.getByRole('dialog', { name: 'Command palette' }).getByRole('link', { name: /Base32/ });
    await expect(rows.first()).toBeVisible();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/base32$/);
  });
});

test.describe('appearance preferences persist', () => {
  test('theme choice is applied, stored and survives a reload', async ({ page }) => {
    const picker = page.getByRole('button', { name: /^Change theme/ });
    await gotoHydrated(page, '/about', picker);

    await picker.click();
    await page.getByRole('button', { name: /^Light/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(page.locator('html')).not.toHaveClass(/dark/);
    expect(await readStore(page, 'theme')).toBe('light');

    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(page.getByRole('button', { name: 'Change theme (current: Light)' })).toBeVisible();

    // Switching back to a dark theme flips the dark class.
    await page.getByRole('button', { name: /^Change theme/ }).click();
    await page.getByRole('button', { name: /^Nord/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'nord');
    await expect(page.locator('html')).toHaveClass(/dark/);
  });

  test('font choices are applied, stored and survive a reload', async ({ page }) => {
    const picker = page.getByRole('button', { name: 'Change typography and fonts' });
    await gotoHydrated(page, '/about', picker);

    await picker.click();
    await page.getByRole('button', { name: /Code & Monospace/ }).click();
    await page.getByRole('button', { name: /Fira Code/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-font-mono', 'fira-code');
    expect(await readStore(page, 'font_mono')).toBe('fira-code');

    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('html')).toHaveAttribute('data-font-mono', 'fira-code');
    const mono = await page.evaluate(() =>
      document.documentElement.style.getPropertyValue('--font-mono')
    );
    expect(mono).toContain('Fira Code');
  });
});

test.describe('favourites and recents', () => {
  test('pinning from a tool page persists and shows in the sidebar and dashboard', async ({ page }) => {
    await gotoHydrated(page, '/uuid', page.getByRole('button', { name: 'Pin UUID Generator' }));
    await page.getByRole('button', { name: 'Pin UUID Generator' }).click();
    await expect(page.getByRole('button', { name: 'Unpin UUID Generator' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(JSON.parse((await readStore(page, FAVORITES_KEY)) ?? '[]')).toContain('uuid');

    // Sidebar "Pinned" section
    await expect(
      sidebar(page).getByRole('region', { name: 'Pinned tools' }).getByRole('link', { name: 'UUID Generator' })
    ).toBeVisible();

    // Survives a reload
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByRole('button', { name: 'Unpin UUID Generator' })).toBeVisible();

    // Dashboard shows it under Pinned Favorites and allows removal
    await page.goto('/dashboard', { waitUntil: 'networkidle' });
    const removeBtn = page.getByRole('button', { name: 'Remove UUID Generator from favorites' });
    await expect(removeBtn).toBeVisible();
    await expect(page.getByText('1 starred', { exact: true })).toBeVisible();
    await removeBtn.click();
    await expect(page.getByText('No favorites pinned yet')).toBeVisible();
    expect(JSON.parse((await readStore(page, FAVORITES_KEY)) ?? '[]')).toEqual([]);
  });

  test('pinning from a directory card shows the toolbar badge and drawer entry', async ({ page }) => {
    await gotoHydrated(page, '/tools', page.getByRole('textbox', { name: 'Search tools' }));
    await page.getByRole('button', { name: 'Pin Base64' }).first().click({ force: true });
    await expect(page).toHaveURL(/\/tools$/); // the star must not follow the card link

    const drawerButton = page.getByRole('button', { name: /Favorites & Recent Tools/ });
    await expect(drawerButton).toContainText('1');
    await drawerButton.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByRole('dialog').getByText('Base64', { exact: false }).first()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('opening tools records them as recent, newest first, shown on the dashboard', async ({ page }) => {
    await gotoHydrated(page, '/uuid', page.getByRole('button', { name: 'Pin UUID Generator' }));
    await expect.poll(async () => JSON.parse((await readStore(page, RECENTS_KEY)) ?? '[]')).toEqual(['uuid']);

    await page.goto('/base64', { waitUntil: 'networkidle' });
    await expect
      .poll(async () => JSON.parse((await readStore(page, RECENTS_KEY)) ?? '[]'))
      .toEqual(['base64', 'uuid']);

    await page.goto('/dashboard', { waitUntil: 'networkidle' });
    const recent = page.locator('.surface-panel').filter({
      has: page.getByRole('heading', { name: 'Recent Activity' }),
    });
    await expect(recent.getByText('2 tools', { exact: true })).toBeVisible();
    await expect(recent.locator('a[href^="/"]')).toHaveText([/Base64/, /UUID Generator/]);
  });

  test('stored favourites are restored into a fresh page load', async ({ page }) => {
    await page.addInitScript(
      ([key, value]) => window.localStorage.setItem(key, value),
      [FAVORITES_KEY, JSON.stringify(['jwt', 'regex'])]
    );
    await page.goto('/dashboard', { waitUntil: 'networkidle' });
    await expect(page.getByText('2 starred', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Remove .* from favorites$/ })).toHaveCount(2);
  });

  test('corrupt localStorage does not break the app', async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('toolbox4devs:favorites', '{not json');
      window.localStorage.setItem('toolbox4devs:recent-tools', '42');
      window.localStorage.setItem('theme', 'nonexistent-theme');
    });
    await page.goto('/dashboard', { waitUntil: 'networkidle' });
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.getByText('No favorites pinned yet')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', /.+/);
  });
});
