import { test, expect } from '@playwright/test';
import { gotoHydrated } from './helpers';

const PATH = '/password-generator';

test.describe('Password Generator SEO and AEO', () => {
  test('head tags, headings and structured data are in place', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
    });

    await gotoHydrated(page, PATH, page.getByRole('button', { name: /generate/i }).first());

    // Exactly one h1
    await expect(page.locator('h1')).toHaveCount(1);

    // Title and description within limits
    const title = await page.title();
    expect(title.startsWith('Password Generator')).toBe(true);
    // Only the " | ToolBox4Devs" suffix may fall past the ~60 chars search results show.
    expect(title.replace(' | ToolBox4Devs', '').length).toBeLessThanOrEqual(60);
    const description = await page.locator('meta[name="description"]').getAttribute('content');
    expect(description).toBeTruthy();
    expect(description!.length).toBeGreaterThanOrEqual(120);
    expect(description!.length).toBeLessThanOrEqual(160);

    // Canonical
    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    expect(canonical).toBe('https://www.toolbox4devs.com/password-generator');

    // JSON-LD parses and has the expected types
    const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(blocks.length).toBeGreaterThan(0);
    const nodes: Record<string, unknown>[] = blocks.flatMap((b) => {
      const parsed = JSON.parse(b);
      return Array.isArray(parsed) ? parsed : [parsed];
    });
    const types = nodes.map((n) => n['@type']);
    expect(types).toEqual(expect.arrayContaining(['WebApplication', 'FAQPage', 'HowTo', 'BreadcrumbList']));
    expect(nodes.some((n) => 'aggregateRating' in n)).toBe(false);

    const faqPage = nodes.find((n) => n['@type'] === 'FAQPage') as { mainEntity: { name: string }[] };
    expect(faqPage.mainEntity.length).toBeGreaterThanOrEqual(8);

    // Every FAQ question in the schema is visible on the page
    for (const q of faqPage.mainEntity) {
      await expect(page.getByRole('button', { name: q.name, exact: true })).toBeVisible();
    }

    // Question-style content sections render as h2
    await expect(page.getByRole('heading', { level: 2, name: 'How long should a password be?' })).toBeVisible();

    expect(errors).toEqual([]);
  });
});
