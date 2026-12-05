import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { gotoHydrated } from './helpers';

const H256 = '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824';
const H256_B64 = 'LPJNul+wow4m6DsqxbninhsWHlwfp0JecwQzYpOLmCQ=';

test.describe('Hash Comparator', () => {
  test('shows an empty state, then matches and mismatches', async ({ page }) => {
    const a = page.getByLabel('Hash A', { exact: true });
    const b = page.getByLabel('Hash B', { exact: true });
    await gotoHydrated(page, '/hash-comparator', a);
    await expect(page.getByTestId('hash-headline')).toHaveText('Waiting for input');
    await page.getByRole('button', { name: 'Load matching example' }).click();
    await expect(page.getByTestId('hash-headline')).toHaveText('Match');
    await expect(page.getByTestId('normalized-A')).toHaveText(H256);
    await expect(page.getByText('Looks like SHA-256 (hex)').first()).toBeVisible();

    await b.fill(H256.slice(0, 63) + '5');
    await a.fill(H256);
    await expect(page.getByTestId('hash-headline')).toHaveText('No match');
    await expect(page.getByTestId('hash-diff-summary')).toContainText('1 differing character; first at position 64');
    await expect(page.getByTestId('diff-A').locator('mark')).toHaveText('4');
  });

  test('hints when lengths differ', async ({ page }) => {
    const a = page.getByLabel('Hash A', { exact: true });
    await gotoHydrated(page, '/hash-comparator', a);
    await a.fill('a'.repeat(32));
    await page.getByLabel('Hash B', { exact: true }).fill('a'.repeat(40));
    await expect(page.getByTestId('hash-hint')).toContainText('MD5 against SHA-1');
  });

  test('toggles change the outcome', async ({ page }) => {
    const a = page.getByLabel('Hash A', { exact: true });
    await gotoHydrated(page, '/hash-comparator', a);
    await a.fill('ABCD1234');
    await page.getByLabel('Hash B', { exact: true }).fill('abcd1234');
    await expect(page.getByTestId('hash-headline')).toHaveText('Match');
    await page.getByLabel('Ignore case').uncheck();
    await expect(page.getByTestId('hash-headline')).toHaveText('No match');
    await page.getByLabel('Ignore case').check();
    await expect(page.getByTestId('hash-headline')).toHaveText('Match');
  });

  test('treats hex and Base64 of the same digest as equal', async ({ page }) => {
    const a = page.getByLabel('Hash A', { exact: true });
    await gotoHydrated(page, '/hash-comparator', a);
    await a.fill(H256);
    await page.getByLabel('Hash B', { exact: true }).fill(H256_B64);
    await expect(page.getByTestId('hash-headline')).toHaveText('Match');
    await expect(page.getByTestId('hash-comparison')).toContainText('hex and in Base64');
  });

  test('swap and clear work', async ({ page }) => {
    const a = page.getByLabel('Hash A', { exact: true });
    const b = page.getByLabel('Hash B', { exact: true });
    await gotoHydrated(page, '/hash-comparator', a);
    await a.fill('aaaa');
    await b.fill('bbbb');
    await page.getByRole('button', { name: 'Swap Hash A and Hash B (from Hash A)' }).click();
    await expect(a).toHaveValue('bbbb');
    await expect(b).toHaveValue('aaaa');
    await page.getByRole('button', { name: 'Clear Hash A' }).click();
    await expect(a).toHaveValue('');
    await expect(page.getByTestId('hash-headline')).toHaveText('Waiting for input');
  });

  test('copy normalised value', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const a = page.getByLabel('Hash A', { exact: true });
    await gotoHydrated(page, '/hash-comparator', a);
    await a.fill(`SHA256:${H256.toUpperCase()}  f.iso`);
    await page.getByRole('button', { name: 'Copy normalised A' }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(H256);
  });

  test('has no console errors and no horizontal scroll at 390px', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize({ width: 390, height: 844 });
    const a = page.getByLabel('Hash A', { exact: true });
    await gotoHydrated(page, '/hash-comparator', a);
    await a.fill(H256 + H256);
    await page.getByLabel('Hash B', { exact: true }).fill(H256);
    await expect(page.getByTestId('hash-headline')).toHaveText('No match');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });

  for (const state of ['empty', 'match', 'mismatch'] as const) {
    test(`passes axe wcag2a/2aa (${state})`, async ({ page }) => {
      const a = page.getByLabel('Hash A', { exact: true });
      await gotoHydrated(page, '/hash-comparator', a);
      if (state !== 'empty') {
        await page.getByLabel('Hash A', { exact: true }).fill(H256);
        await page.getByLabel('Hash B', { exact: true }).fill(state === 'match' ? H256.toUpperCase() : H256.slice(0, 60) + 'ffff');
        await expect(page.getByTestId('hash-comparison')).toHaveAttribute('data-status', state);
      }
      await page.waitForFunction(() =>
        document.getAnimations().every((x) => x.effect?.getTiming().iterations === Infinity || x.playState !== 'running'),
      );
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      const blocking = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(blocking.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    });
  }
});
