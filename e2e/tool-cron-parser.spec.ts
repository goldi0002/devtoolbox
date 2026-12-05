import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { gotoHydrated } from './helpers';

// Thu 2026-01-01 00:00:00 UTC
const FIXED_NOW = new Date('2026-01-01T00:00:00Z');

async function open(page: Page) {
  await page.clock.install({ time: FIXED_NOW });
  await gotoHydrated(page, '/cron-parser', page.getByLabel(/^Cron expression \(/));
}

const input = (page: Page) => page.getByLabel(/^Cron expression \(/);

test.describe('Cron Parser', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page);
  });

  test('shows the default expression with fields, description and 10 runs', async ({ page }) => {
    await expect(input(page)).toHaveValue('*/15 * * * *');
    await expect(page.getByTestId('cron-description')).toContainText('Runs every 15 minutes');
    await expect(page.getByTestId('cron-status')).toContainText('Valid expression');
    await expect(page.getByTestId('cron-run')).toHaveCount(10);
    await expect(page.getByTestId('cron-run').first()).toContainText('2026-01-01');
    await expect(page.getByTestId('cron-run').first()).toContainText('00:15');
    await expect(page.getByTestId('cron-run').first()).toContainText('in 15 min');
  });

  test('presets fill the expression and update the runs', async ({ page }) => {
    await page.getByRole('button', { name: 'Weekdays at 9:00: 0 9 * * 1-5' }).click();
    await expect(input(page)).toHaveValue('0 9 * * 1-5');
    const runs = page.getByTestId('cron-run');
    await expect(runs.first()).toContainText('Thu');
    await expect(runs.first()).toContainText('2026-01-01');
    await expect(runs.first()).toContainText('09:00');
    await expect(runs.nth(2)).toContainText('Mon');
    await expect(runs.nth(2)).toContainText('2026-01-05');

    await page.getByRole('button', { name: '@daily: @daily' }).click();
    await expect(page.getByTestId('cron-status')).toContainText('@daily = 0 0 * * *');
  });

  test('highlights the invalid field and announces the error', async ({ page }) => {
    await input(page).fill('61 9 * * *');
    const status = page.getByTestId('cron-status');
    await expect(status).toHaveAttribute('aria-live', 'polite');
    await expect(status).toContainText('Invalid minute value "61": must be between 0 and 59.');
    await expect(page.getByTestId('cron-field-0')).toHaveAttribute('data-invalid', 'true');
    await expect(page.getByTestId('cron-field-1')).not.toHaveAttribute('data-invalid', 'true');
    await expect(page.getByTestId('cron-run')).toHaveCount(0);

    await input(page).fill('0 0 L * *');
    await expect(page.getByTestId('cron-field-2')).toHaveAttribute('data-invalid', 'true');
    await expect(status).toContainText('not supported');

    await input(page).fill('* * *');
    await expect(status).toContainText('found 3');
  });

  test('applies the either-or rule when both day fields are set', async ({ page }) => {
    await input(page).fill('0 0 13 * 5');
    await expect(page.getByText('runs the job when either one matches')).toBeVisible();
    const runs = page.getByTestId('cron-run');
    await expect(runs.nth(0)).toContainText('2026-01-02');
    await expect(runs.nth(2)).toContainText('2026-01-13');
    await input(page).fill('0 0 13 * *');
    await expect(page.getByText('runs the job when either one matches')).toHaveCount(0);
    await expect(runs.nth(0)).toContainText('2026-01-13');
  });

  test('time zone toggle switches between UTC and local labels', async ({ page }) => {
    await expect(page.getByText('Times shown in UTC')).toBeVisible();
    const local = page.getByRole('button', { name: 'Local', exact: true });
    await local.click();
    await expect(local).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText(/Times shown in/)).toBeVisible();
    await expect(page.getByTestId('cron-run')).toHaveCount(10);
  });

  test('clear shows an empty state and the example button recovers', async ({ page }) => {
    await page.getByRole('button', { name: 'Clear' }).click();
    await expect(input(page)).toHaveValue('');
    await expect(page.getByTestId('cron-empty')).toBeVisible();
    await page.getByTestId('cron-empty').getByRole('button').click();
    await expect(input(page)).toHaveValue('*/15 * * * *');
  });

  test('cheat sheet opens', async ({ page }) => {
    await page.getByText('Syntax cheat sheet').click();
    await expect(page.getByText('A step (every n-th value)')).toBeVisible();
  });

  test('has no console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    await page.reload({ waitUntil: 'networkidle' });
    await input(page).fill('0 9 * * 1-5');
    await expect(page.getByTestId('cron-run')).toHaveCount(10);
    expect(errors).toEqual([]);
  });

  test('has no axe wcag2a/2aa violations (valid and invalid state)', async ({ page }) => {
    const scan = async () => {
      await page.waitForFunction(() =>
        document.getAnimations().every((a) => a.effect?.getTiming().iterations === Infinity || a.playState !== 'running'),
      );
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      return r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id + ' ' + v.nodes.map((n) => n.target.join(' ')).join(' | '));
    };
    expect(await scan()).toEqual([]);
    await input(page).fill('61 9 15 * 1');
    expect(await scan()).toEqual([]);
  });
});

test('fits a 390px viewport without horizontal scroll', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  for (const expr of ['*/15 * * * *', '0,15,30,45 9-17 1,15 jan,mar,jun mon-fri', '61 9 15 * 1']) {
    await input(page).fill(expr);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  }
});
