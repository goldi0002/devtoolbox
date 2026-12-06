import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { gotoHydrated } from './helpers';

const PNG_B64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
const picker = (page: Page) => page.getByLabel('File to encode', { exact: true });
const output = (page: Page) => page.getByTestId('image-base64-output');

async function open(page: Page) {
  await gotoHydrated(page, '/image-to-base64', picker(page));
}

test.describe('Image to Base64', () => {
  test('previews an image with details, overhead and every output format', async ({ page }) => {
    await open(page);
    await expect(page.getByText(/output appears here/)).toBeVisible();
    await picker(page).setInputFiles({ name: 'dot.png', mimeType: 'image/png', buffer: Buffer.from(PNG_B64, 'base64') });

    await expect(page.getByTestId('encode-preview')).toBeVisible();
    const details = page.getByRole('group', { name: 'File details' });
    await expect(details).toContainText('image/png');
    await expect(details).toContainText('1 × 1 px');
    await expect(page.getByText('Overhead', { exact: true })).toBeVisible();

    const formats = page.getByRole('group', { name: 'Output format' });
    await expect(output(page)).toHaveValue(`data:image/png;base64,${PNG_B64}`);
    await formats.getByRole('button', { name: 'Markdown', exact: true }).click();
    await expect(output(page)).toHaveValue(`![dot.png](data:image/png;base64,${PNG_B64})`);
    await expect(formats.getByRole('button', { name: 'Markdown', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await formats.getByRole('button', { name: 'Raw Base64', exact: true }).click();
    await expect(output(page)).toHaveValue(PNG_B64);
    await expect(page.getByRole('button', { name: 'Copy to clipboard' }).first()).toBeVisible();
  });

  test('accepts a pasted image', async ({ page }) => {
    await open(page);
    await page.evaluate((b64) => {
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const dt = new DataTransfer();
      dt.items.add(new File([bytes], 'clip.png', { type: 'image/png' }));
      document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    }, PNG_B64);
    await expect(output(page)).toHaveValue(`data:image/png;base64,${PNG_B64}`);
  });

  test('explains files over the size limit and non-image files', async ({ page }) => {
    await open(page);
    await picker(page).setInputFiles({ name: 'big.bin', mimeType: 'application/octet-stream', buffer: Buffer.alloc(11 * 1024 * 1024) });
    await expect(page.getByText(/big\.bin is larger than/)).toBeVisible();
    await expect(output(page)).toHaveCount(0);

    await picker(page).setInputFiles({ name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('Hi') });
    await expect(page.getByText(/No preview: text\/plain is not an image/)).toBeVisible();
    await expect(output(page)).toHaveValue('data:text/plain;base64,SGk=');
  });

  test('decodes bare Base64 and a Data URI', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: 'Decode Data URI', exact: true }).click();
    const uri = page.getByLabel('Data URI', { exact: true });
    await uri.fill(PNG_B64);
    await expect(page.getByTestId('data-uri-preview')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Download decoded.png', exact: true })).toBeVisible();
    await uri.fill('hello world');
    await expect(page.getByText(/^⚠ Data URI:/)).toBeVisible();
  });

  test('has no console errors and passes axe (desktop and mobile)', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(size);
      await open(page);
      const empty = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(empty.violations).toEqual([]);
      await picker(page).setInputFiles({ name: 'dot.png', mimeType: 'image/png', buffer: Buffer.from(PNG_B64, 'base64') });
      await expect(page.getByTestId('encode-preview')).toBeVisible();
      const filled = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(filled.violations).toEqual([]);
      await page.getByRole('button', { name: 'Decode Data URI', exact: true }).click();
      await page.getByLabel('Data URI', { exact: true }).fill(PNG_B64);
      await expect(page.getByTestId('data-uri-preview')).toBeVisible();
      const decoded = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(decoded.violations).toEqual([]);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    }
    expect(errors).toEqual([]);
  });
});
