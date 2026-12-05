import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { gotoHydrated } from './helpers';

const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
const make = (payload: object) => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(payload)}.c2ln`;

const SAMPLE_SECRET = 'your-256-bit-secret';

test.describe('JWT Decoder', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoHydrated(page, '/jwt', page.getByLabel('Paste JWT Token'));
  });

  test('loads the sample token and shows claims, header and payload', async ({ page }) => {
    await expect(page.getByText('Decoded header, claims and signature check will appear here.')).toBeVisible();
    await page.getByRole('button', { name: 'Load sample token' }).click();
    await expect(page.getByText('alg: HS256')).toBeVisible();
    await expect(page.getByText('typ: JWT')).toBeVisible();
    await expect(page.getByText('user_123').first()).toBeVisible();
    await expect(page.getByTestId('jwt-coloured')).toBeVisible();
    await expect(page.getByText('Decoding is not verification')).toBeVisible();
    await expect(page.getByLabel('Verify Signature (HMAC Secret Key)')).toHaveValue(SAMPLE_SECRET);
    await expect(page.getByText('Signature Verified')).toBeVisible();
  });

  test('shows friendly errors for malformed tokens and recovers via the sample', async ({ page }) => {
    const input = page.getByLabel('Paste JWT Token');
    await input.fill('only.two');
    await expect(page.getByRole('alert')).toContainText('3 segments');
    await input.fill('!!!.e30.sig');
    await expect(page.getByRole('alert')).toContainText('header is not valid Base64URL');
    await input.fill(`${Buffer.from('{oops').toString('base64url')}.e30.sig`);
    await expect(page.getByRole('alert')).toContainText('not valid JSON');
    await page.getByRole('button', { name: 'Try a sample token' }).click();
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(page.getByText('alg: HS256')).toBeVisible();
  });

  test('status chip reflects valid, expired and not-yet-valid tokens', async ({ page }) => {
    const input = page.getByLabel('Paste JWT Token');
    const status = page.getByTestId('jwt-status');

    await input.fill(make({ sub: 'a', iat: 1000, exp: 2000 }));
    await expect(status).toHaveAttribute('aria-live', 'polite');
    await expect(status).toContainText('Expired');
    await expect(status).toContainText('ago');

    await input.fill(make({ sub: 'a', nbf: 9999999990, exp: 9999999999 }));
    await expect(status).toContainText('Not yet valid');

    await input.fill(make({ sub: 'a', iat: 1700000000, exp: 9999999999, iss: 'https://issuer.example', aud: ['x', 'y'] }));
    await expect(status).toContainText('Within valid window');
    await expect(status).toContainText('Expires in');
    await expect(page.getByText('https://issuer.example', { exact: true })).toBeVisible();
    await expect(page.getByText('x, y', { exact: true })).toBeVisible();
    await expect(page.getByText('2023-11-14 22:13:20 UTC')).toBeVisible();
  });

  test('HMAC verification succeeds, fails, and explains unsupported algorithms', async ({ page }) => {
    await page.getByLabel('Paste JWT Token').fill(
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c'
    );
    const secret = page.getByLabel('Verify Signature (HMAC Secret Key)');
    await secret.fill('wrong-secret');
    await expect(page.getByText('Invalid Signature')).toBeVisible();
    await secret.fill(SAMPLE_SECRET);
    await expect(page.getByText('Signature Verified')).toBeVisible();

    const rs = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ sub: 'a' })}.c2ln`;
    await page.getByLabel('Paste JWT Token').fill(rs);
    await expect(page.getByTestId('jwt-alg-note')).toContainText('Only HS256, HS384 and HS512 can be verified');
    await expect(page.getByText('Signature Verified')).toHaveCount(0);
  });

  test('has no console errors and no axe violations', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Load sample token' }).click();
    await expect(page.getByText('alg: HS256')).toBeVisible();
    await page.waitForFunction(() =>
      document.getAnimations().every((a) => a.effect?.getTiming().iterations === Infinity || a.playState !== 'running'),
    );
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const blocking = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(blocking.map((v) => v.id)).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('does not scroll horizontally at 390px with a long token', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'Load sample token' }).click();
    await expect(page.getByText('alg: HS256')).toBeVisible();
    const long = make({ sub: 'a', blob: 'x'.repeat(600), exp: 9999999999 });
    await page.getByLabel('Paste JWT Token').fill(long);
    await expect(page.getByText('alg: HS256')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
