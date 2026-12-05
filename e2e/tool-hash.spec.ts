import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { gotoHydrated } from './helpers';

const HELLO_256 = '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824';
const HELLO_1 = 'aaf4c61ddcc5e8a2dabede0f3b482cd9aea9434d';

test.describe('Hash Generator', () => {
  test('shows an empty state and hashes the example', async ({ page }) => {
    const input = page.getByLabel('Text to hash');
    await gotoHydrated(page, '/sha256', input);
    await expect(page.getByRole('button', { name: 'Hash an example' })).toBeVisible();
    await page.getByRole('button', { name: 'Hash an example' }).click();
    await expect(input).toHaveValue('hello');
    await expect(page.getByTestId('digest-SHA-256')).toContainText(HELLO_256);
    await expect(page.getByTestId('digest-SHA-1')).toContainText(HELLO_1);
    await expect(page.getByTestId('hash-status')).toContainText('Computed 4 digests');
  });

  test('live hashing, output formats and clear', async ({ page }) => {
    const input = page.getByLabel('Text to hash');
    await gotoHydrated(page, '/sha256', input);
    await input.fill('hello');
    const row = page.getByTestId('digest-SHA-256');
    await expect(row).toContainText(HELLO_256);
    await page.getByRole('button', { name: 'HEX', exact: true }).click();
    await expect(row).toContainText(HELLO_256.toUpperCase());
    await page.getByRole('button', { name: 'Base64', exact: true }).click();
    await expect(row).toContainText('LPJNul+wow4m6DsqxbninhsWHlwfp0JecwQzYpOLmCQ=');
    await page.getByRole('button', { name: 'Clear', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Hash an example' })).toBeVisible();
  });

  test('compare shows match and mismatch', async ({ page }) => {
    const input = page.getByLabel('Text to hash');
    await gotoHydrated(page, '/sha256', input);
    await input.fill('hello');
    await expect(page.getByTestId('digest-SHA-256')).toContainText(HELLO_256);
    const expected = page.getByLabel('Expected hash');
    await expected.fill(`sha256:${HELLO_256.toUpperCase()}`);
    await expect(page.getByTestId('hash-compare')).toContainText('Match');
    await expected.fill('0'.repeat(64));
    await expect(page.getByTestId('hash-compare')).toContainText('Mismatch');
  });

  test('copy all gives feedback', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const input = page.getByLabel('Text to hash');
    await gotoHydrated(page, '/sha256', input);
    await input.fill('hello');
    await expect(page.getByTestId('digest-SHA-256')).toContainText(HELLO_256);
    await page.getByRole('button', { name: 'Copy all digests' }).click();
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    expect(clip).toContain(`SHA-256: ${HELLO_256}`);
  });

  test('hashes a chosen file', async ({ page }) => {
    const input = page.getByLabel('Text to hash');
    await gotoHydrated(page, '/sha256', input);
    await page.getByRole('button', { name: 'File', exact: true }).click();
    await page.getByLabel('File to hash').setInputFiles({ name: 'hello.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
    await expect(page.getByTestId('digest-SHA-256')).toContainText(HELLO_256);
    await expect(page.getByTestId('hash-status')).toContainText('hello.txt');
  });

  test('has no console errors and no horizontal scroll at 390px', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize({ width: 390, height: 844 });
    const input = page.getByLabel('Text to hash');
    await gotoHydrated(page, '/sha256', input);
    await input.fill('hello');
    await page.getByLabel('Expected hash').fill('0'.repeat(64));
    await page.getByRole('button', { name: 'Base64', exact: true }).click();
    await expect(page.getByTestId('digest-SHA-512')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });

  test('passes axe wcag2a/2aa with results and a comparison', async ({ page }) => {
    const input = page.getByLabel('Text to hash');
    await gotoHydrated(page, '/sha256', input);
    await input.fill('hello');
    await page.getByLabel('Expected hash').fill(HELLO_256);
    await expect(page.getByTestId('hash-compare')).toContainText('Match');
    await page.waitForFunction(() =>
      document.getAnimations().every((a) => a.effect?.getTiming().iterations === Infinity || a.playState !== 'running'),
    );
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const blocking = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(blocking.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  });
});
