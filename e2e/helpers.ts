import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, type Locator, type Page } from '@playwright/test';

export interface CatalogTool {
  slug: string;
  name: string;
  category: string;
}

interface Catalog {
  categories: { id: string; name: string }[];
  tools: CatalogTool[];
}

/** The generated catalog (public/tools.json) is the registry's flat export. */
const catalog: Catalog = JSON.parse(
  readFileSync(resolve(process.cwd(), 'public/tools.json'), 'utf8')
);

export const TOOLS: CatalogTool[] = catalog.tools;
export const CATEGORIES = catalog.categories;

/** Static (non-tool) pages. */
export const STATIC_PAGES: { path: string; label: string }[] = [
  { path: '/', label: 'home' },
  { path: '/tools', label: 'tools' },
  { path: '/dashboard', label: 'dashboard' },
  { path: '/recipes', label: 'recipes' },
  { path: '/recipes/webhook-payload-inspector', label: 'recipe' },
  { path: '/blog', label: 'blog' },
  { path: '/blog/why-client-side-tools-matter', label: 'blog post' },
  { path: '/about', label: 'about' },
  { path: '/privacy', label: 'privacy' },
];

/**
 * Waits until React has attached its handlers to the locator, so clicks and typing
 * are not lost to a page that is still hydrating.
 */
export async function waitForHydration(locator: Locator) {
  await locator.first().waitFor({ state: 'visible' });
  await expect
    .poll(
      () =>
        locator
          .first()
          .evaluate((el) => Object.keys(el).some((key) => key.startsWith('__reactProps$'))),
      { timeout: 15000 }
    )
    .toBe(true);
}

export async function gotoHydrated(page: Page, path: string, interactive?: Locator) {
  await page.goto(path, { waitUntil: 'networkidle' });
  if (interactive) await waitForHydration(interactive);
}

/** Collects the URLs of every request the page makes. */
export function trackRequests(page: Page): string[] {
  const urls: string[] = [];
  page.on('request', (req) => urls.push(req.url()));
  return urls;
}

/** Requests whose origin is not the app's own (data: and blob: are in-page). */
export function externalRequests(urls: string[], baseURL: string): string[] {
  const origin = new URL(baseURL).origin;
  return urls.filter((u) => {
    if (u.startsWith('data:') || u.startsWith('blob:') || u.startsWith('about:')) return false;
    return new URL(u).origin !== origin;
  });
}
