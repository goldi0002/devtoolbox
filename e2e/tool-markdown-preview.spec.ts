import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { gotoHydrated } from './helpers';

const EDITOR = '.cm-content';

async function open(page: Page) {
  await gotoHydrated(page, '/markdown-preview', page.getByRole('button', { name: 'Load sample', exact: true }));
  await expect(page.locator(EDITOR)).toBeVisible();
}

async function setText(page: Page, text: string) {
  await page.locator(EDITOR).click();
  await page.keyboard.press('ControlOrMeta+a');
  if (text) await page.keyboard.insertText(text);
  else await page.keyboard.press('Delete');
}

const preview = (page: Page) => page.locator('.markdown-preview');

test.describe('Markdown Preview tool', () => {
  test('renders the sample and keeps a single h1', async ({ page }) => {
    await open(page);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(preview(page).locator('h2').first()).toHaveText('Markdown Preview');
    await expect(preview(page).locator('table')).toHaveCount(1);
    await expect(preview(page).locator('blockquote')).toContainText('Nothing leaves your device.');
    await expect(page.getByTestId('markdown-status')).toContainText('Rendered');
  });

  test('typing updates the preview and the HTML output', async ({ page }) => {
    await open(page);
    await setText(page, '## Typed heading\n\nSome **bold** text');
    await expect(preview(page).locator('h3')).toHaveText('Typed heading');
    await expect(preview(page).locator('strong')).toHaveText('bold');
    await expect(page.getByTestId('markdown-html-output')).toContainText('<strong>bold</strong>');
    await expect(page.getByText('Words', { exact: true })).toBeVisible();
  });

  test('clear shows the empty state and sample restores content', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: 'Clear', exact: true }).first().click();
    await expect(page.getByText('Start typing Markdown and the rendered document appears here.')).toBeVisible();
    await expect(page.getByTestId('markdown-status')).toContainText('The editor is empty');
    await expect(page.getByRole('button', { name: 'Download .html' })).toBeDisabled();
    await page.getByRole('button', { name: 'Load sample', exact: true }).click();
    await expect(preview(page).locator('table')).toHaveCount(1);
  });

  test('downloads the generated HTML as a complete page', async ({ page }) => {
    await open(page);
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Download .html' }).click(),
    ]);
    expect(download.suggestedFilename()).toBe('markdown-preview.html');
  });

  test('a script tag is escaped, not executed or rendered', async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { __pwned?: boolean }).__pwned = false;
    });
    await open(page);
    await setText(page, '<script>window.__pwned = true</script>\n\n<img src=x onerror="window.__pwned = true">');
    await expect(preview(page)).toContainText('<script>');
    await expect(preview(page).locator('script, img')).toHaveCount(0);
    expect(await page.evaluate(() => (window as unknown as { __pwned?: boolean }).__pwned)).toBe(false);
  });

  test('has no console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text());
    });
    page.on('pageerror', (e) => errors.push(e.message));
    await open(page);
    await setText(page, '# Hi\n\n- a\n- b');
    await expect(preview(page).locator('li')).toHaveCount(2);
    expect(errors).toEqual([]);
  });

  test.describe('mobile', () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test('Edit / Preview switch shows one pane at a time', async ({ page }) => {
      await open(page);
      const edit = page.getByRole('button', { name: 'Edit', exact: true });
      const view = page.getByRole('button', { name: 'Preview', exact: true });
      await expect(edit).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator(EDITOR)).toBeVisible();
      await expect(preview(page)).toBeHidden();
      await view.click();
      await expect(view).toHaveAttribute('aria-pressed', 'true');
      await expect(preview(page)).toBeVisible();
      await expect(page.locator(EDITOR)).toBeHidden();
      await edit.click();
      await expect(page.locator(EDITOR)).toBeVisible();
    });

    test('a wide table and long code scroll inside the preview, not the page', async ({ page }) => {
      await open(page);
      const cols = Array.from({ length: 12 }, (_, i) => `Column number ${i + 1}`);
      const table = [
        `| ${cols.join(' | ')} |`,
        `| ${cols.map(() => '---').join(' | ')} |`,
        `| ${cols.map((_, i) => `value-${i}-with-long-text`).join(' | ')} |`,
      ].join('\n');
      const code = '```\n' + 'x'.repeat(200) + '\n```';
      await setText(page, `${table}\n\n${code}\n\nhttps://example.com/${'a'.repeat(120)}`);
      await page.getByRole('button', { name: 'Preview', exact: true }).click();
      await expect(preview(page).locator('table')).toHaveCount(1);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      const tableScrolls = await preview(page).locator('table').evaluate((el) => el.scrollWidth > el.clientWidth);
      expect(tableScrolls).toBe(true);
    });
  });

  test('has no serious axe violations (wcag2a/2aa)', async ({ page }) => {
    await open(page);
    await page.waitForFunction(() =>
      document.getAnimations().every((a) => a.effect?.getTiming().iterations === Infinity || a.playState !== 'running'),
    );
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const blocking = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(blocking.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(' ')) }))).toEqual([]);
  });
});
