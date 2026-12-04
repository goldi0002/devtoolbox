import { test, expect, type Page } from '@playwright/test';
import { STATIC_PAGES, TOOLS, waitForHydration } from './helpers';

/** SEO essentials that must be in the pre-rendered HTML, before any JavaScript runs. */
function assertStaticHtml(html: string, path: string, expectedH1 = 1) {
  expect(html, `${path}: title`).toMatch(/<title[^>]*>[^<]+<\/title>/);
  expect(html, `${path}: description`).toMatch(/<meta[^>]*name="description"[^>]*content="[^"]{20,}"/);
  // Pages that opt out of indexing (the dashboard) have no canonical URL by design.
  if (/<meta[^>]*name="robots"[^>]*content="noindex/.test(html)) {
    expect(html, `${path}: canonical`).not.toMatch(/rel="canonical"/);
  } else {
    expect(html, `${path}: canonical`).toMatch(/<link[^>]*rel="canonical"[^>]*href="https?:\/\/[^"]+"/);
  }
  expect(html.match(/<h1[\s>]/g) ?? [], `${path}: h1 count`).toHaveLength(expectedH1);
}

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
  });
  return errors;
}

const INTERACTIVE = ['button', 'input', 'textarea', 'select', 'canvas', '[contenteditable="true"]', '[role="tab"]'].map((s) => s + ':visible').join(', ');

/**
 * Known app bug: the Markdown Preview sample renders its own "# ..." as a second <h1>.
 * Tracked by the test.fail() case below; the rest of its smoke checks still run.
 */
const EXTRA_H1_SLUGS = new Set(['markdown-preview']);

const realErrors = (errors: string[]) => errors.filter((e) => !/Failed to load resource/.test(e));

test.describe('smoke: tool pages', () => {
  test('catalog lists every tool', () => {
    expect(TOOLS.length).toBeGreaterThanOrEqual(100);
    expect(new Set(TOOLS.map((t) => t.slug)).size).toBe(TOOLS.length);
  });

  test('Markdown Preview has a single h1 (known bug: preview sample adds a second)', async ({ page }) => {
    test.fail(true, 'The rendered markdown sample contributes an extra <h1> to the page.');
    await page.goto('/markdown-preview', { waitUntil: 'load' });
    await expect(page.locator('h1')).toHaveCount(1);
  });

  for (const tool of TOOLS) {
    test(`/${tool.slug} renders, has SEO tags and hydrates`, async ({ page, request }) => {
      const path = `/${tool.slug}`;

      // Pre-rendered HTML
      const raw = await request.get(path);
      expect(raw.status()).toBe(200);
      assertStaticHtml(await raw.text(), path, EXTRA_H1_SLUGS.has(tool.slug) ? 2 : 1);

      // Browser
      const errors = collectErrors(page);
      const response = await page.goto(path, { waitUntil: 'load' });
      expect(response?.status()).toBe(200);
      // The page heading is the first <h1>; tool output may add more (see EXTRA_H1_SLUGS).
      await expect(page.locator('h1')).toHaveCount(EXTRA_H1_SLUGS.has(tool.slug) ? 2 : 1);
      await expect(page.locator('h1').first()).toHaveText(/\S/);
      await expect(page).toHaveTitle(/\S/);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        'href',
        new RegExp(`/${tool.slug}$`)
      );
      await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.{20,}/);

      // The lazy tool component has loaded and React attached to it.
      const workspace = page.locator('main div.min-w-0.flex-1');
      await waitForHydration(
        workspace.locator(INTERACTIVE)
      );
      await expect(workspace.getByRole('heading', { name: /crashed|Something went wrong/ })).toHaveCount(0);

      expect(realErrors(errors)).toEqual([]);
    });
  }
});

test.describe('smoke: static pages', () => {
  for (const { path, label } of STATIC_PAGES) {
    test(`${path} (${label}) renders with SEO tags`, async ({ page, request }) => {
      const raw = await request.get(path);
      expect(raw.status()).toBe(200);
      assertStaticHtml(await raw.text(), path);

      const errors = collectErrors(page);
      const response = await page.goto(path, { waitUntil: 'networkidle' });
      expect(response?.status()).toBe(200);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('h1')).toHaveText(/\S/);
      await expect(page).toHaveTitle(/\S/);
      await expect(page.locator('link[rel="canonical"]')).toHaveCount(path === '/dashboard' ? 0 : 1);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.{20,}/);
      expect(realErrors(errors)).toEqual([]);
    });
  }

  test('category pages render', async ({ page }) => {
    for (const cat of ['json-tools', 'encode-tools', 'crypto-tools']) {
      const response = await page.goto(`/tools/${cat}`, { waitUntil: 'load' });
      expect(response?.status()).toBe(200);
      await expect(page.locator('h1')).toHaveCount(1);
    }
  });

  test('unknown route shows the 404 page', async ({ page }) => {
    await page.goto('/this-page-does-not-exist', { waitUntil: 'networkidle' });
    await expect(page.locator('h1')).toHaveText('404');
    await expect(page.getByText("This page doesn't exist")).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await expect(page.getByRole('link', { name: /Go Home/ })).toBeVisible();
  });

  test('robots.txt and sitemap.xml are served and list every tool', async ({ request }) => {
    const robots = await request.get('/robots.txt');
    expect(robots.status()).toBe(200);
    expect(await robots.text()).toMatch(/Sitemap:/i);
    const sitemap = await request.get('/sitemap.xml');
    expect(sitemap.status()).toBe(200);
    const xml = await sitemap.text();
    for (const tool of TOOLS) expect(xml, tool.slug).toContain(`/${tool.slug}<`);
  });
});
