import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { gotoHydrated } from './helpers';

const PATH = '/password-generator';

async function open(page: Page) {
  await gotoHydrated(page, PATH, page.getByRole('button', { name: 'Regenerate' }));
  // The first password appears after mount.
  await expect(page.getByTestId('password-output')).not.toContainText('Generating');
}

const output = (page: Page) => page.getByTestId('password-output');

test.describe('Password Generator', () => {
  test('generates a password of the chosen length and regenerates', async ({ page }) => {
    await open(page);
    await expect(output(page)).toHaveText(/^[A-Za-z0-9]{16}$/);
    const first = await output(page).innerText();
    await page.getByRole('button', { name: '32', exact: true }).click();
    await expect(output(page)).toHaveText(/^[A-Za-z0-9]{32}$/);
    await expect(page.getByRole('slider', { name: 'Length' })).toHaveValue('32');
    await expect(page.getByRole('spinbutton', { name: 'Length (number)' })).toHaveValue('32');
    const second = await output(page).innerText();
    await page.getByRole('button', { name: 'Regenerate' }).click();
    await expect(output(page)).not.toHaveText(second);
    expect(first).not.toBe(second);
  });

  test('number input and slider stay in sync', async ({ page }) => {
    await open(page);
    await page.getByRole('spinbutton', { name: 'Length (number)' }).fill('20');
    await expect(page.getByRole('slider', { name: 'Length' })).toHaveValue('20');
    await expect(output(page)).toHaveText(/^.{20}$/);
    await page.getByRole('slider', { name: 'Length' }).fill('10');
    await expect(page.getByRole('spinbutton', { name: 'Length (number)' })).toHaveValue('10');
  });

  test('character types, ambiguous exclusion and the last-type guard', async ({ page }) => {
    await open(page);
    await page.getByRole('switch', { name: /Symbols/ }).click();
    await page.getByRole('button', { name: '64', exact: true }).click();
    await expect(output(page)).toHaveText(/[^A-Za-z0-9]/);
    await page.getByRole('switch', { name: /Exclude ambiguous/ }).click();
    await expect(output(page)).not.toHaveText(/[Il1O0]/);

    await page.getByRole('switch', { name: /Uppercase/ }).click();
    await page.getByRole('switch', { name: /Lowercase/ }).click();
    await page.getByRole('switch', { name: /Symbols/ }).click();
    // Numbers is the last one left and cannot be turned off.
    await page.getByRole('switch', { name: /Numbers/ }).click();
    await expect(page.getByRole('switch', { name: /Numbers/ })).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByTestId('password-status')).toHaveText(/At least one character type/);
    await expect(output(page)).toHaveText(/^[2-9]{64}$/);
  });

  test('hide toggle masks the password and copy reports status', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await open(page);
    const pw = await output(page).innerText();
    await page.getByRole('button', { name: 'Hide password' }).click();
    await expect(output(page)).toHaveText(/^•{16}$/);
    await page.getByRole('button', { name: 'Copy', exact: true }).click();
    await expect(page.getByTestId('password-status')).toHaveText(/Copied password/);
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(pw);
    await page.getByRole('button', { name: 'Show password' }).click();
    await expect(output(page)).toHaveText(pw);
  });

  test('shows strength, entropy and crack time that react to the length', async ({ page }) => {
    await open(page);
    await expect(page.getByTestId('strength-label')).toHaveText('Very strong');
    await expect(page.getByRole('meter', { name: 'Password strength' })).toBeVisible();
    await expect(page.getByText(/10 billion guesses per second/)).toBeVisible();
    await page.getByRole('spinbutton', { name: 'Length (number)' }).fill('4');
    await expect(page.getByTestId('strength-label')).toHaveText('Very weak');
  });

  test('passphrase mode builds words with separator, capitalize and number', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: 'Passphrase', exact: true }).click();
    await expect(output(page)).toHaveText(/^[a-z]+(-[a-z]+){4}$/);
    await page.getByRole('spinbutton', { name: 'Words (number)' }).fill('7');
    await expect(output(page)).toHaveText(/^[a-z]+(-[a-z]+){6}$/);
    await page.getByLabel('Separator').selectOption({ label: 'Dot (.)' });
    await page.getByRole('switch', { name: /Capitalize/ }).click();
    await page.getByRole('switch', { name: /Add a number/ }).click();
    await expect(output(page)).toHaveText(/^([A-Z][a-z]+\.){7}\d{1,2}$/);
  });

  test('batch generates unique rows, copies and downloads', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await open(page);
    await page.getByRole('button', { name: '24', exact: true }).click();
    await page.getByRole('spinbutton', { name: 'Batch size' }).fill('12');
    await page.getByRole('button', { name: 'Generate 12' }).click();
    await expect(page.getByTestId('batch-count')).toHaveText('12 passwords');
    const items = await page.getByTestId('batch-item').allInnerTexts();
    expect(items).toHaveLength(12);
    expect(new Set(items).size).toBe(12);
    for (const item of items) expect(item).toHaveLength(24);

    await page.getByRole('button', { name: 'Copy password 3' }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(items[2]);
    await page.getByRole('button', { name: 'Copy all' }).click();
    await expect(page.getByTestId('password-status')).toHaveText(/Copied 12 passwords/);
    // The Windows clipboard hands newlines back as CRLF.
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied.replace(/\r\n/g, '\n')).toBe(items.join('\n'));

    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download .txt' }).click();
    expect((await download).suggestedFilename()).toBe('passwords.txt');

    await page.getByRole('button', { name: 'Clear' }).click();
    await expect(page.getByTestId('batch-item')).toHaveCount(0);
  });

  test('batch size accepts up to 100', async ({ page }) => {
    await open(page);
    await page.getByRole('spinbutton', { name: 'Batch size' }).fill('100');
    await page.getByRole('button', { name: 'Generate 100' }).click();
    await expect(page.getByTestId('batch-item')).toHaveCount(100);
  });

  test('logs no console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('pageerror', (e) => errors.push(e.message));
    await open(page);
    await page.getByRole('button', { name: 'Passphrase', exact: true }).click();
    await page.getByRole('button', { name: 'Password', exact: true }).click();
    expect(errors).toEqual([]);
  });

  test('has no horizontal scroll at 390px', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page);
    await page.getByRole('button', { name: '64', exact: true }).click();
    await page.getByRole('button', { name: 'Generate 10' }).click();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('has no serious axe violations in either mode', async ({ page }) => {
    const scan = async () => {
      await page.waitForFunction(() =>
        document.getAnimations().every((a) => a.effect?.getTiming().iterations === Infinity || a.playState !== 'running'),
      );
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      return results.violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .map((v) => ({ id: v.id, targets: v.nodes.slice(0, 5).map((n) => n.target.join(' ')) }));
    };
    await open(page);
    await page.getByRole('button', { name: 'Generate 10' }).click();
    expect(await scan()).toEqual([]);
    await page.getByRole('button', { name: 'Passphrase', exact: true }).click();
    expect(await scan()).toEqual([]);
  });
});
