import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { gotoHydrated } from './helpers';

const ENCODE_PLACEHOLDER = 'Type or paste text to encode...';

test.describe('Base64 tool', () => {
  test('encodes text live and shows size stats', async ({ page }) => {
    const input = page.getByPlaceholder(ENCODE_PLACEHOLDER);
    await gotoHydrated(page, '/base64', input);
    await input.fill('Hello, World!');
    const output = page.getByTestId('base64-output');
    await expect(output).toContainText('SGVsbG8sIFdvcmxkIQ==');
    await expect(page.getByText('+54%', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Download', exact: true })).toBeVisible();
  });

  test('decodes Base64 and round-trips UTF-8 (emoji and accents)', async ({ page }) => {
    const input = page.getByPlaceholder(ENCODE_PLACEHOLDER);
    await gotoHydrated(page, '/base64', input);
    await input.fill('Héllo 🚀 café');
    await page.getByRole('button', { name: 'Swap', exact: true }).click();
    const decodeInput = page.getByPlaceholder(/Paste Base64 payload/);
    await expect(decodeInput).toHaveValue('SMOpbGxvIPCfmoAgY2Fmw6k=');
    await expect(page.getByTestId('base64-output')).toContainText('Héllo 🚀 café');
    await expect(page.getByRole('button', { name: 'Decode', exact: true })).toHaveAttribute('aria-pressed', 'true');

    await page.getByRole('button', { name: 'Swap', exact: true }).click();
    await expect(page.getByPlaceholder(ENCODE_PLACEHOLDER)).toHaveValue('Héllo 🚀 café');
  });

  test('URL-safe mode swaps the alphabet and drops padding', async ({ page }) => {
    const input = page.getByPlaceholder(ENCODE_PLACEHOLDER);
    await gotoHydrated(page, '/base64', input);
    await input.fill('>>>???');
    await expect(page.getByTestId('base64-output')).toContainText('Pj4+Pz8/');
    await page.getByRole('checkbox', { name: 'URL-Safe Base64' }).check();
    await expect(page.getByTestId('base64-output')).toContainText('Pj4-Pz8_');
    await input.fill('a');
    await expect(page.getByTestId('base64-output')).toHaveText(/^YQ$/);
    await page.getByRole('checkbox', { name: 'Include padding (=)' }).check();
    await expect(page.getByTestId('base64-output')).toHaveText(/^YQ==$/);
  });

  test('explains invalid Base64 input', async ({ page }) => {
    const input = page.getByPlaceholder(ENCODE_PLACEHOLDER);
    await gotoHydrated(page, '/base64', input);
    await page.getByRole('button', { name: 'Decode', exact: true }).click();
    const decodeInput = page.getByPlaceholder(/Paste Base64 payload/);
    await decodeInput.fill('SGVs%G8=');
    await expect(page.getByText('Invalid Base64 payload', { exact: true })).toBeVisible();
    await expect(page.getByText(/Illegal character "%" at position 5/)).toBeVisible();
    await decodeInput.fill('SGVsb');
    await expect(page.getByText(/Invalid length/)).toBeVisible();
  });

  test('suggests decoding when the input looks like Base64', async ({ page }) => {
    const input = page.getByPlaceholder(ENCODE_PLACEHOLDER);
    await gotoHydrated(page, '/base64', input);
    await input.fill('SGVsbG8sIFdvcmxkIQ==');
    await page.getByRole('button', { name: 'Switch to Decode' }).click();
    await expect(page.getByTestId('base64-output')).toContainText('Hello, World!');
  });

  test('encodes a file and decodes a binary payload to a file', async ({ page }) => {
    const input = page.getByPlaceholder(ENCODE_PLACEHOLDER);
    await gotoHydrated(page, '/base64', input);
    await page.getByLabel('Upload File', { exact: true }).setInputFiles({
      name: 'hi.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Hi'),
    });
    await expect(page.getByText('hi.txt', { exact: true })).toBeVisible();
    await expect(page.getByTestId('base64-output')).toContainText('SGk=');

    await page.getByRole('button', { name: 'Decode', exact: true }).click();
    await page.getByPlaceholder(/Paste Base64 payload/).fill('iVBORw0KGgo=');
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Download file' }).click(),
    ]);
    expect(download.suggestedFilename()).toBe('decoded.png');
  });

  test('word wrap toggle controls how long output wraps', async ({ page }) => {
    const input = page.getByPlaceholder(ENCODE_PLACEHOLDER);
    await gotoHydrated(page, '/base64', input);
    await input.fill('a long line of text to encode '.repeat(20));
    const output = page.getByTestId('base64-output').locator('pre');
    const toggle = page.getByRole('button', { name: 'Word wrap' });
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(output).toHaveCSS('white-space', 'pre-wrap');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(output).toHaveCSS('white-space', 'pre');
    await toggle.click();
    await expect(output).toHaveCSS('white-space', 'pre-wrap');
  });

  test('Pipe to menu sends the output to another tool and is hidden for binary output', async ({ page }) => {
    const input = page.getByPlaceholder(ENCODE_PLACEHOLDER);
    await gotoHydrated(page, '/base64', input);
    await expect(page.getByRole('button', { name: /Pipe to/ })).toHaveCount(0);
    await input.fill('Hello, World!');
    const pipe = page.getByRole('button', { name: /Pipe to/ });
    await expect(pipe).toHaveAttribute('aria-expanded', 'false');
    await pipe.click();
    await expect(pipe).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('button', { name: 'Pipeline Studio' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Base64 Encoder' })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Pipeline Studio' })).toHaveCount(0);
    await pipe.click();
    await page.getByRole('button', { name: 'Text Diff' }).click();
    await expect(page).toHaveURL(/\/text-diff#.+/);

    await gotoHydrated(page, '/base64', page.getByPlaceholder(ENCODE_PLACEHOLDER));
    await page.getByRole('button', { name: 'Decode', exact: true }).click();
    await page.getByPlaceholder(/Paste Base64 payload/).fill('iVBORw0KGgo=');
    await expect(page.getByRole('button', { name: 'Download file' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Pipe to/ })).toHaveCount(0);
  });

  test('rejects oversized files with a friendly message', async ({ page }) => {
    const input = page.getByPlaceholder(ENCODE_PLACEHOLDER);
    await gotoHydrated(page, '/base64', input);
    await page.getByLabel('Upload File', { exact: true }).setInputFiles({
      name: 'big.bin',
      mimeType: 'application/octet-stream',
      buffer: Buffer.alloc(6 * 1024 * 1024),
    });
    await expect(page.getByRole('alert').filter({ hasText: /larger than 5\.00 MB/ })).toBeVisible();
  });

  test('has no console errors, no horizontal scroll at 390px and no axe violations', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));
    await page.setViewportSize({ width: 390, height: 844 });
    const input = page.getByPlaceholder(ENCODE_PLACEHOLDER);
    await gotoHydrated(page, '/base64', input);
    await input.fill('Hello, World! 🚀');
    await expect(page.getByTestId('base64-output')).toContainText('SGVsbG8s');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);

    await page.waitForFunction(() =>
      document.getAnimations().every((a) => a.effect?.getTiming().iterations === Infinity || a.playState !== 'running'),
    );
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const blocking = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(blocking.map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`)).toEqual([]);
    expect(errors).toEqual([]);
  });
});
