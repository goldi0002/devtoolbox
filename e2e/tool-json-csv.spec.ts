import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { gotoHydrated } from './helpers';

const JSON_INPUT = 'JSON input';
const CSV_INPUT = 'CSV input';

async function open(page: Page) {
  const input = page.getByLabel(JSON_INPUT, { exact: true });
  await gotoHydrated(page, '/json-to-csv', input);
  return input;
}

const raw = (page: Page) => page.getByTestId('jc-output');
const chip = (page: Page) => page.getByTestId('validity-chip');

test.describe('JSON to CSV converter', () => {
  test('converts the sample JSON to CSV with a validity chip and stats', async ({ page }) => {
    await open(page);
    await expect(chip(page)).toHaveText('Valid JSON array · 2 objects · 7 columns');
    await expect(raw(page)).toContainText('id,name,email,role,active,address.city,address.country');
    await expect(raw(page)).toContainText('102,John Doe,john@example.com,Developer,false,Berlin,Germany');
    await expect(page.getByText('Columns', { exact: true })).toBeVisible();
    await expect(page.getByTestId('jc-status')).toContainText('Converted 2 rows and 7 columns to CSV');
  });

  test('options change the CSV', async ({ page }) => {
    const input = await open(page);
    await input.fill('[{"a":{"b":1},"c":"x"}]');
    await expect(raw(page)).toContainText('a.b,c');
    await page.getByRole('checkbox', { name: /Flatten nested objects/ }).uncheck();
    await expect(raw(page)).toContainText('[object Object]');
    await page.getByRole('checkbox', { name: /Flatten nested objects/ }).check();
    await page.getByRole('checkbox', { name: /Quote all fields/ }).check();
    await expect(raw(page)).toContainText('"a.b","c"');
    await page.getByRole('checkbox', { name: /Include header row/ }).uncheck();
    await expect(raw(page)).not.toContainText('"a.b"');
    await page.getByLabel('Delimiter').selectOption(';');
    await input.fill('[{"a":"x;y","b":2}]');
    await page.getByRole('checkbox', { name: /Quote all fields/ }).uncheck();
    await expect(raw(page)).toContainText('"x;y";2');
  });

  test('table preview shows header and row numbers', async ({ page }) => {
    await open(page);
    await page.getByRole('tab', { name: 'Table Preview' }).click();
    await expect(page.getByRole('tab', { name: 'Table Preview' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('columnheader', { name: 'address.city' })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Berlin' })).toBeVisible();
    await expect(page.getByRole('rowheader', { name: '2' })).toBeVisible();
  });

  test('table preview caps rows and Show all reveals them', async ({ page }) => {
    const input = await open(page);
    const rows = Array.from({ length: 250 }, (_, i) => ({ n: i }));
    await input.fill(JSON.stringify(rows));
    await page.getByRole('tab', { name: 'Table Preview' }).click();
    await expect(page.getByText('Showing 200 of 250 rows.')).toBeVisible();
    await page.getByRole('button', { name: 'Show all' }).click();
    await expect(page.getByRole('rowheader', { name: '250', exact: true })).toBeAttached();
  });

  test('explains invalid JSON with line and column, and offers to wrap an object', async ({ page }) => {
    const input = await open(page);
    await input.fill('[\n  {"a": 1,}\n]');
    await expect(chip(page)).toContainText(/Invalid JSON · line 2, column \d+/);
    await expect(page.getByTestId('jc-status')).toContainText('Conversion failed');
    await input.fill('{"a":1,"b":2}');
    await expect(chip(page)).toContainText('an object, not an array');
    await page.getByRole('button', { name: 'Wrap in an array' }).click();
    await expect(chip(page)).toContainText('Valid JSON array · 1 object · 2 columns');
  });

  test('CSV to JSON with auto-detect, ragged rows, swap and examples', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: 'CSV to JSON', exact: true }).click();
    const csv = page.getByLabel(CSV_INPUT, { exact: true });
    await csv.fill('a;b\n1;two\n3');
    await page.getByLabel('Delimiter').selectOption('auto');
    await expect(chip(page)).toContainText('2 rows · 2 columns · delimiter detected: ;');
    await expect(page.getByTestId('input-notes')).toContainText('1 row(s) do not have 2 cells (line 3)');
    await expect(raw(page)).toContainText('"b": "two"');

    await csv.fill('a,b\n1,"oops\n2,3');
    await page.getByLabel('Delimiter').selectOption(',');
    await expect(page.getByTestId('input-notes')).toContainText('line 2');

    await page.getByRole('button', { name: 'CSV example' }).click();
    await expect(raw(page)).toContainText('"name": "Connor, Sarah"');
    await expect(raw(page)).toContainText('"title": "Lead Architect"');
    await page.getByRole('checkbox', { name: /Convert numbers/ }).uncheck();
    await expect(raw(page)).toContainText('"id": "1"');

    await page.getByRole('button', { name: 'Swap direction' }).click();
    await expect(page.getByLabel(JSON_INPUT, { exact: true })).toHaveValue(/"name": "Connor, Sarah"/);
    await expect(page.getByRole('button', { name: 'JSON to CSV', exact: true })).toHaveAttribute('aria-pressed', 'true');
  });

  test('download uses the right extension and an empty state shows when cleared', async ({ page }) => {
    await open(page);
    const [dl] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /Download \.csv/ }).click(),
    ]);
    expect(dl.suggestedFilename()).toBe('data.csv');
    await page.getByRole('button', { name: 'Clear', exact: true }).click();
    await expect(page.getByText('The converted CSV appears here as you type.')).toBeVisible();
    await page.getByRole('button', { name: 'Try an example' }).click();
    await expect(raw(page)).toContainText('Sarah Connor');
    await page.getByRole('button', { name: 'CSV to JSON', exact: true }).click();
    await expect(page.getByRole('button', { name: /Download \.json/ })).toBeVisible();
  });

  test('uploads a CSV file', async ({ page }) => {
    await open(page);
    await page.getByLabel('Upload file').setInputFiles({
      name: 'people.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from('x,y\n1,2\n'),
    });
    await expect(page.getByLabel(CSV_INPUT, { exact: true })).toHaveValue('x,y\n1,2\n');
    await expect(raw(page)).toContainText('"x": 1');
  });

  test('has no console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    await open(page);
    await page.getByRole('tab', { name: 'Table Preview' }).click();
    expect(errors).toEqual([]);
  });

  test('has no horizontal scroll at 390px with a wide table', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const input = await open(page);
    const wide = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`column_number_${i}`, `value ${i}`]));
    await input.fill(JSON.stringify([wide, wide]));
    await page.getByRole('tab', { name: 'Table Preview' }).click();
    await expect(page.getByRole('columnheader', { name: 'column_number_29' })).toBeAttached();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('has no serious axe violations', async ({ page }) => {
    await open(page);
    for (const tab of ['Raw Output', 'Table Preview']) {
      await page.getByRole('tab', { name: tab }).click();
      await page.waitForFunction(() =>
        document.getAnimations().every((a) => a.effect?.getTiming().iterations === Infinity || a.playState !== 'running'),
      );
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      const blocking = results.violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(' ')) }));
      expect(blocking).toEqual([]);
    }
  });
});
