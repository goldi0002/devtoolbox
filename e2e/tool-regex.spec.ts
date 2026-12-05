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
    await expect(page.getByRole('table')).toContainText('support@dev.io');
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
