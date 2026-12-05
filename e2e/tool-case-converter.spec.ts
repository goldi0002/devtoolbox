import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { gotoHydrated } from './helpers';

const input = (page: Page) => page.getByRole('textbox', { name: 'Input', exact: true });
const rows = (page: Page) => page.getByTestId('all-conversions');
const mainOutput = (page: Page) => page.locator('pre').first();

test.describe('Case Converter', () => {
  test('converts live and shows every mode at once', async ({ page }) => {
    await gotoHydrated(page, '/case-converter', input(page));
    await input(page).fill('parseHTTPResponse2xx');
    await expect(rows(page)).toContainText('parse_http_response_2xx');
    await expect(rows(page)).toContainText('PARSE_HTTP_RESPONSE_2XX');
    await expect(rows(page)).toContainText('parse/http/response/2xx');
    await expect(rows(page).locator('li')).toHaveCount(11);
    await expect(page.getByText('Converted 1 line to camelCase.')).toBeVisible();
  });

  test('mode chips and rows select the main output', async ({ page }) => {
    await gotoHydrated(page, '/case-converter', input(page));
    await input(page).fill('hello big world');
    await expect(mainOutput(page)).toHaveText('helloBigWorld');

    const snake = page.getByRole('group', { name: 'Code identifiers' }).getByRole('button', { name: 'snake_case' });
    await snake.click();
    await expect(snake).toHaveAttribute('aria-pressed', 'true');
    await expect(mainOutput(page)).toHaveText('hello_big_world');

    await rows(page).getByRole('button', { name: /^kebab-case/ }).click();
    await expect(mainOutput(page)).toHaveText('hello-big-world');
    await expect(page.getByRole('group', { name: 'Code identifiers' }).getByRole('button', { name: 'kebab-case' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('converts multi-line input line by line', async ({ page }) => {
    await gotoHydrated(page, '/case-converter', input(page));
    await input(page).fill('first name\nlast-name\nemailAddress');
    await page.getByRole('button', { name: 'snake_case' }).first().click();
    await expect(mainOutput(page)).toHaveText('first_name\nlast_name\nemail_address');
    await expect(page.getByText('Converted 3 lines to snake_case.')).toBeVisible();
  });

  test('copies one conversion from its row', async ({ context, page }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await gotoHydrated(page, '/case-converter', input(page));
    await input(page).fill('hello world');
    await page.getByRole('button', { name: 'Copy CONSTANT_CASE result' }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('HELLO_WORLD');
  });

  test('empty state offers examples and Clear returns to it', async ({ page }) => {
    await gotoHydrated(page, '/case-converter', input(page));
    await input(page).fill('');
    await expect(page.getByText('appears here as you type')).toBeVisible();
    await page.getByRole('button', { name: 'Variable', exact: true }).click();
    await expect(input(page)).toHaveValue('parseHTTPResponse2xx');
    await expect(rows(page)).toContainText('parse_http_response_2xx');
    await page.getByRole('button', { name: 'Clear Input' }).click();
    await expect(input(page)).toHaveValue('');
    await expect(rows(page)).toHaveCount(0);
  });

  test('shows char, word and line counts', async ({ page }) => {
    await gotoHydrated(page, '/case-converter', input(page));
    await input(page).fill('one two\nthree');
    const counts = page.getByRole('group', { name: 'Input counts' });
    await expect(counts).toContainText('13 chars');
    await expect(counts).toContainText('3 words');
    await expect(counts).toContainText('2 lines');
  });

  test('logs no console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));
    await gotoHydrated(page, '/case-converter', input(page));
    await input(page).fill('some Text_here');
    expect(errors).toEqual([]);
  });

  test('has no horizontal scroll at 390px, even with a long unbroken value', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoHydrated(page, '/case-converter', input(page));
    await input(page).fill('aVeryLongIdentifier'.repeat(12));
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('has no serious or critical axe violations', async ({ page }) => {
    await gotoHydrated(page, '/case-converter', input(page));
    await page.waitForFunction(() =>
      document.getAnimations().every((a) => a.effect?.getTiming().iterations === Infinity || a.playState !== 'running'),
    );
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const blocking = results.violations
      .filter((v) => v.impact === 'serious' || v.impact === 'critical')
      .map((v) => ({ id: v.id, targets: v.nodes.slice(0, 5).map((n) => n.target.join(' ')) }));
    expect(blocking).toEqual([]);
  });
});
