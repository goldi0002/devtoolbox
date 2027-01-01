import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { gotoHydrated } from './helpers';

/** Pages scanned by axe: the shell pages plus a spread of tool layouts. */
const PAGES: string[] = [
  '/',
  '/tools',
  '/tools/json-tools',
  '/blog',
  '/blog/why-client-side-tools-matter',
  '/json-formatter',
  '/base64',
  '/jwt',
  '/uuid',
  '/regex',
  '/color-converter',
  '/timestamp-converter',
  '/string-escaper',
  '/sql-formatter',
];

/**
 * Known exceptions, each limited to one rule and one selector. Keep this list empty unless a fix
 * genuinely has to wait, and say why next to the entry.
 */
const KNOWN_EXCEPTIONS: { rule: string; selector: string }[] = [
];

async function scan(page: Page) {
  // Let open/slide animations finish first: axe measures colours mid-fade otherwise.
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => a.effect?.getTiming().iterations === Infinity || a.playState !== 'running'),
  );
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  const blocking = [];
  for (const v of results.violations) {
    if (v.impact !== 'serious' && v.impact !== 'critical') continue;
    const excluded = KNOWN_EXCEPTIONS.filter((e) => e.rule === v.id).map((e) => e.selector);
    const nodes = [];
    for (const n of v.nodes) {
      const target = String(n.target[0]);
      const skip =
        excluded.length > 0 &&
        (await page.evaluate(
          ([t, sels]) => {
            const el = document.querySelector(t);
            return !!el && sels.some((s) => el.matches(s));
          },
          [target, excluded] as [string, string[]]
        ));
      if (!skip) nodes.push(n);
    }
    if (nodes.length > 0) blocking.push({ ...v, nodes });
  }
  return blocking.map((v) => ({
    id: v.id,
    impact: v.impact,
    help: v.help,
    targets: v.nodes.slice(0, 5).map((n) => n.target.join(' ')),
  }));
}

test.describe('axe: no serious or critical WCAG 2 A/AA violations', () => {
  for (const path of PAGES) {
    test(path, async ({ page }) => {
      await gotoHydrated(page, path, page.locator('main').first());
      expect(await scan(page)).toEqual([]);
    });
  }
});

test.describe('dialogs', () => {
  test('command palette traps focus, closes on Escape and returns focus', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const opener = page.locator('header').getByRole('button', { name: 'Open command palette' });
    await gotoHydrated(page, '/', opener);

    await opener.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Command palette' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    await expect(dialog.getByRole('textbox', { name: 'Search commands' })).toBeFocused();

    // Tab and Shift+Tab many times: focus never leaves the dialog.
    for (let i = 0; i < 20; i++) {
      await page.keyboard.press('Tab');
      expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    }
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press('Shift+Tab');
      expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    }
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('hidden');

    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(opener).toBeFocused();
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
  });

  test('command palette opens with Ctrl+K and has no axe violations', async ({ page }) => {
    await gotoHydrated(page, '/', page.locator('header').getByRole('button', { name: 'Open command palette' }));
    await page.keyboard.press('Control+k');
    const dialog = page.getByRole('dialog', { name: 'Command palette' });
    await expect(dialog).toBeVisible();
    expect(await scan(page)).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
  });

  test('PWA modal is a labelled modal dialog that closes on Escape', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const opener = page.getByRole('button', { name: 'PWA & Offline Storage Manager' });
    await gotoHydrated(page, '/', opener);
    await opener.click();
    const dialog = page.getByRole('dialog', { name: 'PWA & Offline Storage' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(opener).toBeFocused();
  });

  test('favourites drawer is a labelled modal dialog that closes on Escape', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const opener = page.getByRole('button', { name: /Favorites & Recent Tools/ });
    await gotoHydrated(page, '/', opener);
    await opener.click();
    const dialog = page.getByRole('dialog', { name: 'Favorites & Recent Tools' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab');
      expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(opener).toBeFocused();
  });
});
