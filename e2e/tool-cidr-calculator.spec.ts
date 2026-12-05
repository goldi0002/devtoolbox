import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { gotoHydrated } from './helpers';

const PATH = '/cidr-calculator';
const input = (page: Page) => page.locator('#cidr-input');
const val = (page: Page, id: string) => page.getByTestId(`cidr-${id}`);

async function open(page: Page) {
  await gotoHydrated(page, PATH, input(page));
}

test.describe('CIDR & Subnet Calculator', () => {
  test('shows summary values and edge-case prefixes', async ({ page }) => {
    await open(page);
    await expect(val(page, 'network-address')).toHaveText('192.168.1.0');
    await expect(val(page, 'broadcast-address')).toHaveText('192.168.1.255');
    await expect(val(page, 'usable-hosts')).toHaveText('254');

    await input(page).fill('10.1.2.3/0');
    await expect(val(page, 'usable-hosts')).toHaveText('4,294,967,294');
    await expect(val(page, 'subnet-mask')).toHaveText('0.0.0.0');

    await input(page).fill('10.0.0.4/31');
    await expect(val(page, 'first-usable-host')).toHaveText('10.0.0.4');
    await expect(val(page, 'last-usable-host')).toHaveText('10.0.0.5');
    await expect(val(page, 'usable-hosts')).toHaveText('2');

    await input(page).fill('8.8.8.8/32');
    await expect(val(page, 'usable-hosts')).toHaveText('1');
    await expect(page.getByText('A /32 cannot be split further.')).toBeVisible();
  });

  test('prefix slider and chips rewrite the input', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: 'Set prefix to 28', exact: true }).click();
    await expect(input(page)).toHaveValue('192.168.1.0/28');
    await expect(val(page, 'usable-hosts')).toHaveText('14');
    await page.locator('#cidr-prefix').fill('16');
    await expect(input(page)).toHaveValue('192.168.1.0/16');
    await expect(val(page, 'network-address')).toHaveText('192.168.0.0');
  });

  test('flags invalid input with aria-invalid and recovers', async ({ page }) => {
    await open(page);
    await input(page).fill('300.1.1.1/24');
    await expect(input(page)).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByTestId('cidr-status')).toContainText('Invalid IPv4');
    await expect(page.getByTestId('cidr-results')).toHaveCount(0);
    await input(page).fill('1.2.3.4/24x');
    await expect(input(page)).toHaveAttribute('aria-invalid', 'true');
    await input(page).fill('10.0.0.0/8');
    await expect(input(page)).not.toHaveAttribute('aria-invalid', 'true');
    await expect(val(page, 'network-address')).toHaveText('10.0.0.0');
  });

  test('splits a network into subnets', async ({ page }) => {
    await open(page);
    await page.getByLabel('Split into', { exact: true }).selectOption('26');
    const list = page.getByTestId('cidr-split-list');
    await expect(list.getByRole('listitem')).toHaveCount(4);
    await expect(list).toContainText('192.168.1.192/26');
    await input(page).fill('10.0.0.0/8');
    await page.getByLabel('Split into', { exact: true }).selectOption('16');
    await expect(list.getByRole('listitem')).toHaveCount(64);
    await expect(list).toContainText('Showing the first 64 of 256 subnets.');
  });

  test('has no console errors and passes axe (desktop and mobile)', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(size);
      await open(page);
      await page.getByLabel('Split into', { exact: true }).selectOption('26');
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
      await input(page).fill('bad');
      const bad = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(bad.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    }
    expect(errors).toEqual([]);
  });
});
