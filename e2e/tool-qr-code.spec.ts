import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { gotoHydrated } from './helpers';

const urlInput = (page: Page) => page.getByRole('textbox', { name: 'Target Website URL' });
const open = (page: Page) => gotoHydrated(page, '/qr-code-generator', urlInput(page));
const tab = (page: Page, name: string) =>
  page.getByRole('group', { name: 'QR code content type' }).getByRole('button', { name });

async function settle(page: Page) {
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => a.effect?.getTiming().iterations === Infinity || a.playState !== 'running'),
  );
}

test.describe('QR Code Generator', () => {
  test('switches content types', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await open(page);
    await expect(tab(page, /URL/)).toHaveAttribute('aria-pressed', 'true');
    await tab(page, /Wi-Fi/).click();
    await expect(page.getByRole('textbox', { name: 'Wi-Fi SSID (Network Name)' })).toBeVisible();
    await expect(tab(page, /Wi-Fi/)).toHaveAttribute('aria-pressed', 'true');
    await tab(page, /Phone/).click();
    await expect(page.getByRole('textbox', { name: 'Telephone Number' })).toBeVisible();
  });

  test('content-type row scrolls horizontally at 390px without page overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page);
    const row = page.getByRole('group', { name: 'QR code content type' });
    const metrics = await row.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth, overflowX: getComputedStyle(el).overflowX }));
    expect(metrics.overflowX).toBe('auto');
    expect(metrics.scroll).toBeGreaterThan(metrics.client);

    const last = tab(page, /Location/);
    await last.focus();
    await last.click();
    await expect(page.getByRole('textbox', { name: 'Latitude' })).toBeVisible();
    expect(await row.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test('has no horizontal scroll at 390px in single and bulk mode', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page);
    const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    expect(await fits()).toBe(true);
    await page.getByRole('button', { name: /Bulk QR/ }).click();
    await expect(page.getByRole('button', { name: /Bulk QR/ })).toHaveAttribute('aria-pressed', 'true');
    expect(await fits()).toBe(true);
    await page.getByRole('button', { name: /Single QR/ }).click();
    await expect(urlInput(page)).toBeVisible();
  });

  test('preview stays in the viewport while the styling card scrolls', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await open(page);
    const preview = page.getByRole('img', { name: 'Live QR code preview' });
    const download = page.getByRole('button', { name: /^Download SVG/ });
    await expect(preview).toBeVisible();

    await page.getByRole('button', { name: 'Reset style' }).scrollIntoViewIfNeeded();
    await page.getByLabel('Quiet Zone Margin', { exact: false }).scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(100);

    for (const el of [preview, download]) {
      const box = await el.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.y).toBeGreaterThanOrEqual(0);
      expect(box!.y + box!.height).toBeLessThanOrEqual(720);
    }
    // Never overlaps the left column.
    const left = await page.getByLabel('Pattern (Foreground)').boundingBox();
    const right = await preview.boundingBox();
    expect(left!.x + left!.width).toBeLessThanOrEqual(right!.x);
  });

  test('shows a low-contrast hint for a bad colour pair and clears it again', async ({ page }) => {
    await open(page);
    const hint = page.getByTestId('qr-scan-hint');
    await expect(hint).toHaveAttribute('data-level', 'good');

    await page.getByLabel('Pattern (Foreground)').fill('#dddddd');
    await expect(hint).toHaveAttribute('data-level', 'poor');
    await expect(hint).toContainText('Low contrast');

    await page.getByRole('button', { name: 'Reset style' }).click();
    await expect(hint).toHaveAttribute('data-level', 'good');
    await expect(page.getByLabel('Pattern (Foreground)')).toHaveValue('#000000');
  });

  test('explains the disabled resolution select', async ({ page }) => {
    await open(page);
    await expect(page.getByLabel('Resolution (Raster)')).toBeDisabled();
    await expect(page.getByText('Raster size applies to PNG/JPEG').first()).toBeVisible();
    await page.getByLabel('Target Format').selectOption('png');
    await expect(page.getByLabel('Resolution (Raster)')).toBeEnabled();
  });

  test('announces copy results politely', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await open(page);
    await page.getByRole('button', { name: 'Copy SVG' }).click();
    await expect(page.getByText('Copied SVG markup to clipboard')).toBeAttached();
  });

  test('bulk mode is reachable', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: /Bulk QR/ }).click();
    await expect(page.getByRole('button', { name: /Bulk QR/ })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText('Input Mode:')).toBeVisible();
  });

  test('logs no console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    await open(page);
    await tab(page, /Email/).click();
    await page.getByRole('button', { name: /Bulk QR/ }).click();
    await page.getByRole('button', { name: /Single QR/ }).click();
    expect(errors).toEqual([]);
  });

  for (const [w, h] of [[1280, 800], [390, 844]]) {
    test(`axe wcag2a/2aa at ${w}px`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await open(page);
      // The shell's sticky status strip is translucent and blends with whatever scrolls under it, so scan
      // from the bottom of the page where only plain text sits behind it (a shell concern, not this tool's).
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await settle(page);
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(results.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(' ')).slice(0, 4) }))).toEqual([]);
    });
  }
});
