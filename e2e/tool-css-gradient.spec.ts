import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { gotoHydrated } from './helpers';

const PATH = '/css-gradient-generator';
const typeGroup = (page: Page) => page.getByRole('radiogroup', { name: 'Gradient type', exact: true });
const output = (page: Page) => page.getByTestId('gradient-css-output');
// The worked example under the tool has its own copy buttons.
const workspace = (page: Page) => page.locator('main div.min-w-0.flex-1');

async function open(page: Page) {
  await gotoHydrated(page, PATH, typeGroup(page).getByRole('radio', { name: 'Linear', exact: true }));
}

test.describe('CSS Gradient Generator', () => {
  test('switches type, angle and quick angles', async ({ page }) => {
    await open(page);
    await expect(output(page)).toHaveText('background: linear-gradient(90deg, #6366f1 0%, #ec4899 100%);');
    await expect(page.getByText('to right', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Set angle to 45 degrees', exact: true }).click();
    await expect(output(page)).toContainText('linear-gradient(45deg,');
    await expect(page.getByLabel('Angle (degrees)', { exact: true })).toHaveValue('45');

    await page.getByLabel('Angle (degrees)', { exact: true }).fill('200');
    await expect(page.getByLabel('Angle slider', { exact: true })).toHaveValue('200');

    await typeGroup(page).getByRole('radio', { name: 'Radial', exact: true }).click();
    await expect(output(page)).toContainText('radial-gradient(circle at 50% 50%,');
    await typeGroup(page).getByRole('radio', { name: 'Conic', exact: true }).click();
    await expect(output(page)).toContainText('conic-gradient(from 200deg at 50% 50%,');

    // Arrow keys move the segmented control.
    await typeGroup(page).getByRole('radio', { name: 'Conic', exact: true }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(typeGroup(page).getByRole('radio', { name: 'Linear', exact: true })).toBeChecked();
  });

  test('adds, removes, reverses and distributes stops', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: 'Add color stop', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Remove stop 3', exact: true })).toBeVisible();
    await expect(output(page)).toContainText('#ec4899 100%');

    await page.getByRole('button', { name: 'Remove stop 3', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Remove stop 3', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Remove stop 1', exact: true })).toBeDisabled();

    await page.getByRole('button', { name: 'Reverse', exact: true }).click();
    await expect(output(page)).toHaveText('background: linear-gradient(90deg, #ec4899 0%, #6366f1 100%);');
    await expect(page.getByTestId('gradient-status')).toHaveText('Stops reversed.');

    await page.getByRole('button', { name: 'Add color stop', exact: true }).click();
    await page.getByLabel('Stop 2 position (%)', { exact: true }).fill('10');
    await page.getByRole('button', { name: 'Distribute evenly', exact: true }).click();
    await expect(page.getByLabel('Stop 2 position (%)', { exact: true })).toHaveValue('50');

    const before = await page.getByLabel('Stop 1 hex color', { exact: true }).inputValue();
    await page.getByRole('button', { name: 'Randomise', exact: true }).click();
    await expect(page.getByLabel('Stop 1 hex color', { exact: true })).not.toHaveValue(before);
    await expect(output(page)).toContainText('linear-gradient(90deg,');
  });

  test('stop markers move with the keyboard', async ({ page }) => {
    await open(page);
    const marker = page.getByRole('slider', { name: 'Stop 1 marker', exact: true });
    await marker.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Shift+ArrowRight');
    await expect(marker).toHaveAttribute('aria-valuenow', '11');
    await expect(page.getByLabel('Stop 1 position (%)', { exact: true })).toHaveValue('11');
    await page.keyboard.press('End');
    await expect(marker).toHaveAttribute('aria-valuenow', '100');
  });

  test('presets, output tabs and copy', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await open(page);
    await page.getByRole('button', { name: 'Sunset', exact: true }).click();
    await expect(output(page)).toHaveText('background: linear-gradient(135deg, #ff7e5f 0%, #feb47b 100%);');

    await page.getByRole('tab', { name: 'Tailwind', exact: true }).click();
    const tailwind = page.getByTestId('gradient-tailwind-output');
    await expect(tailwind).toHaveText('bg-[linear-gradient(135deg,#ff7e5f_0%,#feb47b_100%)]');
    await workspace(page).getByRole('button', { name: 'Copy to clipboard', exact: true }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('bg-[linear-gradient(135deg,#ff7e5f_0%,#feb47b_100%)]');
    await expect(page.getByRole('button', { name: 'Copied to clipboard', exact: true })).toBeVisible();

    await page.getByRole('tab', { name: 'CSS variable', exact: true }).click();
    await expect(page.getByTestId('gradient-variable-output')).toContainText('background: var(--gradient);');

    await page.getByRole('tab', { name: 'CSS', exact: true }).click();
    await workspace(page).getByRole('button', { name: 'Copy to clipboard', exact: true }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      'background: linear-gradient(135deg, #ff7e5f 0%, #feb47b 100%);',
    );
  });

  test('invalid hex shows an inline error and the preview keeps working', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: 'Add color stop', exact: true }).click();
    const hex = page.getByLabel('Stop 2 hex color', { exact: true });
    await hex.fill('#zz');
    await expect(hex).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByText('Stop 2 is not a valid hex color. Use #rgb or #rrggbb.', { exact: true })).toBeVisible();
    // The other two stops still draw a gradient.
    await expect(page.getByTestId('gradient-preview')).toHaveCSS('background-image', /linear-gradient/);

    await page.getByLabel('Stop 1 hex color', { exact: true }).fill('nope');
    await expect(output(page)).toHaveText('Add at least two valid color stops to see the CSS.');
    await expect(workspace(page).getByRole('button', { name: 'Copy to clipboard', exact: true })).toBeDisabled();
    await expect(page.getByTestId('gradient-preview').getByText('Fix the stop colors to see the gradient.')).toBeVisible();

    await hex.fill('#abc');
    await page.getByLabel('Stop 1 hex color', { exact: true }).fill('#000');
    await expect(output(page)).toContainText('#000000');
  });

  test('shows text contrast for the gradient', async ({ page }) => {
    await open(page);
    await expect(page.getByText('Contrast of text on this gradient')).toBeVisible();
    await page.getByLabel('Stop 1 hex color', { exact: true }).fill('#000000');
    await page.getByLabel('Stop 2 hex color', { exact: true }).fill('#000000');
    await expect(page.getByText('21.00:1')).toBeVisible();
  });

  test('keeps the preview in view while the stop list is scrolled', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page);
    const preview = page.getByTestId('gradient-preview');
    for (let i = 0; i < 6; i += 1) await page.getByRole('button', { name: 'Add color stop', exact: true }).click();
    const lastRemove = page.getByRole('button', { name: 'Remove stop 8', exact: true });
    await lastRemove.scrollIntoViewIfNeeded();
    await expect(preview).toBeInViewport({ ratio: 1 });
    await expect(page.getByTestId('gradient-css-output')).toBeInViewport({ ratio: 1 });
  });

  test('mobile: preview is at the top and stays visible, no horizontal scroll', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page);
    const preview = page.getByTestId('gradient-preview-mobile');
    await expect(preview).toBeInViewport({ ratio: 1 });
    await page.getByRole('button', { name: 'Sunset', exact: true }).scrollIntoViewIfNeeded();
    await expect(preview).toBeInViewport({ ratio: 1 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('has no console errors and passes axe (desktop and mobile)', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(size);
      await open(page);
      await typeGroup(page).getByRole('radio', { name: 'Radial', exact: true }).click();
      await page.getByLabel('Stop 1 hex color', { exact: true }).fill('#zz');
      await page.waitForFunction(() =>
        document.getAnimations().every((a) => a.effect?.getTiming().iterations === Infinity || a.playState !== 'running'),
      );
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
    }
    expect(errors).toEqual([]);
  });
});
