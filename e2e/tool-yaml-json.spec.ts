import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { gotoHydrated } from './helpers';

const PATH = '/yaml-json-converter';

const directionButton = (page: Page, name: string) =>
  page.getByRole('group', { name: 'Direction' }).getByRole('button', { name });

/** Opens the tool and waits for React (the CodeMirror content is not React-managed). */
async function open(page: Page) {
  await gotoHydrated(page, PATH, directionButton(page, /JSON ➔ YAML/));
}

async function typeInEditor(page: Page, text: string) {
  const editor = page.locator('.cm-content').first();
  await editor.click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.insertText(text);
}

const output = (page: Page, label: string) => page.getByRole('region', { name: label });
const live = (page: Page) => page.locator('[aria-live="polite"]').filter({ hasText: /Valid|Invalid|Empty/ });

test.describe('YAML <-> JSON converter', () => {
  test('converts YAML to JSON and shows validity and stats', async ({ page }) => {
    await open(page);
    await expect(output(page, 'JSON output')).toContainText('"kind": "Deployment"');
    await expect(live(page)).toContainText('Valid YAML · mapping with 4 top-level keys');
    await expect(page.getByText('Keys', { exact: true })).toBeVisible();
    await expect(page.getByText(/Parsed as YAML 1\.2/)).toBeVisible();

    await typeInEditor(page, 'name: ada\nlangs:\n  - go\n  - rust\nok: yes\n');
    await expect(output(page, 'JSON output')).toContainText('"rust"');
    await expect(output(page, 'JSON output')).toContainText('"ok": "yes"');
  });

  test('converts JSON to YAML and applies options', async ({ page }) => {
    await open(page);
    await directionButton(page, /JSON ➔ YAML/).click();
    await expect(directionButton(page, /JSON ➔ YAML/)).toHaveAttribute('aria-pressed', 'true');
    await typeInEditor(page, '{"b": 1, "a": {"y": [true, null], "x": "no"}}');
    await expect(output(page, 'YAML output')).toContainText('a:');
    await expect(output(page, 'YAML output')).toContainText('- true');
    await expect(page.getByText(/YAML 1\.1 readers/)).toBeVisible();

    await page.getByLabel('Alphabetize keys').check();
    await expect(output(page, 'YAML output')).toHaveText(/^a:[\s\S]*b: 1/);

    await page.getByRole('group', { name: 'YAML style' }).getByRole('button', { name: 'Flow' }).click();
    await expect(output(page, 'YAML output')).toContainText('{ x:');

    await page.getByRole('group', { name: 'YAML style' }).getByRole('button', { name: 'Block' }).click();
    await page.getByLabel('Quote strings').check();
    await expect(output(page, 'YAML output')).toContainText('x: "no"');
    await expect(page.getByText(/YAML 1\.1 readers/)).toHaveCount(0);

    await page.getByLabel('Indentation', { exact: true }).selectOption('4');
    await expect(output(page, 'YAML output')).toContainText('    x: "no"');
  });

  test('swap moves the output into the input and flips the direction', async ({ page }) => {
    await open(page);
    await typeInEditor(page, 'a: 1\nb: [x, y]\n');
    await expect(output(page, 'JSON output')).toContainText('"a": 1');
    await page.getByRole('button', { name: 'Swap' }).click();
    await expect(directionButton(page, /JSON ➔ YAML/)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.cm-content').first()).toContainText('"a": 1');
    await expect(output(page, 'YAML output')).toContainText('a: 1');
    await expect(live(page)).toContainText('Valid JSON');
  });

  test('reports an invalid document with line, column, excerpt and a hint', async ({ page }) => {
    await open(page);
    await typeInEditor(page, 'app:\n\tname: api\n');
    const status = live(page);
    await expect(status).toContainText('Invalid YAML · line 2, column 1');
    await expect(status).toContainText('2 | →name: api');
    await expect(status).toContainText('tab');
    await expect(output(page, 'JSON output')).toContainText('Fix the YAML error');

    await directionButton(page, /JSON ➔ YAML/).click();
    await typeInEditor(page, '{\n  "a": 1,\n}');
    await expect(status).toContainText('Invalid JSON · line 3');
  });

  test('handles multi-document YAML and the empty state', async ({ page }) => {
    await open(page);
    await typeInEditor(page, '---\na: 1\n---\nb: 2\n');
    await expect(live(page)).toContainText('2 documents');
    await expect(output(page, 'JSON output')).toContainText('"b": 2');

    await typeInEditor(page, '');
    await expect(live(page)).toContainText('Empty');
    await expect(output(page, 'JSON output')).toContainText('appears here');
    await expect(page.getByRole('button', { name: 'Swap' })).toBeDisabled();
  });

  test('one-click examples load and switch direction', async ({ page }) => {
    await open(page);
    const examples = page.getByRole('group', { name: 'Examples' });
    await examples.getByRole('button', { name: 'docker-compose' }).click();
    await expect(output(page, 'JSON output')).toContainText('"postgres:16"');
    await examples.getByRole('button', { name: 'GitHub Actions' }).click();
    await expect(output(page, 'JSON output')).toContainText('"on"');
    await examples.getByRole('button', { name: 'JSON API response' }).click();
    await expect(directionButton(page, /JSON ➔ YAML/)).toHaveAttribute('aria-pressed', 'true');
    await expect(output(page, 'YAML output')).toContainText('Ada Lovelace');
    await examples.getByRole('button', { name: 'Kubernetes manifest' }).click();
    await expect(directionButton(page, /YAML ➔ JSON/)).toHaveAttribute('aria-pressed', 'true');
  });

  test('downloads with the right extension', async ({ page }) => {
    await open(page);
    let download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download output' }).click();
    expect((await download).suggestedFilename()).toMatch(/\.json$/);
    await directionButton(page, /JSON ➔ YAML/).click();
    download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download output' }).click();
    expect((await download).suggestedFilename()).toMatch(/\.yaml$/);
  });

  test('input and output sit side by side on a wide screen', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page);
    const a = await page.locator('.cm-editor').first().boundingBox();
    const b = await output(page, 'JSON output').boundingBox();
    expect(a).not.toBeNull();
    expect(b).not.toBeNull();
    expect(Math.abs(a!.y - b!.y)).toBeLessThan(80);
    expect(a!.x + a!.width).toBeLessThanOrEqual(b!.x);
    // Both panes fit in the first screen, so no scrolling is needed to compare them.
    expect(b!.y + b!.height).toBeLessThan(900);
  });

  test('has no console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    await open(page);
    await directionButton(page, /JSON ➔ YAML/).click();
    await page.getByRole('button', { name: 'Swap' }).click();
    expect(errors).toEqual([]);
  });

  test('works at 390px without horizontal scroll and can switch panes', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await expect(output(page, 'JSON output')).toBeHidden();
    await page.getByRole('group', { name: 'Visible pane' }).getByRole('button', { name: 'JSON output' }).click();
    await expect(output(page, 'JSON output')).toBeVisible();
    await expect(output(page, 'JSON output')).toContainText('"kind": "Deployment"');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test('has no serious axe violations (valid and invalid states)', async ({ page }) => {
    await open(page);
    const scan = async () => {
      await page.waitForFunction(() =>
        document.getAnimations().every((a) => a.effect?.getTiming().iterations === Infinity || a.playState !== 'running'),
      );
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      return results.violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .map((v) => ({ id: v.id, targets: v.nodes.slice(0, 5).map((n) => n.target.join(' ')) }));
    };
    expect(await scan()).toEqual([]);
    await typeInEditor(page, 'a:\n\tb: 1');
    await expect(live(page)).toContainText('Invalid YAML');
    expect(await scan()).toEqual([]);
  });
});
