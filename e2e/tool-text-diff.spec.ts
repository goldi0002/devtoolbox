import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { gotoHydrated } from './helpers';

const original = (page: import('@playwright/test').Page) => page.getByLabel('Original (A)');
const modified = (page: import('@playwright/test').Page) => page.getByLabel('Modified (B)');

test.describe('Text Diff tool', () => {
  test('shows an empty state and loads the example in one click', async ({ page }) => {
    await gotoHydrated(page, '/text-diff', original(page));
    await expect(page.getByText('Paste text on both sides to compare.')).toBeVisible();
    await page.getByRole('button', { name: 'Try an example' }).click();
    await expect(original(page)).not.toHaveValue('');
    await expect(page.getByTestId('diff-status')).toContainText('1 change');
    await expect(page.getByTestId('diff-result')).toBeVisible();
  });

  test('counts changes live, supports swap, clear and options', async ({ page }) => {
    await gotoHydrated(page, '/text-diff', original(page));
    await original(page).fill('one\ntwo\nthree\n');
    await modified(page).fill('one\n2\nthree\nfour\n');

    const status = page.getByTestId('diff-status');
    await expect(status).toContainText('2 changes: +2 added, −1 removed');

    await page.getByRole('button', { name: 'Swap original and modified' }).click();
    await expect(original(page)).toHaveValue('one\n2\nthree\nfour\n');
    await expect(status).toContainText('+1 added, −2 removed');

    await page.getByRole('button', { name: 'Clear', exact: true }).click();
    await expect(original(page)).toHaveValue('');
    await expect(page.getByText('Paste text on both sides to compare.')).toBeVisible();

    await original(page).fill('Hello  World');
    await modified(page).fill('hello world');
    await expect(status).toContainText('1 change');
    await page.getByLabel('Ignore case').check();
    await page.getByLabel('Ignore whitespace').check();
    await expect(status).toContainText('No differences found');
  });

  test('switches views and navigates between changes', async ({ page }) => {
    await gotoHydrated(page, '/text-diff', original(page));
    const a = Array.from({ length: 40 }, (_, i) => `line ${i}`).join('\n');
    const b = a.replace('line 3\n', 'line three\n').replace('line 35\n', 'line thirty-five\n');
    await original(page).fill(a);
    await modified(page).fill(b);

    const split = page.getByRole('button', { name: 'Side by side' });
    await split.click();
    await expect(split).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('table')).toContainText('line thirty-five');

    await page.getByRole('button', { name: 'Next change' }).click();
    await expect(page.getByText('1 / 2')).toBeVisible();
    await page.getByRole('button', { name: 'Next change' }).click();
    await expect(page.getByText('2 / 2')).toBeVisible();
    await page.getByRole('button', { name: 'Previous change' }).click();
    await expect(page.getByText('1 / 2')).toBeVisible();
  });

  test('offers the patch with copy, download and the pipe menu', async ({ page }) => {
    await gotoHydrated(page, '/text-diff', original(page));
    await original(page).fill('PORT=3000\nDEBUG=true');
    await modified(page).fill('PORT=8080\nDEBUG=true');
    await expect(page.getByText('Unified diff (patch)')).toBeVisible();
    await expect(page.getByText('@@ -1,2 +1,2 @@')).toBeVisible();
    await expect(page.getByRole('button', { name: /Pipe to/ })).toBeVisible();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Download .patch' }).click(),
    ]);
    expect(download.suggestedFilename()).toBe('changes.patch');
  });

  test('refuses oversized input with a friendly message', async ({ page }) => {
    await gotoHydrated(page, '/text-diff', original(page));
    // Set the value natively: Playwright's fill() is very slow for a 5,000-line textarea.
    await original(page).evaluate((el: HTMLTextAreaElement) => {
      const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
      set.call(el, Array.from({ length: 5001 }, (_, i) => `l${i}`).join('\n'));
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await expect(page.getByRole('alert')).toContainText('up to 5,000 lines');
  });

  test('has no console errors and no horizontal scroll at 390px', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoHydrated(page, '/text-diff', original(page));
    await page.getByRole('button', { name: 'Load example' }).click();
    await page.getByRole('button', { name: 'Side by side' }).click();
    await expect(page.getByTestId('diff-result')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });

  for (const view of ['Unified', 'Side by side']) {
    test(`axe finds no serious violations in the ${view} view`, async ({ page }) => {
      await gotoHydrated(page, '/text-diff', original(page));
      await page.getByRole('button', { name: 'Load example' }).click();
      await page.getByRole('button', { name: view, exact: true }).click();
      await expect(page.getByTestId('diff-result')).toBeVisible();
      await page.waitForFunction(() =>
        document.getAnimations().every((a) => a.effect?.getTiming().iterations === Infinity || a.playState !== 'running'),
      );
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      const blocking = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(blocking.map((v) => ({ id: v.id, targets: v.nodes.slice(0, 3).map((n) => n.target.join(' ')) }))).toEqual([]);
    });
  }
});
