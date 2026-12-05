import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { gotoHydrated } from './helpers';

const input = (page: import('@playwright/test').Page) => page.getByLabel('Color input');

test.describe('Color Converter', () => {
  test('converts, shows extra formats and contrast chips', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await gotoHydrated(page, '/color-converter', input(page));

    await input(page).fill('#ff0000');
    await expect(page.getByTestId('format-rgb')).toHaveText('rgb(255, 0, 0)');
    await expect(page.getByTestId('format-hsl')).toHaveText('hsl(0, 100%, 50%)');
    await expect(page.getByTestId('format-name')).toHaveText('red');
    await expect(page.getByTestId('format-oklch')).toContainText('oklch(62.8%');
    await expect(page.getByText('4.00:1 on white')).toBeVisible();

    await page.getByRole('button', { name: 'Copy HEX' }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('#FF0000');

    await input(page).fill('rgba(255, 0, 0, 0.5)');
    await expect(page.getByTestId('format-hex')).toHaveText('#FF000080');
  });

  test('shows friendly error with accepted formats', async ({ page }) => {
    await gotoHydrated(page, '/color-converter', input(page));
    await input(page).fill('not a color');
    await expect(page.getByRole('alert')).toContainText('valid HEX, RGB, or HSL');
    await expect(page.getByRole('alert')).toContainText('rebeccapurple');
  });

  test('tint scale and recent colors select colors', async ({ page }) => {
    await gotoHydrated(page, '/color-converter', input(page));
    await input(page).fill('#000000');
    await input(page).blur();
    await page.getByRole('button', { name: /^Use tint 80% color #CCCCCC/ }).click();
    await expect(input(page)).toHaveValue('#CCCCCC');
    await page.getByRole('button', { name: 'Use recent color #000000' }).click();
    await expect(input(page)).toHaveValue('#000000');
  });

  test('native picker updates the value', async ({ page }) => {
    await gotoHydrated(page, '/color-converter', input(page));
    await page.getByLabel('Color picker').fill('#00ff00');
    await expect(input(page)).toHaveValue('#00FF00');
  });

  test('has no console errors, no horizontal scroll at 390px, and passes axe', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoHydrated(page, '/color-converter', input(page));
    await input(page).fill('#ff0000');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await page.waitForTimeout(300);
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
    expect(errors).toEqual([]);
  });
});
