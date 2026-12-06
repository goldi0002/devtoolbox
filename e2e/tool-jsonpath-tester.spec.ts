import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { gotoHydrated } from './helpers';

const PATH = '/jsonpath-tester';
const expression = (page: Page) => page.getByRole('textbox', { name: 'JSONPath expression' });
const jsonField = (page: Page) => page.getByRole('textbox', { name: 'JSON', exact: true });
const count = (page: Page) => page.getByTestId('jsonpath-count');

async function open(page: Page) {
  await gotoHydrated(page, PATH, expression(page));
}

test.describe('JSONPath Tester', () => {
  test('shows match count, paths and values for the default query', async ({ page }) => {
    await open(page);
    await expect(count(page)).toHaveText('2');
    const items = page.getByTestId('jsonpath-matches').getByRole('listitem');
    await expect(items).toHaveCount(2);
    await expect(items.nth(0)).toContainText('$.store.book[0].title');
    await expect(items.nth(1)).toContainText('Moby Dick');
  });

  test('example chips, JSON view and no-match state', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: 'All prices' }).click();
    await expect(expression(page)).toHaveValue('$..price');
    await expect(count(page)).toHaveText('4');
    await page.getByRole('button', { name: 'JSON', exact: true }).click();
    const out = page.getByTestId('jsonpath-json-output');
    await expect(out).toContainText('19.95');
    expect(JSON.parse((await out.textContent()) ?? '')).toEqual([8.95, 12.99, 8.99, 19.95]);

    await expression(page).fill('$.nothing');
    await expect(page.getByText('No matches: the expression is valid')).toBeVisible();
    await expect(count(page)).toHaveText('0');
  });

  test('reports invalid expressions with the failing position and recovers', async ({ page }) => {
    await open(page);
    await expression(page).fill('$.store.book[');
    await expect(expression(page)).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByTestId('jsonpath-expression-status')).toContainText('Expression error: Invalid JSONPath');
    await expect(page.getByTestId('jsonpath-pointer')).toBeVisible();
    await expect(page.getByTestId('jsonpath-matches')).toHaveCount(0);
    await expression(page).fill('$.store.book[0]');
    await expect(expression(page)).not.toHaveAttribute('aria-invalid', 'true');
    await expect(count(page)).toHaveText('1');
  });

  test('invalid JSON shows line and column and jumps to the error', async ({ page }) => {
    await open(page);
    await jsonField(page).fill('{\n  "a": 1,\n  "b": oops\n}');
    const status = page.getByTestId('jsonpath-json-status');
    await expect(status).toContainText('Invalid JSON at line 3');
    await expect(page.getByTestId('jsonpath-matches')).toHaveCount(0);
    await page.getByRole('button', { name: 'Jump to error' }).click();
    await expect(jsonField(page)).toBeFocused();
    const selection = await jsonField(page).evaluate((el: HTMLTextAreaElement) => [el.selectionStart, el.value.slice(el.selectionStart, el.selectionEnd)]);
    expect(selection[0]).toBeGreaterThan(10);
    expect(selection[0]).toBeLessThan(25);
    // Fixing the JSON recovers.
    await page.getByRole('button', { name: 'Load sample data' }).click();
    await expect(count(page)).toHaveText('2');
  });

  test('cheat sheet examples can be tried', async ({ page }) => {
    await open(page);
    await page.getByTestId('jsonpath-cheatsheet').locator('summary').click();
    await page.getByRole('button', { name: 'Try $.store.book[::-1].title' }).click();
    await expect(expression(page)).toHaveValue('$.store.book[::-1].title');
    await expect(count(page)).toHaveText('3');
    await expect(page.getByTestId('jsonpath-matches').getByRole('listitem').first()).toContainText('Moby Dick');
  });

  test('has no console errors and passes axe (desktop and mobile)', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(size);
      await open(page);
      await page.getByTestId('jsonpath-cheatsheet').locator('summary').click();
      const scan = async () => {
        const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
        expect(results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
      };
      await scan();
      await expression(page).fill('$.store.book[');
      await scan();
      await jsonField(page).fill('{ nope');
      await scan();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    }
    expect(errors).toEqual([]);
  });
});
