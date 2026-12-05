import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { gotoHydrated } from './helpers';

const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

test.describe('UUID Generator', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoHydrated(page, '/uuid', page.getByLabel(/How many/));
    await expect(page.getByTestId('uuid-primary')).toBeVisible();
  });

  test('generates v4 UUIDs on load and on demand', async ({ page }) => {
    const primary = page.getByTestId('uuid-primary');
    await expect(primary).toHaveText(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    const before = await primary.textContent();
    await page.getByRole('button', { name: /^Generate/ }).first().click();
    await expect(primary).not.toHaveText(before ?? '');
    await expect(page.getByTestId('uuid-status')).toContainText('Generated 5 version 4 UUIDs');
    await expect(page.getByTestId('uuid-stat-count')).toHaveText('5');
  });

  test('Ctrl+Enter generates and the count control is clamped', async ({ page }) => {
    await page.getByLabel(/How many/).fill('12');
    await page.keyboard.press('Control+Enter');
    await expect(page.getByTestId('uuid-stat-count')).toHaveText('12');
    await page.getByLabel(/How many/).fill('99999');
    await page.getByLabel(/How many/).press('Enter');
    await expect(page.getByTestId('uuid-stat-count')).toHaveText('1000');
  });

  test('switches version and formats the output', async ({ page }) => {
    await page.getByRole('radio', { name: 'v7 Time-ordered' }).click();
    await expect(page.getByTestId('uuid-primary')).toHaveText(/^[0-9a-f]{8}-[0-9a-f]{4}-7/);
    await page.getByRole('radio', { name: 'Nil' }).click();
    await expect(page.getByTestId('uuid-primary')).toHaveText('00000000-0000-0000-0000-000000000000');
    await page.getByRole('radio', { name: 'v4 Random' }).click();
    await page.getByLabel('UPPERCASE').check();
    await page.getByLabel('Hyphens').uncheck();
    await page.getByLabel('Wrap each in').selectOption('braces');
    await expect(page.getByTestId('uuid-primary')).toHaveText(/^\{[0-9A-F]{32}\}$/);
    await page.getByLabel('Output as').selectOption('json');
    await expect(page.locator('pre').first()).toContainText('[\n');
  });

  test('keeps the Pipe to menu on the main output, and clears and regenerates', async ({ page }) => {
    await page.getByRole('button', { name: /Pipe to/ }).click();
    await expect(page.getByRole('button', { name: 'Base64 Encoder' })).toBeVisible();
    await page.mouse.click(5, 300);
    await page.getByRole('button', { name: 'Clear' }).click();
    await expect(page.getByText('No UUIDs yet')).toBeVisible();
    await page.getByRole('button', { name: /Generate 5 UUIDs/ }).click();
    await expect(page.getByTestId('uuid-stat-count')).toHaveText('5');
  });

  test('downloads uuids.txt', async ({ page }) => {
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download .txt' }).click()]);
    expect(download.suggestedFilename()).toBe('uuids.txt');
  });

  test('inspects UUIDs and reports invalid input', async ({ page }) => {
    await expect(page.getByText('Paste a UUID, or try an example')).toBeVisible();
    await page.getByRole('button', { name: 'v7 example' }).click();
    await expect(page.getByText('Valid UUID')).toBeVisible();
    await expect(page.getByTestId('uuid-inspect')).toContainText('Version 7');
    await expect(page.getByTestId('uuid-inspect')).toContainText('2024-');
    await page.getByLabel('UUID to inspect').fill('nope');
    await expect(page.getByRole('alert')).toContainText('Invalid UUID');
    await page.getByRole('button', { name: 'Use first generated' }).click();
    await expect(page.getByTestId('uuid-inspect')).toContainText('Version 4');
  });

  test('has no console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', m => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', e => errors.push(String(e)));
    await gotoHydrated(page, '/uuid', page.getByLabel(/How many/));
    await expect(page.getByTestId('uuid-primary')).toHaveText(UUID_RE);
    expect(errors).toEqual([]);
  });

  test('has no horizontal scroll at 390px', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoHydrated(page, '/uuid', page.getByLabel(/How many/));
    await page.getByLabel('Hyphens').uncheck();
    await page.getByLabel('Wrap each in').selectOption('braces');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('passes axe wcag2a/2aa', async ({ page }) => {
    await page.getByRole('button', { name: 'v7 example' }).click();
    await page.waitForFunction(() =>
      document.getAnimations().every(a => a.effect?.getTiming().iterations === Infinity || a.playState !== 'running'),
    );
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const blocking = results.violations.filter(v => v.impact === 'serious' || v.impact === 'critical');
    expect(blocking.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(' | ')}`)).toEqual([]);
  });
});
