import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { gotoHydrated } from './helpers';

const LEFT = '{"name":"Ada","age":36,"tags":["a","b"],"address":{"city":"London"},"active":true,"nick":null}';
const RIGHT = '{"age":37,"name":"Ada","tags":["b","a"],"address":{"city":"Cambridge"},"active":"yes","id":1}';

async function open(page: Page) {
  const left = page.getByLabel('Original (left)', { exact: true });
  await gotoHydrated(page, '/json-diff', left);
  return { left, right: page.getByLabel('Changed (right)', { exact: true }) };
}

async function scan(page: Page) {
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => a.effect?.getTiming().iterations === Infinity || a.playState !== 'running'),
  );
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  return results.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => ({ id: v.id, targets: v.nodes.slice(0, 5).map((n) => n.target.join(' ')) }));
}

test.describe('JSON Diff', () => {
  test('starts empty and loads an example', async ({ page }) => {
    const { left, right } = await open(page);
    await expect(left).toHaveValue('');
    await page.getByRole('button', { name: 'Try an example' }).click();
    await expect(left).not.toHaveValue('');
    await expect(right).not.toHaveValue('');
    await expect(page.getByTestId('json-diff-changes').getByRole('listitem').first()).toBeVisible();
    await expect(page.getByText('Valid JSON · object')).toHaveCount(2);
  });

  test('lists changes with badges, filters by kind and path, and copies a path', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const { left, right } = await open(page);
    await left.fill(LEFT);
    await right.fill(RIGHT);

    const list = page.getByTestId('json-diff-changes');
    await expect(list.getByRole('listitem')).toHaveCount(7);
    await expect(page.getByTestId('json-diff-status')).toContainText('7 changes');
    await expect(list).toContainText('$.address.city');
    await expect(list).toContainText('Type changed');

    await page.getByRole('button', { name: /^Added/ }).click();
    await expect(list.getByRole('listitem')).toHaveCount(1);
    await expect(list).toContainText('$.id');

    await page.getByRole('button', { name: /^All/ }).click();
    await page.getByLabel('Filter changes by path').fill('address');
    await expect(list.getByRole('listitem')).toHaveCount(1);
    await list.getByRole('button', { name: 'Copy path $.address.city' }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('$.address.city');

    await page.getByLabel('Filter changes by path').fill('zzz');
    await expect(page.getByText('No changes match this filter.')).toBeVisible();
  });

  test('ignore array order and null-equals-missing options', async ({ page }) => {
    const { left, right } = await open(page);
    await left.fill('{"t":["a","b"],"n":null}');
    await right.fill('{"t":["b","a"]}');
    const list = page.getByTestId('json-diff-changes');
    await expect(list.getByRole('listitem')).toHaveCount(3);
    await page.getByRole('checkbox', { name: 'Ignore array order' }).check();
    await expect(list.getByRole('listitem')).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'JSON Patch' })).toBeDisabled();
    await page.getByRole('checkbox', { name: 'Treat null and missing keys as equal' }).check();
    await expect(page.getByRole('status').filter({ hasText: 'No differences' })).toBeVisible();
  });

  test('shows a parse error with line and column, then swap and format work', async ({ page }) => {
    const { left, right } = await open(page);
    await left.fill('{\n  "a": 1,\n  "b": }');
    await right.fill('{"a":1}');
    await expect(page.getByText(/Invalid JSON · line 3, column \d+/)).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'Original is not valid JSON' })).toBeVisible();

    await page.getByRole('button', { name: 'Swap original and changed' }).click();
    await expect(right).toHaveValue('{\n  "a": 1,\n  "b": }');
    await expect(left).toHaveValue('{"a":1}');
    await expect(page.getByRole('status').filter({ hasText: 'Changed is not valid JSON' })).toBeVisible();

    await page.getByRole('button', { name: 'Format both' }).click();
    await expect(left).toHaveValue('{\n  "a": 1\n}');
    await expect(right).toHaveValue('{\n  "a": 1,\n  "b": }');
    await page.getByRole('button', { name: 'Clear', exact: true }).click();
    await expect(left).toHaveValue('');
  });

  test('truncates long values and expands them', async ({ page }) => {
    const { left, right } = await open(page);
    const long = 'x'.repeat(300);
    await left.fill(JSON.stringify({ v: long }));
    await right.fill(JSON.stringify({ v: `${long}y` }));
    const expand = page.getByRole('button', { name: 'Show full value' }).first();
    await expect(expand).toBeVisible();
    await expand.click();
    await expect(page.getByRole('button', { name: 'Show less' }).first()).toBeVisible();
  });

  test('offers the JSON Patch with a pipe menu', async ({ page }) => {
    const { left, right } = await open(page);
    await left.fill('{"a":1}');
    await right.fill('{"a":2}');
    await page.getByRole('button', { name: 'JSON Patch' }).click();
    await expect(page.getByText('JSON Patch (RFC 6902)')).toBeVisible();
    await expect(page.getByText('"op": "replace"')).toBeVisible();
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download patch' }).click();
    expect((await download).suggestedFilename()).toBe('changes.json-patch.json');
  });

  test('has no console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    const { left, right } = await open(page);
    await left.fill(LEFT);
    await right.fill(RIGHT);
    await expect(page.getByTestId('json-diff-changes')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('has no horizontal scroll at 390px', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const { left, right } = await open(page);
    await left.fill(JSON.stringify({ [`${'k'.repeat(80)}`]: 'v'.repeat(200), n: 1 }));
    await right.fill(JSON.stringify({ [`${'k'.repeat(80)}`]: 'w'.repeat(200), n: 2 }));
    await expect(page.getByTestId('json-diff-changes')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('passes axe wcag2a/2aa empty, with changes and with an error', async ({ page }) => {
    const { left, right } = await open(page);
    expect(await scan(page)).toEqual([]);
    await left.fill(LEFT);
    await right.fill(RIGHT);
    await expect(page.getByTestId('json-diff-changes')).toBeVisible();
    expect(await scan(page)).toEqual([]);
    await left.fill('{bad');
    await expect(page.getByText(/^Invalid JSON/).first()).toBeVisible();
    expect(await scan(page)).toEqual([]);
    await left.fill(LEFT);
    await page.getByRole('button', { name: 'JSON Patch' }).click();
    expect(await scan(page)).toEqual([]);
  });
});
