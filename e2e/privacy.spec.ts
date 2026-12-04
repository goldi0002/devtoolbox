import { test, expect, type Page, type Request } from '@playwright/test';
import { TOOLS, externalRequests, gotoHydrated, waitForHydration } from './helpers';

/**
 * The project promise: everything runs in the browser and nothing a user types leaves it.
 * These tests record every request and WebSocket the page makes while it is used and
 * fail on any request to an origin other than the site's own.
 */
const CANARY = 'canary-7f3a9c-e2e-private-value';

interface Recorder {
  urls: string[];
  bodies: string[];
  sockets: string[];
}

function record(page: Page): Recorder {
  const rec: Recorder = { urls: [], bodies: [], sockets: [] };
  page.on('request', (req: Request) => {
    rec.urls.push(req.url());
    const body = req.postData();
    if (body) rec.bodies.push(body);
  });
  page.on('websocket', (ws) => rec.sockets.push(ws.url()));
  return rec;
}

const workspace = (page: Page) => page.locator('main div.min-w-0.flex-1');

test.describe('privacy: no third-party traffic', () => {
  test('home, directory and static pages only talk to our own origin', async ({ page, baseURL }) => {
    const rec = record(page);
    for (const path of ['/', '/tools', '/dashboard', '/recipes', '/blog', '/about', '/privacy']) {
      await page.goto(path, { waitUntil: 'networkidle' });
    }
    expect(externalRequests(rec.urls, baseURL!)).toEqual([]);
    expect(rec.sockets).toEqual([]);
  });

  test('every tool page loads without any third-party request', async ({ page, baseURL }) => {
    test.slow();
    const rec = record(page);
    for (const tool of TOOLS) {
      await page.goto(`/${tool.slug}`, { waitUntil: 'load' });
      await waitForHydration(
        workspace(page).locator('button:visible, input:visible, textarea:visible, canvas:visible, [contenteditable="true"]:visible')
      );
    }
    const external = externalRequests(rec.urls, baseURL!);
    expect(external, `third-party requests: ${external.join(', ')}`).toEqual([]);
    expect(rec.sockets).toEqual([]);
  });

  test('typed input is never sent anywhere', async ({ page, baseURL }) => {
    const rec = record(page);

    // Plain textarea tool
    const slugInput = page.getByRole('textbox', { name: 'Source text' });
    await gotoHydrated(page, '/slug-generator', slugInput);
    await slugInput.fill(CANARY);
    await expect(workspace(page)).toContainText(CANARY);

    // Single-line secret input
    const secret = page.getByPlaceholder('Enter secret key...');
    await gotoHydrated(page, '/hmac-generator', secret);
    await secret.fill(CANARY);

    // Password field
    const pw = page.getByRole('textbox', { name: 'Enter Password' });
    await gotoHydrated(page, '/password-strength-analyzer', pw);
    await pw.fill(CANARY);
    await expect(workspace(page)).toContainText('Entropy');

    // CodeMirror editor
    const formatter = workspace(page).getByRole('button', { name: 'Minify', exact: true });
    await gotoHydrated(page, '/json-formatter', formatter);
    const editor = workspace(page).locator('.cm-content').first();
    await editor.click();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.insertText(`{"secret":"${CANARY}"}`);
    await expect(workspace(page).locator('.cm-content').nth(1)).toContainText(CANARY);

    // Search boxes (command palette and directory)
    await page.getByRole('button', { name: 'Open command palette' }).click();
    await page.getByRole('textbox', { name: 'Search commands' }).fill(CANARY);
    await expect(page.getByText('No matching tools')).toBeVisible();

    expect(externalRequests(rec.urls, baseURL!)).toEqual([]);
    expect(rec.urls.filter((u) => u.includes(CANARY))).toEqual([]);
    expect(rec.bodies.filter((b) => b.includes(CANARY))).toEqual([]);
    expect(rec.sockets).toEqual([]);
  });

  test('using every toolbar picker keeps traffic on our origin (fonts are self-hosted)', async ({ page, baseURL }) => {
    const rec = record(page);
    const fontButton = page.getByRole('button', { name: 'Change typography and fonts' });
    await gotoHydrated(page, '/', fontButton);

    await fontButton.click();
    const sans = page.getByRole('button', { name: /Fira Code|JetBrains Mono|Geist Mono/ });
    await expect(sans.first()).toBeHidden(); // sans tab is shown first
    await page.getByRole('button', { name: /Code & Monospace/ }).click();
    for (const name of [/Fira Code/, /Geist Mono/, /JetBrains Mono/]) {
      await page.getByRole('button', { name }).click();
    }
    await page.getByRole('button', { name: /UI Text/ }).click();
    // Pick every non-default UI font so each stylesheet/font file is requested.
    const options = page.locator('div.max-h-64 button');
    const total = await options.count();
    for (let i = 0; i < total; i++) await options.nth(i).click();

    await page.getByRole('button', { name: /^Change theme/ }).click();
    await page.getByRole('button', { name: /🌹 Rose/ }).click();
    await page.waitForLoadState('networkidle');

    const external = externalRequests(rec.urls, baseURL!);
    expect(external, `third-party requests: ${external.join(', ')}`).toEqual([]);
  });

  test('pre-rendered HTML references no third-party scripts, styles or frames', async ({ request, baseURL }) => {
    const origin = new URL(baseURL!).origin;
    for (const path of ['/', '/json-formatter', '/tools', '/blog']) {
      const html = await (await request.get(path)).text();
      const refs = [...html.matchAll(/<(?:script|link|iframe|img)\b[^>]*\b(?:src|href)="(https?:\/\/[^"]+)"/g)].map(
        (m) => m[1]
      );
      // Canonical, alternate and other metadata links are not fetched by the browser.
      const fetched = [...html.matchAll(/<(?:script|iframe|img)\b[^>]*\bsrc="(https?:\/\/[^"]+)"/g)]
        .map((m) => m[1])
        .concat(
          [...html.matchAll(/<link\b[^>]*rel="(?:stylesheet|preload|modulepreload|prefetch|preconnect|dns-prefetch)"[^>]*href="(https?:\/\/[^"]+)"/g)].map(
            (m) => m[1]
          )
        );
      expect(
        fetched.filter((u) => new URL(u).origin !== origin),
        `${path} (all absolute refs: ${refs.length})`
      ).toEqual([]);
    }
  });

  test('the app blocks nothing on a fully offline reload of a visited tool page', async ({ page, context }) => {
    // Visit once online, then go offline and use the tool: no network is required to work.
    const input = page.getByRole('textbox', { name: 'Source text' });
    await gotoHydrated(page, '/slug-generator', input);
    await context.setOffline(true);
    await input.fill('Works Offline');
    await expect(workspace(page)).toContainText('works-offline');
    await context.setOffline(false);
  });
});
