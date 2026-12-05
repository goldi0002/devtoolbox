import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { gotoHydrated } from './helpers';

/** The status strip at the bottom of tool pages must stay legible and clear of controls on phones. */
test.use({ viewport: { width: 390, height: 844 } });

for (const path of ['/qr-code-generator', '/css-gradient-generator', '/json-formatter', '/password-generator']) {
  test(`${path}: axe clean at several scroll positions at 390px`, async ({ page }) => {
    await gotoHydrated(page, path, page.locator('main').first());
    for (const fraction of [0, 0.3, 0.6, 1]) {
      await page.evaluate(
        (f) => window.scrollTo(0, (document.documentElement.scrollHeight - window.innerHeight) * f),
        fraction,
      );
      await page.waitForFunction(() =>
        document.getAnimations().every((a) => a.effect?.getTiming().iterations === Infinity || a.playState !== 'running'),
      );
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      const blocking = results.violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .map((v) => ({ id: v.id, targets: v.nodes.slice(0, 5).map((n) => n.target.join(' ')) }));
      expect(blocking, `${path} at scroll ${fraction}`).toEqual([]);
    }
  });
}
