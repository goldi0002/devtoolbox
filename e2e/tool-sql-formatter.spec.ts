import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { gotoHydrated } from './helpers';

const PATH = '/sql-formatter';

const seg = (page: Page, group: string, name: string) => page.getByRole('group', { name: group }).getByRole('button', { name, exact: true });

async function open(page: Page) {
  await gotoHydrated(page, PATH, seg(page, 'Mode', 'Format'));
}

async function typeInEditor(page: Page, text: string) {
  const editor = page.locator('.cm-content').first();
  await editor.click();
  await page.keyboard.press('ControlOrMeta+a');
  // Inserting an empty string does not replace the selection on every platform.
  if (text) await page.keyboard.insertText(text);
  else await page.keyboard.press('Backspace');
}

const output = (page: Page) => page.locator('.cm-content[aria-label$="SQL output"]');
const status = (page: Page) => page.locator('[aria-live="polite"]').filter({ hasText: /Formatted|Minified|Empty|Too large|Working/ });

test.describe('SQL Formatter', () => {
  test('formats the default sample with clause lines and stats', async ({ page }) => {
    await open(page);
    await expect(output(page)).toContainText('LEFT JOIN orders o ON u.id = o.user_id');
    await expect(status(page)).toContainText('Formatted · 14 lines, 1 statement');
    await expect(page.getByText(/^Statements\s*1$/)).toBeVisible();
  });

  test('keyword case, indent and AND/OR options change the output', async ({ page }) => {
    await open(page);
    await typeInEditor(page, "Select a, b From t Where x = 1 And y = 'From'");
    await expect(output(page)).toContainText('SELECT');
    await seg(page, 'Keywords', 'lower').click();
    await expect(output(page)).toContainText('select');
    await expect(output(page)).not.toContainText('SELECT');
    await seg(page, 'Keywords', 'Keep').click();
    await expect(output(page)).toContainText('Select');
    await page.getByLabel('Break AND / OR').uncheck();
    await expect(output(page)).toContainText("Where x = 1 And y = 'From'");
    await seg(page, 'Indent', '4 spaces').click();
    await expect(output(page)).toContainText('Select');
  });

  test('never alters string literal contents', async ({ page }) => {
    await open(page);
    await typeInEditor(page, "select 'select  *  from  t where a and b' as q from t -- from where");
    await expect(output(page)).toContainText("'select  *  from  t where a and b'");
    await expect(output(page)).toContainText('-- from where');
  });

  test('minify mode strips comments and reports savings', async ({ page }) => {
    await open(page);
    await typeInEditor(page, "select  a -- gone\n  from  t\n where b = '  keep  ';");
    await seg(page, 'Mode', 'Minify').click();
    await expect(output(page)).toContainText("select a from t where b = '  keep  ';");
    await expect(output(page)).not.toContainText('gone');
    await expect(status(page)).toContainText('Minified');
    await expect(page.getByText(/^Saved\s*\d+%$/)).toBeVisible();
  });

  test('sample buttons load a query and show the empty state after clearing', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: 'Multi-Join Report' }).click();
    await expect(output(page)).toContainText('LEFT JOIN categories cat ON cat.id = p.category_id');
    await page.getByRole('button', { name: 'Multiple Statements' }).click();
    await expect(status(page)).toContainText('3 statements');
    await typeInEditor(page, '');
    await expect(status(page)).toContainText('Empty');
    await expect(page.getByText('The result appears here as you type.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Download .sql' })).toBeDisabled();
  });

  test('warns about an unterminated string and unbalanced parentheses', async ({ page }) => {
    await open(page);
    await typeInEditor(page, "select (a from t where b = 'oops");
    await expect(page.getByText(/Unterminated string/)).toBeVisible();
    await expect(page.getByText(/Unbalanced parentheses/)).toBeVisible();
  });

  test('downloads a .sql file', async ({ page }) => {
    await open(page);
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download .sql' }).click();
    expect((await download).suggestedFilename()).toBe('query.formatted.sql');
  });

  test('refuses very large input with a clear message', async ({ page }) => {
    await open(page);
    await page.evaluate(() => {
      const big = `select ${'a, '.repeat(400_000)}b from t`;
      const el = document.querySelector('.cm-content') as HTMLElement;
      el.focus();
      const data = new DataTransfer();
      data.setData('text/plain', big);
      el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    });
    await expect(page.getByText(/Too large · /).first()).toBeVisible({ timeout: 20000 });
    await expect(page.getByText('The input is too large to process here.')).toBeVisible();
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
    await seg(page, 'Mode', 'Minify').click();
    await typeInEditor(page, "select '");
    await expect(status(page)).toContainText('Minified');
    expect(errors).toEqual([]);
  });

  for (const width of [1440, 390]) {
    test(`has no serious axe violations at ${width}px (format, minify and warning states)`, async ({ page }) => {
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
      await seg(page, 'Mode', 'Minify').click();
      await expect(status(page)).toContainText('Minified');
      expect(await scan()).toEqual([]);
      await typeInEditor(page, "select (a from 'oops");
      await expect(page.getByText(/Unterminated string/)).toBeVisible();
      expect(await scan()).toEqual([]);
    });
  }
});
