import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { gotoHydrated } from './helpers';

const PATH = '/http-status-lookup';
const SEARCH = { name: 'Search by code or status text' };

async function settle(page: import('@playwright/test').Page) {
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => a.effect?.getTiming().iterations === Infinity || a.playState !== 'running'),
  );
}

async function blockingViolations(page: import('@playwright/test').Page) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  return results.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`);
}

test.describe('HTTP Status Lookup tool', () => {
  test('searches by code, name and description with a live count', async ({ page }) => {
    const search = page.getByRole('textbox', SEARCH);
    await gotoHydrated(page, PATH, search);
    const list = page.getByRole('list', { name: 'HTTP status codes' });
    await expect(list.getByRole('listitem')).toHaveCount(25);
    await search.fill('404');
    await expect(list.getByRole('listitem')).toHaveCount(1);
    await expect(page.getByTestId('status-summary')).toContainText('1 status code shown');
    await search.fill('rate limit');
    await expect(list).toContainText('Too Many Requests');
    await search.fill('4xx');
    await expect(list.getByRole('listitem')).toHaveCount(9);
  });

  test('slash focuses the search box', async ({ page }) => {
    const search = page.getByRole('textbox', SEARCH);
    await gotoHydrated(page, PATH, search);
    await page.locator('body').press('/');
    await expect(search).toBeFocused();
  });

  test('class chips filter the list and report counts', async ({ page }) => {
    await gotoHydrated(page, PATH, page.getByRole('textbox', SEARCH));
    const chip = page.getByRole('button', { name: /^5xx Server error/ });
    await expect(chip).toHaveAttribute('aria-pressed', 'false');
    await chip.click();
    await expect(chip).toHaveAttribute('aria-pressed', 'true');
    const list = page.getByRole('list', { name: 'HTTP status codes' });
    await expect(list.getByRole('listitem')).toHaveCount(5);
    await expect(list).not.toContainText('Not Found');
  });

  test('selecting a code opens details, related chips navigate and the hash updates', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoHydrated(page, PATH, page.getByRole('textbox', SEARCH));
    await page.getByRole('list', { name: 'HTTP status codes' }).getByRole('button', { name: /404/ }).click();
    const detail = page.getByTestId('status-detail');
    await expect(detail).toContainText('HTTP/1.1 404 Not Found');
    await expect(detail).toContainText('curl -i');
    await expect(detail).toContainText('RFC 9110');
    expect(new URL(page.url()).hash).toBe('#404');
    await detail.getByRole('button', { name: 'Show 410 Gone' }).click();
    await expect(detail).toContainText('HTTP/1.1 410 Gone');
    expect(new URL(page.url()).hash).toBe('#410');
  });

  test('a deep link opens on the code', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoHydrated(page, `${PATH}#429`, page.getByRole('textbox', SEARCH));
    await expect(page.getByTestId('status-detail')).toContainText('HTTP/1.1 429 Too Many Requests');
  });

  test('details open inline on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoHydrated(page, `${PATH}#503`, page.getByRole('textbox', SEARCH));
    await expect(page.getByTestId('status-detail-inline')).toContainText('HTTP/1.1 503 Service Unavailable');
  });

  test('shows a friendly empty state that can be cleared', async ({ page }) => {
    const search = page.getByRole('textbox', SEARCH);
    await gotoHydrated(page, PATH, search);
    await search.fill('zzzzzz');
    await expect(page.getByText('No status codes match “zzzzzz”.').first()).toBeVisible();
    await page.getByRole('button', { name: 'Clear search and filters' }).click();
    await expect(search).toHaveValue('');
    await expect(page.getByRole('list', { name: 'HTTP status codes' }).getByRole('listitem')).toHaveCount(25);
  });

  test('has no console errors, no horizontal scroll at 390px and no axe violations', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoHydrated(page, `${PATH}#404`, page.getByRole('textbox', SEARCH));
    await expect(page.getByTestId('status-detail-inline')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await settle(page);
    expect(await blockingViolations(page)).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('has no axe violations on a wide screen with details open', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoHydrated(page, `${PATH}#401`, page.getByRole('textbox', SEARCH));
    await expect(page.getByTestId('status-detail')).toContainText('401');
    await settle(page);
    expect(await blockingViolations(page)).toEqual([]);
  });
});
