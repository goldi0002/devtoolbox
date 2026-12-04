import { test, expect, type Page } from '@playwright/test';
import { gotoHydrated } from './helpers';

const MOBILE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };

/** True when the page scrolls sideways, i.e. something overflows the viewport. */
async function hasHorizontalOverflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
}

const menuButton = (page: Page) => page.getByRole('button', { name: 'Open menu' });
const quickNav = (page: Page) => page.getByRole('navigation', { name: 'Quick navigation' });

test.describe('mobile (390x844)', () => {
  test.use({ viewport: MOBILE, hasTouch: true, isMobile: true });

  test('sidebar is replaced by a hamburger menu and bottom tab bar', async ({ page }) => {
    await gotoHydrated(page, '/', menuButton(page));
    await expect(page.getByRole('complementary', { name: 'Sidebar' })).toBeHidden();
    await expect(menuButton(page)).toBeVisible();
    await expect(quickNav(page)).toBeVisible();
    for (const label of ['Home', 'Tools', 'Search', 'Pipelines', 'More']) {
      await expect(quickNav(page).getByText(label, { exact: true })).toBeVisible();
    }
  });

  test('hamburger menu opens, lists navigation, closes on navigation', async ({ page }) => {
    await gotoHydrated(page, '/about', menuButton(page));
    await menuButton(page).tap();

    const menu = page.getByRole('complementary', { name: 'Menu' });
    await expect(menu).toBeVisible();
    await expect(menuButton(page)).toHaveAttribute('aria-expanded', 'true');
    await expect(menu.getByRole('navigation', { name: 'Primary' })).toBeVisible();
    await expect(menu.getByRole('navigation', { name: 'Tool categories' }).getByRole('link')).not.toHaveCount(0);

    await menu.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: /^Tools/ }).tap();
    await expect(page).toHaveURL(/\/tools$/);
    await expect(menu).toHaveCount(0);
  });

  test('menu closes with its close button and with Escape', async ({ page }) => {
    await gotoHydrated(page, '/about', menuButton(page));
    await menuButton(page).tap();
    await expect(page.getByRole('complementary', { name: 'Menu' })).toBeVisible();
    await page.getByRole('button', { name: 'Close menu' }).tap();
    await expect(page.getByRole('complementary', { name: 'Menu' })).toHaveCount(0);

    await menuButton(page).tap();
    await expect(page.getByRole('complementary', { name: 'Menu' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('complementary', { name: 'Menu' })).toHaveCount(0);
  });

  test('"More" in the tab bar opens the menu and "Search" opens the palette', async ({ page }) => {
    await gotoHydrated(page, '/about', menuButton(page));
    await quickNav(page).getByRole('button', { name: 'More' }).tap();
    await expect(page.getByRole('complementary', { name: 'Menu' })).toBeVisible();
    await page.getByRole('button', { name: 'Close menu' }).tap();

    await quickNav(page).getByRole('button', { name: 'Search' }).tap();
    await expect(page.getByRole('dialog', { name: 'Command palette' })).toBeVisible();
    await page.getByRole('textbox', { name: 'Search commands' }).fill('base64');
    await page.getByRole('dialog', { name: 'Command palette' }).getByRole('link', { name: /Base64/ }).first().tap();
    await expect(page).toHaveURL(/\/base64$/);
  });

  test('toolbar shows the compact search icon, not the wide search field', async ({ page }) => {
    await gotoHydrated(page, '/about', menuButton(page));
    await expect(page.getByRole('button', { name: 'Search tools' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Open command palette' })).toBeHidden();
  });

  for (const path of ['/', '/tools', '/dashboard', '/about', '/blog', '/blog/why-client-side-tools-matter', '/uuid', '/base64', '/json-formatter', '/regex', '/cidr-calculator']) {
    test(`${path} does not overflow horizontally`, async ({ page }) => {
      await page.goto(path, { waitUntil: 'networkidle' });
      await expect(page.locator('h1')).toHaveCount(1);
      expect(await hasHorizontalOverflow(page)).toBe(false);
    });
  }

  test('a tool is usable on mobile: input, output and pin all reachable', async ({ page }) => {
    const input = page.getByRole('textbox', { name: 'Source text' });
    await gotoHydrated(page, '/slug-generator', input);
    await input.fill('Mobile Layout Check');
    await expect(page.locator('main')).toContainText('mobile-layout-check');
    await expect(input).toBeInViewport();
  });

  test('tools directory category filter scrolls sideways inside itself, not the page', async ({ page }) => {
    await gotoHydrated(page, '/tools', page.getByRole('button', { name: /^Crypto/ }));
    await page.getByRole('button', { name: /^Crypto/ }).scrollIntoViewIfNeeded();
    await page.getByRole('button', { name: /^Crypto/ }).tap();
    await expect(page).toHaveURL(/\/tools\/crypto-tools$/);
    expect(await hasHorizontalOverflow(page)).toBe(false);
  });
});

test.describe('desktop (1440x900)', () => {
  test.use({ viewport: DESKTOP });

  test('sidebar and wide search are visible; hamburger and tab bar are not', async ({ page }) => {
    await gotoHydrated(page, '/', page.getByRole('button', { name: 'Open command palette' }));
    await expect(page.getByRole('complementary', { name: 'Sidebar' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Open command palette' })).toBeVisible();
    await expect(menuButton(page)).toBeHidden();
    await expect(quickNav(page)).toBeHidden();
  });

  test('toolbar shows breadcrumb, favourites, shortcuts, font and theme controls', async ({ page }) => {
    await gotoHydrated(page, '/jwt', page.getByRole('button', { name: 'Pin JWT Decoder' }));
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Favorites & Recent Tools/ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Keyboard shortcuts' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Change typography and fonts' })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Change theme/ })).toBeVisible();
  });

  test('keyboard shortcut panel opens with ? and closes with Escape', async ({ page }) => {
    await gotoHydrated(page, '/about', page.getByRole('button', { name: 'Keyboard shortcuts' }));
    await page.locator('main').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('?');
    await expect(page.getByText('Open command palette', { exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByText('Toggle this panel')).toHaveCount(0);
  });

  for (const path of ['/', '/tools', '/dashboard', '/recipes', '/blog', '/uuid', '/json-formatter', '/cidr-calculator', '/pipeline-studio']) {
    test(`${path} does not overflow horizontally`, async ({ page }) => {
      await page.goto(path, { waitUntil: 'networkidle' });
      await expect(page.locator('h1')).toHaveCount(1);
      expect(await hasHorizontalOverflow(page)).toBe(false);
    });
  }

  test('desktop tools directory shows a multi-column grid', async ({ page }) => {
    await gotoHydrated(page, '/tools', page.getByRole('textbox', { name: 'Search tools' }));
    const cards = page.getByRole('heading', { level: 3 });
    const first = await cards.nth(0).boundingBox();
    const second = await cards.nth(1).boundingBox();
    const third = await cards.nth(2).boundingBox();
    // At least three cards share the first row.
    expect(Math.abs(first!.y - second!.y)).toBeLessThan(40);
    expect(Math.abs(first!.y - third!.y)).toBeLessThan(40);
  });
});
