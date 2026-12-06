import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { gotoHydrated } from './helpers';

const PATH = '/svg-optimizer';
const input = (page: Page) => page.getByLabel('Original SVG', { exact: true });

const EVIL =
  '<svg xmlns="http://www.w3.org/2000/svg" onload="window.__pwned=1"><script>window.__pwned=2</script><a href="javascript:window.__pwned=3"><rect width="5" height="5" fill="red" onclick="window.__pwned=4"/></a></svg>';

test.describe('SVG Optimizer', () => {
  test('sample shows stats, sample/clear buttons work and invalid input errors', async ({ page }) => {
    await gotoHydrated(page, PATH, input(page));
    const stats = page.getByTestId('svg-stats');
    await expect(stats).toContainText('Saved');
    await expect(page.getByTestId('svg-output')).not.toContainText('<!--');

    await page.getByRole('button', { name: 'Clear input', exact: true }).click();
    await expect(input(page)).toHaveValue('');
    await expect(page.getByText(/Paste an SVG, upload/)).toBeVisible();

    await input(page).fill('<html></html>');
    await expect(page.getByText(/does not look like an SVG/)).toBeVisible();

    await page.getByRole('button', { name: 'Load sample', exact: true }).click();
    await expect(page.getByTestId('svg-output')).toContainText('<path');
  });

  test('upload names the download after the file', async ({ page }) => {
    await gotoHydrated(page, PATH, input(page));
    await page.getByLabel('Upload an SVG file', { exact: true }).setInputFiles({
      name: 'logo.svg',
      mimeType: 'image/svg+xml',
      buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0h5v5z" fill="red"/></svg>'),
    });
    const button = page.getByRole('button', { name: 'Download logo.min.svg', exact: true });
    await expect(button).toBeVisible();
    const [download] = await Promise.all([page.waitForEvent('download'), button.click()]);
    expect(download.suggestedFilename()).toBe('logo.min.svg');
  });

  test('hostile SVG never runs scripts or enters the DOM, and Remove scripts cleans the output', async ({ page }) => {
    const dialogs: string[] = [];
    page.on('dialog', d => {
      dialogs.push(d.message());
      void d.dismiss();
    });
    await gotoHydrated(page, PATH, input(page));
    await input(page).fill(EVIL);

    const output = page.getByTestId('svg-output');
    await expect(output).toContainText('<script');
    await expect(page.getByRole('img', { name: 'Optimized SVG preview', exact: true })).toHaveAttribute('src', /^blob:/);
    await page.getByRole('img', { name: 'Original SVG preview', exact: true }).click();
    await page.waitForTimeout(300);

    expect(await page.evaluate(() => (window as unknown as { __pwned?: number }).__pwned)).toBeUndefined();
    expect(await page.evaluate(() => document.querySelectorAll('main script, main svg[onload], main a[href^="javascript"]').length)).toBe(0);
    expect(dialogs).toEqual([]);

    await page.getByRole('checkbox', { name: /^Remove scripts/ }).check();
    await expect(output).not.toContainText('<script');
    await expect(output).not.toContainText('onload');
    await expect(output).not.toContainText('javascript:');
    await expect(output).toContainText('fill="red"');
  });

  for (const width of [1440, 390]) {
    test(`axe is clean and no console errors at ${width}px`, async ({ page }) => {
      const errors: string[] = [];
      page.on('console', m => {
        if (m.type() === 'error') errors.push(m.text());
      });
      page.on('pageerror', e => errors.push(e.message));
      await page.setViewportSize({ width, height: 900 });
      await gotoHydrated(page, PATH, input(page));
      await expect(page.getByTestId('svg-output')).toContainText('<path');
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(results.violations).toEqual([]);
      expect(errors).toEqual([]);
    });
  }
});
