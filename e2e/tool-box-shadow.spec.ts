import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { gotoHydrated } from './helpers';

const PATH = '/box-shadow-generator';
const presets = (page: Page) => page.getByRole('group', { name: 'Presets', exact: true });
const output = (page: Page) => page.getByTestId('shadow-output');
const status = (page: Page) => page.getByTestId('shadow-status');

async function open(page: Page) {
  await gotoHydrated(page, PATH, presets(page).getByRole('button', { name: 'Soft', exact: true }));
}

test.describe('Box Shadow Generator', () => {
  test('switches output between CSS, Tailwind and CSS variable', async ({ page }) => {
    await open(page);
    await presets(page).getByRole('button', { name: 'Subtle', exact: true }).click();
    await expect(output(page)).toHaveText('box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.12);');

    const tabs = page.getByRole('tablist', { name: 'Output format', exact: true });
    await tabs.getByRole('tab', { name: 'Tailwind', exact: true }).click();
    await expect(output(page)).toHaveText('shadow-[0_1px_3px_0_rgba(0,0,0,0.12)]');
    await tabs.getByRole('tab', { name: 'CSS variable', exact: true }).click();
    await expect(output(page)).toHaveText('--shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.12);\nbox-shadow: var(--shadow);');

    // Arrow keys move between tabs.
    await tabs.getByRole('tab', { name: 'CSS variable', exact: true }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(tabs.getByRole('tab', { name: 'CSS', exact: true })).toHaveAttribute('aria-selected', 'true');
  });

  test('new presets set the preview colours and announce themselves', async ({ page }) => {
    await open(page);
    await presets(page).getByRole('button', { name: 'Neumorphic', exact: true }).click();
    await expect(status(page)).toHaveText('Neumorphic preset applied. 2 layers.');
    await expect(page.getByLabel('Canvas colour', { exact: true })).toHaveValue('#e0e5ec');
    await expect(output(page)).toContainText('8px 8px 16px 0 rgba(163, 177, 198, 1)');
    await expect(presets(page).getByRole('button', { name: 'Neumorphic', exact: true })).toHaveAttribute('aria-pressed', 'true');

    await presets(page).getByRole('button', { name: 'Glow', exact: true }).click();
    await expect(page.getByLabel('Box colour', { exact: true })).toHaveValue('#1e293b');
    await expect(output(page)).toContainText('rgba(99, 102, 241, 0.7)');

    await presets(page).getByRole('button', { name: 'Soft', exact: true }).click();
    await expect(output(page)).toHaveText('box-shadow: 0 10px 40px 0 rgba(0, 0, 0, 0.12);');
  });

  test('layer actions update the live status line', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: 'Add layer', exact: true }).click();
    await expect(status(page)).toHaveText('Layer added. 3 of 8 layers.');
    await page.getByRole('button', { name: 'Move Layer 3 up', exact: true }).click();
    await expect(status(page)).toHaveText('Layer moved up. It is now layer 2 of 3.');
    await page.getByRole('button', { name: 'Remove Layer 2', exact: true }).click();
    await expect(status(page)).toHaveText('Layer removed. 2 layers left.');
    // Editing a value clears the pressed preset.
    await expect(presets(page).getByRole('button', { name: 'Elevated', exact: true })).toHaveAttribute('aria-pressed', 'false');
  });

  test('has no console errors and passes axe (desktop and mobile)', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(size);
      await open(page);
      await page.getByRole('group', { name: 'Layer 1', exact: true }).getByLabel('Colour hex', { exact: true }).fill('nope');
      await page.waitForFunction(() =>
        document.getAnimations().every((a) => a.effect?.getTiming().iterations === Infinity || a.playState !== 'running'),
      );
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
    }
    expect(errors).toEqual([]);
  });
});
