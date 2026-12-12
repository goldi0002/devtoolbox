import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { gotoHydrated } from './helpers';

test.describe('Regex Tester', () => {
  test('empty state offers an example that fills in pattern and results', async ({ page }) => {
    const cta = page.getByRole('button', { name: 'Try the email example' });
    await gotoHydrated(page, '/regex', cta);
    await cta.click();
    await expect(page.getByLabel('Pattern', { exact: true })).not.toHaveValue('');
    await expect(page.getByRole('status')).toContainText('2 matches');
    // Scope to the tool: the guide below it has a reference table of its own.
    await expect(page.locator('[data-tool-tag]').getByRole('table')).toContainText('support@dev.io');
  });

  test('typing a pattern updates the summary, flags change results, errors are friendly', async ({ page }) => {
    const pattern = page.getByLabel('Pattern', { exact: true });
    await gotoHydrated(page, '/regex', pattern);
    const status = page.getByRole('status');

    await pattern.fill('o');
    await expect(status).toContainText('matches');
    await page.getByRole('button', { name: /global/ }).click();
    await expect(status).toContainText('1 match');

    await pattern.fill('(');
    await expect(status).toContainText('Error:');
    await expect(status).not.toContainText('Invalid regular expression:');
    await expect(pattern).toHaveAttribute('aria-invalid', 'true');
  });

  test('capture groups appear as table columns and replace preview works', async ({ page }) => {
    const pattern = page.getByLabel('Pattern', { exact: true });
    await gotoHydrated(page, '/regex', pattern);
    await pattern.fill('(\\w+)@(\\w+)');
    await expect(page.getByRole('columnheader', { name: '$2' })).toBeVisible();

    await page.getByRole('button', { name: /replace preview/ }).click();
    await page.getByLabel(/Replacement/).fill('$2 at $1');
    await expect(page.getByText('example at hello', { exact: false }).first()).toBeVisible();
  });

  test('clear buttons reset the pattern and test string', async ({ page }) => {
    const pattern = page.getByLabel('Pattern', { exact: true });
    await gotoHydrated(page, '/regex', pattern);
    await pattern.fill('a');
    await page.getByRole('button', { name: 'Clear pattern' }).click();
    await expect(pattern).toHaveValue('');
    await page.getByRole('button', { name: 'Clear test string' }).click();
    await expect(page.getByRole('textbox', { name: 'Test string' })).toHaveValue('');
  });

  test('has no console errors and no axe violations', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    const pattern = page.getByLabel('Pattern', { exact: true });
    await gotoHydrated(page, '/regex', pattern);
    await pattern.fill('(?<user>\\w+)@(\\w+)');
    await page.getByText('Regex cheat sheet').click();
    await page.waitForFunction(() =>
      document.getAnimations().every((a) => a.effect?.getTiming().iterations === Infinity || a.playState !== 'running'),
    );
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(bad.map((v) => v.id)).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('does not scroll horizontally at 390px', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const pattern = page.getByLabel('Pattern', { exact: true });
    await gotoHydrated(page, '/regex', pattern);
    await pattern.fill('(?<user>[a-zA-Z0-9._%+-]+)@([a-zA-Z0-9.-]+)\\.[a-z]{2,}');
    await expect(page.getByRole('status')).toContainText('match');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test.describe('Regex Tester catastrophic backtracking guard', () => {
  test('stays responsive and reports a timeout for (a+)+$ on a long non-matching input', async ({ page }) => {
    const pattern = page.getByLabel('Pattern', { exact: true });
    await gotoHydrated(page, '/regex', pattern);
    await page.getByRole('textbox', { name: 'Test string' }).fill('a'.repeat(40) + '!');
    await pattern.fill('(a+)+$');

    await expect(page.getByTestId('regex-nested-warning')).toBeVisible();

    // The main thread is not blocked while matching runs.
    const pong = await page.evaluate(() => new Promise<string>(r => setTimeout(() => r('ok'), 50)));
    expect(pong).toBe('ok');

    const status = page.getByRole('status');
    await expect(status).toContainText('possible catastrophic backtracking', { timeout: 8000 });
    await expect(status).toHaveAttribute('aria-live', 'polite');

    // The tool recovers once the pattern is fixed.
    await pattern.fill('a+');
    await expect(status).toContainText('match');
    await expect(page.getByTestId('regex-nested-warning')).toHaveCount(0);
  });

  test('timeout and warning states have no console errors or axe violations at 1440 and 390', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    const pattern = page.getByLabel('Pattern', { exact: true });
    await gotoHydrated(page, '/regex', pattern);
    await page.getByRole('textbox', { name: 'Test string' }).fill('a'.repeat(40) + '!');
    await pattern.fill('(a+)+$');
    await expect(page.getByRole('status')).toContainText('possible catastrophic backtracking', { timeout: 8000 });
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(results.violations, `axe at ${width}px`).toEqual([]);
    }
    expect(errors).toEqual([]);
  });
});
