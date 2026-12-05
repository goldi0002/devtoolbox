import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { gotoHydrated } from './helpers';

const PLACEHOLDER = '1710460800 or 2026-03-18T09:30:00Z';

test.describe('Timestamp Converter page', () => {
  test('live clock ticks, detection feedback, offsets, zones and errors work', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));

    const input = page.getByPlaceholder(PLACEHOLDER);
    await gotoHydrated(page, '/timestamp-converter', input);

    // Clock ticks and is not inside a live region.
    const clock = page.getByTestId('live-clock');
    await expect(clock).toContainText(/\d{13}/);
    const first = await clock.innerText();
    await expect.poll(async () => clock.innerText()).not.toBe(first);
    expect(await clock.evaluate((el) => !!el.closest('[aria-live]'))).toBe(false);

    // Detection feedback.
    const status = page.getByTestId('detect-status');
    await input.fill('1710460800');
    await expect(status).toContainText('Unix seconds');
    await input.fill('1710460800000');
    await expect(status).toContainText('Unix milliseconds');
    await input.fill('2024-03-15T12:30:00Z');
    await expect(status).toContainText('ISO 8601 date');
    await expect(status).toContainText('ago');

    // Offsets.
    await input.fill('1710460800');
    await page.getByRole('button', { name: 'Shift by +1h' }).click();
    await expect(input).toHaveValue('1710464400000');
    await expect(page.getByText('2024-03-15T01:00:00.000Z', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Shift by -1d' }).click();
    await expect(page.getByText('2024-03-14T01:00:00.000Z', { exact: true })).toBeVisible();

    // Time zone selection changes the zone card title.
    await page.getByRole('combobox', { name: 'Time zone' }).selectOption('Asia/Tokyo');
    await expect(page.getByText('Tokyo date/time')).toBeVisible();

    // Use current time, then clear.
    await page.getByRole('button', { name: 'Use current time' }).click();
    await expect(input).toHaveValue(/^\d{13}$/);
    await page.getByRole('button', { name: 'Clear', exact: true }).click();
    await expect(input).toHaveValue('');
    await expect(page.getByText('Converted timestamps and formatted dates will appear here.')).toBeVisible();

    // Friendly inline error.
    await input.fill('definitely not a date');
    await expect(status).toContainText('Enter a valid Unix timestamp');

    expect(errors).toEqual([]);
  });

  test('has no horizontal scroll at 390px and no serious axe violations', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const input = page.getByPlaceholder(PLACEHOLDER);
    await gotoHydrated(page, '/timestamp-converter', input);
    await input.fill('2024-03-15T12:30:00Z');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);

    await page.waitForFunction(() =>
      document.getAnimations().every((a) => a.effect?.getTiming().iterations === Infinity || a.playState !== 'running'),
    );
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  });
});
