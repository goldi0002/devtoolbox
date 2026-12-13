import { test, expect, type Page } from '@playwright/test';
import { gotoHydrated } from './helpers';

async function typeInEditor(page: Page, text: string) {
  const editor = page.locator('.cm-content').first();
  await editor.click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.insertText(text);
}

test.describe('Quartz.NET Cron Expression Builder', () => {
  const input = (page: Page) => page.getByLabel(/^Quartz cron expression/);

  test('explains the default, lists 10 runs and updates from presets and fields', async ({ page }) => {
    await gotoHydrated(page, '/quartz-cron-builder', input(page));
    await expect(page.getByTestId('quartz-description')).toHaveText('At 09:30:00, on Monday through Friday.');
    await expect(page.getByTestId('quartz-unix')).toContainText('30 9 * * MON-FRI');
    await expect(page.getByTestId('quartz-run')).toHaveCount(10);

    await page.getByRole('button', { name: /^Third Friday 10:15/ }).click();
    await expect(input(page)).toHaveValue('0 15 10 ? * 6#3');
    await expect(page.getByTestId('quartz-description')).toContainText('3rd Friday');
    await expect(page.getByTestId('quartz-unix')).toContainText('No Unix cron equivalent');
    for (const run of await page.getByTestId('quartz-run').allTextContents()) expect(run).toContain('Fri');

    await page.getByLabel('Hours', { exact: true }).fill('8');
    await expect(input(page)).toHaveValue('0 15 8 ? * 6#3');
  });

  test('reports a missing ? and a 5-field Unix expression', async ({ page }) => {
    await gotoHydrated(page, '/quartz-cron-builder', input(page));
    await input(page).fill('0 0 12 * * MON');
    await expect(page.getByTestId('quartz-status')).toContainText('?');
    await expect(input(page)).toHaveAttribute('aria-invalid', 'true');
    await input(page).fill('30 9 * * 1-5');
    await expect(page.getByTestId('quartz-status')).toContainText('Unix');
    await expect(page.getByTestId('quartz-run')).toHaveCount(0);
  });
});

test.describe('Cron Unix ⇄ Quartz Converter', () => {
  const input = (page: Page) => page.getByLabel(/^Unix cron \(5 fields/);

  test('converts Unix to Quartz and back with matching runs', async ({ page }) => {
    await gotoHydrated(page, '/cron-unix-quartz-converter', input(page));
    await expect(page.getByTestId('cron-convert-output')).toHaveText('0 30 9 ? * MON-FRI');
    const source = (await page.getByTestId('cron-convert-runs-source').locator('li').allTextContents()).map(t => t.trim());
    const target = (await page.getByTestId('cron-convert-runs-target').locator('li').allTextContents()).map(t => t.replace(/:00$/, '').trim());
    expect(source).toHaveLength(5);
    expect(target).toEqual(source);

    await input(page).fill('0 2/5 * * * ?');
    await expect(page.getByTestId('cron-convert-detected')).toContainText('Detected Quartz');
    await expect(page.getByTestId('cron-convert-output')).toHaveText('2-59/5 * * * *');
  });

  test('splits a schedule with both day fields and refuses Quartz-only features', async ({ page }) => {
    await gotoHydrated(page, '/cron-unix-quartz-converter', input(page));
    await input(page).fill('0 0 1 * 1');
    await expect(page.getByTestId('cron-convert-output')).toHaveText(['0 0 0 1 * ?', '0 0 0 ? * MON']);
    await input(page).fill('0 0 18 L * ?');
    await expect(page.getByTestId('cron-convert-error')).toContainText('not support');
  });
});

test.describe('JSON to C# Class Generator', () => {
  const output = (page: Page, name = 'Order') => page.locator(`.cm-content[aria-label="${name}.cs"]`);

  test('generates classes for the sample and follows the options', async ({ page }) => {
    await gotoHydrated(page, '/json-to-csharp', page.getByRole('button', { name: 'Record', exact: true }));
    await expect(output(page)).toContainText('public class Order');
    await expect(output(page)).toContainText('[JsonPropertyName("orderNumber")]');
    await expect(output(page)).toContainText('public DateTimeOffset CreatedAt { get; set; }');
    await expect(output(page)).toContainText('public Guid CustomerId { get; set; }');
    await expect(page.getByTestId('csharp-summary')).toContainText('3 classes generated');

    await page.getByRole('button', { name: 'Record', exact: true }).click();
    await expect(output(page)).toContainText('public record Order');
    await page.getByRole('button', { name: 'Newtonsoft.Json', exact: true }).click();
    await expect(output(page)).toContainText('[JsonProperty("orderNumber")]');
    await page.getByLabel('Root type name').fill('Invoice');
    await expect(output(page, 'Invoice')).toContainText('public record Invoice');
  });

  test('shows an error for invalid JSON', async ({ page }) => {
    await gotoHydrated(page, '/json-to-csharp', page.getByRole('button', { name: 'Record', exact: true }));
    await typeInEditor(page, '{"a": ');
    await expect(page.getByText(/Invalid JSON/)).toBeVisible();
  });
});

test.describe('appsettings.json Validator & Formatter', () => {
  const summary = (page: Page) => page.getByTestId('appsettings-summary');
  const envButton = (page: Page) => page.getByRole('group', { name: 'Output view' }).getByRole('button', { name: 'Environment variables' });

  test('accepts the sample with comments and exports environment variables', async ({ page }) => {
    await gotoHydrated(page, '/appsettings-validator', envButton(page));
    await expect(summary(page)).toContainText('.NET can load this file');
    await expect(summary(page)).toContainText('0 errors');
    await envButton(page).click();
    await expect(page.locator('.cm-content[aria-label=".env"]')).toContainText('Logging__LogLevel__Default=Information');
  });

  test('reports a bad log level and a duplicate key', async ({ page }) => {
    await gotoHydrated(page, '/appsettings-validator', envButton(page));
    await typeInEditor(page, '{"Logging":{"LogLevel":{"Default":"Info"}},"logging":{"LogLevel":{"Default":"Warning"}}}');
    await expect(summary(page)).toContainText('2 errors');
    await expect(page.locator('[data-severity="error"]').filter({ hasText: '"Info" is not a log level' })).toHaveCount(1);
    await expect(page.locator('[data-severity="error"]').filter({ hasText: 'Duplicate key' })).toHaveCount(1);
    await typeInEditor(page, '{ "A": 1 "B": 2 }');
    await expect(summary(page)).toContainText('Not valid JSON');
  });
});
