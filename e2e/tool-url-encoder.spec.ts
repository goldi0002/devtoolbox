import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { gotoHydrated } from './helpers';

const ENCODE_PLACEHOLDER = /Type or paste text to encode/;
const DECODE_PLACEHOLDER = /Paste an encoded string/;

test.describe('URL Encoder / Decoder', () => {
  test('encodes live and shows stats', async ({ page }) => {
    const input = page.getByPlaceholder(ENCODE_PLACEHOLDER);
    await gotoHydrated(page, '/url-encoder', input);
    await input.fill('a b&c=d/é');
    await expect(page.getByText('a%20b%26c%3Dd%2F%C3%A9', { exact: true })).toBeVisible();
    await expect(page.getByText(/Encoded 9 characters into 22/)).toBeVisible();
    await expect(page.getByText('Characters escaped', { exact: true })).toBeVisible();
  });

  test('keeps the Pipe to menu on the output', async ({ page }) => {
    const input = page.getByPlaceholder(ENCODE_PLACEHOLDER);
    await gotoHydrated(page, '/url-encoder', input);
    await input.fill('hello world');
    await page.getByRole('button', { name: /Pipe to/ }).click();
    await expect(page.getByRole('button', { name: 'Pipeline Studio' })).toBeVisible();
  });

  test('scope switch changes how URL structure characters are treated', async ({ page }) => {
    const input = page.getByPlaceholder(ENCODE_PLACEHOLDER);
    await gotoHydrated(page, '/url-encoder', input);
    await input.fill('https://x.io/a b?q=1');
    await expect(page.getByText('https%3A%2F%2Fx.io%2Fa%20b%3Fq%3D1', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Full URL', exact: true }).click();
    await expect(page.getByText('https://x.io/a%20b?q=1', { exact: true })).toBeVisible();
  });

  test('form encoding uses + for spaces in both directions', async ({ page }) => {
    const input = page.getByPlaceholder(ENCODE_PLACEHOLDER);
    await gotoHydrated(page, '/url-encoder', input);
    await page.getByRole('checkbox', { name: /Form encoding/ }).check();
    await input.fill('a b+c');
    await expect(page.getByText('a+b%2Bc', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Swap', exact: true }).click();
    await expect(page.getByPlaceholder(DECODE_PLACEHOLDER)).toHaveValue('a+b%2Bc');
    await expect(page.getByText('a b+c', { exact: true })).toBeVisible();
  });

  test('swap round-trips unicode', async ({ page }) => {
    const input = page.getByPlaceholder(ENCODE_PLACEHOLDER);
    await gotoHydrated(page, '/url-encoder', input);
    await input.fill('Héllo 🚀');
    await page.getByRole('button', { name: 'Swap', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Decode', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByPlaceholder(DECODE_PLACEHOLDER)).toHaveValue('H%C3%A9llo%20%F0%9F%9A%80');
    await expect(page.getByText('Héllo 🚀', { exact: true })).toBeVisible();
  });

  test('explains a malformed percent sequence with its offset', async ({ page }) => {
    const input = page.getByPlaceholder(ENCODE_PLACEHOLDER);
    await gotoHydrated(page, '/url-encoder', input);
    await page.getByRole('button', { name: 'Decode', exact: true }).click();
    await page.getByPlaceholder(DECODE_PLACEHOLDER).fill('%E0%A4%A');
    await expect(page.getByText('Malformed percent sequence', { exact: true })).toBeVisible();
    await expect(page.getByText(/"%A" at offset 6/)).toBeVisible();
    await expect(page.locator('[aria-live="polite"]').filter({ hasText: 'offset 6' })).toBeVisible();
  });

  test('suggests decoding already-encoded input', async ({ page }) => {
    const input = page.getByPlaceholder(ENCODE_PLACEHOLDER);
    await gotoHydrated(page, '/url-encoder', input);
    await input.fill('a%20b');
    await expect(page.getByText(/looks percent-encoded/)).toBeVisible();
    await page.getByRole('button', { name: 'Switch to Decode' }).click();
    await expect(page.getByText('a b', { exact: true })).toBeVisible();
  });

  test('highlight toggle marks the escaped characters', async ({ page }) => {
    const input = page.getByPlaceholder(ENCODE_PLACEHOLDER);
    await gotoHydrated(page, '/url-encoder', input);
    await input.fill('a b');
    await expect(page.getByTestId('url-highlight')).toHaveCount(0);
    await page.getByRole('checkbox', { name: 'Highlight changes' }).check();
    await expect(page.getByTestId('url-highlight').locator('mark')).toHaveText('%20');
  });

  test('examples fill the input and clear empties it', async ({ page }) => {
    const input = page.getByPlaceholder(ENCODE_PLACEHOLDER);
    await gotoHydrated(page, '/url-encoder', input);
    await page.getByRole('button', { name: 'Web address', exact: true }).click();
    await expect(input).toHaveValue(/https:\/\/example\.com\/search/);
    await page.getByRole('button', { name: 'Clear', exact: true }).first().click();
    await expect(input).toHaveValue('');
  });

  test('has no console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('pageerror', (e) => errors.push(String(e)));
    const input = page.getByPlaceholder(ENCODE_PLACEHOLDER);
    await gotoHydrated(page, '/url-encoder', input);
    await input.fill('a b');
    await page.getByRole('button', { name: 'Decode', exact: true }).click();
    expect(errors).toEqual([]);
  });

  test('does not scroll horizontally at 390px', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const input = page.getByPlaceholder(ENCODE_PLACEHOLDER);
    await gotoHydrated(page, '/url-encoder', input);
    await input.fill('https://example.com/search?q=hello world&lang=en&tag=c# developer'.repeat(3));
    await page.getByRole('checkbox', { name: 'Highlight changes' }).check();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('has no serious WCAG 2 A/AA violations', async ({ page }) => {
    const input = page.getByPlaceholder(ENCODE_PLACEHOLDER);
    await gotoHydrated(page, '/url-encoder', input);
    await input.fill('name=John Doe&city=São Paulo');
    await page.getByRole('checkbox', { name: 'Highlight changes' }).check();
    await page.waitForFunction(() =>
      document.getAnimations().every((a) => a.effect?.getTiming().iterations === Infinity || a.playState !== 'running'),
    );
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const blocking = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(blocking.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(' ')) }))).toEqual([]);
  });
});
