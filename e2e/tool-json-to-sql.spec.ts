import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { gotoHydrated } from './helpers';

const PATH = '/json-to-sql';

const dialect = (page: Page, name: string) => page.getByRole('group', { name: 'SQL dialect' }).getByRole('button', { name });

async function open(page: Page) {
  await gotoHydrated(page, PATH, dialect(page, 'PostgreSQL'));
}

async function typeInEditor(page: Page, text: string) {
  const editor = page.locator('.cm-content').first();
  await editor.click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.insertText(text);
}

const output = (page: Page) => page.locator('.cm-content[aria-label$="SQL output"]');
const status = (page: Page) => page.locator('[aria-live="polite"]').filter({ hasText: /Valid JSON|Empty|Invalid|Cannot convert/ });

test.describe('JSON to SQL', () => {
  test('generates PostgreSQL for the sample and shows stats and inferred columns', async ({ page }) => {
    await open(page);
    await expect(dialect(page, 'PostgreSQL')).toHaveAttribute('aria-pressed', 'true');
    await expect(output(page)).toContainText('CREATE TABLE "users"');
    await expect(output(page)).toContainText('"profile" JSONB');
    await expect(status(page)).toContainText('Valid JSON · 3 rows, 7 columns');
    await expect(page.getByRole('region', { name: 'Inferred columns table' })).toContainText('TIMESTAMPTZ');
    await expect(page.getByRole('region', { name: 'Inferred columns table' })).toContainText('PK');
  });

  test('switching dialect rewrites quoting and types', async ({ page }) => {
    await open(page);
    await dialect(page, 'MySQL').click();
    await expect(output(page)).toContainText('CREATE TABLE `users`');
    await expect(output(page)).toContainText('`is_active` TINYINT(1)');
    await dialect(page, 'SQL Server').click();
    await expect(output(page)).toContainText('CREATE TABLE [users]');
    await expect(output(page)).toContainText("N'alex_dev'");
    await dialect(page, 'SQLite').click();
    await expect(output(page)).toContainText('"created_at" TEXT');
    await dialect(page, 'Oracle').click();
    await expect(output(page)).toContainText('VARCHAR2(255)');
  });

  test('table name and options change the script', async ({ page }) => {
    await open(page);
    await page.getByLabel('Table name').fill('People');
    await expect(output(page)).toContainText('CREATE TABLE "people"');
    await page.getByLabel('Snake-case names').uncheck();
    await expect(output(page)).toContainText('CREATE TABLE "People"');
    await page.getByLabel('CREATE TABLE').uncheck();
    await expect(output(page)).not.toContainText('CREATE TABLE');
    await expect(output(page)).toContainText('INSERT INTO "People"');
    await page.getByLabel('INSERT', { exact: true }).uncheck();
    await expect(status(page)).toContainText('Cannot convert');
    await expect(page.getByText('Nothing to generate')).toBeVisible();
  });

  test('escapes quotes in the generated INSERT', async ({ page }) => {
    await open(page);
    await expect(output(page)).toContainText("'o''brien'");
    await typeInEditor(page, `[{"id": 1, "note": "it's \\\\ fine"}]`);
    await dialect(page, 'MySQL').click();
    await expect(output(page)).toContainText("'it''s \\\\ fine'");
  });

  test('reports invalid JSON with line, excerpt and hint, then recovers', async ({ page }) => {
    await open(page);
    await typeInEditor(page, '[\n  {"a": 1,},\n]');
    await expect(status(page)).toContainText('Invalid input · line 2');
    await expect(page.getByText('trailing comma')).toBeVisible();
    await expect(page.getByText('Fix the problem described under the input')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Download .sql' })).toBeDisabled();
    await typeInEditor(page, '[{"a": 1}]');
    await expect(status(page)).toContainText('Valid JSON · 1 row, 1 column');
  });

  test('explains valid JSON that is not rows and the empty state', async ({ page }) => {
    await open(page);
    await typeInEditor(page, '[1, 2]');
    await expect(page.getByText(/Item 0 of the array is a number/)).toBeVisible();
    await typeInEditor(page, '');
    await expect(status(page)).toContainText('Empty');
    await expect(page.getByText('The generated SQL appears here')).toBeVisible();
  });

  test('sample button restores the sample after clearing', async ({ page }) => {
    await open(page);
    await typeInEditor(page, '[{"z": 1}]');
    await expect(output(page)).toContainText('"z" INTEGER');
    await page.getByRole('button', { name: 'Load sample' }).click();
    await expect(output(page)).toContainText('"username"');
  });

  test('downloads a .sql file named after the table and dialect', async ({ page }) => {
    await open(page);
    await dialect(page, 'SQLite').click();
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download .sql' }).click();
    expect((await download).suggestedFilename()).toBe('users.sqlite.sql');
  });

  test('refuses very large input with a clear message', async ({ page }) => {
    await open(page);
    await page.evaluate(() => {
      // Drive the editor through a paste event so the 5 MB string never goes through the keyboard.
      const big = `[${'1,'.repeat(2_700_000)}1]`;
      const el = document.querySelector('.cm-content') as HTMLElement;
      el.focus();
      const data = new DataTransfer();
      data.setData('text/plain', big);
      el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    });
    await expect(page.getByText(/above the 5 MB limit/)).toBeVisible({ timeout: 20000 });
  });

  test('input and output sit side by side on a wide screen', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page);
    const a = await page.locator('.cm-editor').first().boundingBox();
    const b = await output(page).boundingBox();
    expect(a).not.toBeNull();
    expect(b).not.toBeNull();
    expect(Math.abs(a!.y - b!.y)).toBeLessThan(120);
    expect(a!.x + a!.width).toBeLessThanOrEqual(b!.x);
  });

  test('works at 390px without horizontal scroll', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page);
    await expect(output(page)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test('has no console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    await open(page);
    await dialect(page, 'Oracle').click();
    await typeInEditor(page, '{bad');
    await expect(status(page)).toContainText('Invalid');
    expect(errors).toEqual([]);
  });

  for (const width of [1440, 390]) {
    test(`has no serious axe violations at ${width}px (valid and invalid states)`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await open(page);
      const scan = async () => {
        await page.waitForFunction(() =>
          document.getAnimations().every((a) => a.effect?.getTiming().iterations === Infinity || a.playState !== 'running'),
        );
        const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
        return results.violations
          .filter((v) => v.impact === 'serious' || v.impact === 'critical')
          .map((v) => ({ id: v.id, targets: v.nodes.slice(0, 5).map((n) => n.target.join(' ')) }));
      };
      expect(await scan()).toEqual([]);
      await typeInEditor(page, '[{"a": 1,}]');
      await expect(status(page)).toContainText('Invalid');
      expect(await scan()).toEqual([]);
    });
  }
});
