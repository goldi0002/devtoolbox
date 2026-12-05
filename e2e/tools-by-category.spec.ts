import { test, expect, type Page } from '@playwright/test';
import { gotoHydrated } from './helpers';

/**
 * Functional checks for a representative sample of tools in every category, using real
 * input and asserting on real output. Tools already covered by tools.spec.ts are skipped.
 * The workspace locator limits matches to the tool itself, not the guide below it.
 */
const workspace = (page: Page) => page.locator('main div.min-w-0.flex-1');

/** Replace the contents of a CodeMirror editor in the workspace (0 = input, 1 = output). */
async function typeInEditor(page: Page, text: string, index = 0) {
  const editor = workspace(page).locator('.cm-content').nth(index);
  await editor.click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.insertText(text);
}

test.describe('json-tools', () => {
  test('JSON Formatter beautifies and minifies pasted JSON', async ({ page }) => {
    const ws = workspace(page);
    await gotoHydrated(page, '/json-formatter', ws.getByRole('button', { name: 'Minify', exact: true }));

    await typeInEditor(page, '{ "name" : "Ada" , "tags" : ["a","b"] , "n" : 1 }');
    await ws.getByRole('button', { name: '4 spaces', exact: true }).click();
    await expect(ws.locator('.cm-content').nth(1)).toContainText('"name": "Ada"');
    await expect(ws.locator('.cm-content').nth(1)).toContainText('"tags": [');
    await expect(ws.getByText(/Valid/)).toBeVisible();

    await ws.getByRole('button', { name: 'Minify', exact: true }).click();
    await expect(ws.locator('.cm-content').nth(1)).toContainText('{"name":"Ada","tags":["a","b"],"n":1}');
  });

  test('JSON Formatter flags invalid JSON', async ({ page }) => {
    const ws = workspace(page);
    await gotoHydrated(page, '/json-formatter', ws.getByRole('button', { name: 'Minify', exact: true }));
    await typeInEditor(page, '{"broken": ');
    await expect(ws.getByText(/Valid/)).toHaveCount(0);
    await expect(ws.getByText(/Invalid|Error|Unexpected|Expected/i).first()).toBeVisible();
  });

  test('JSON to Zod generates a schema from JSON', async ({ page }) => {
    const ws = workspace(page);
    await gotoHydrated(page, '/json-to-zod', ws.getByRole('button', { name: 'Load Sample JSON' }));
    await typeInEditor(page, '{"id": 1, "email": "a@b.co", "active": true}');
    await expect(ws.locator('.cm-content').nth(1)).toContainText('z.object');
    await expect(ws.locator('.cm-content').nth(1)).toContainText('email: z.string()');
    await expect(ws.locator('.cm-content').nth(1)).toContainText('active: z.boolean()');
  });
});

test.describe('encode-tools', () => {
  test('HTML Entity encodes and decodes', async ({ page }) => {
    const input = page.getByRole('textbox', { name: 'Input' });
    await gotoHydrated(page, '/html-entity', input);
    await input.fill('<b>Tom & "Jerry"</b>');
    const output = workspace(page).locator('textarea').last();
    await expect(output).toHaveValue(/&lt;b&gt;Tom &amp; &quot;Jerry&quot;&lt;\/b&gt;/);

    await workspace(page).getByRole('button', { name: 'Decode', exact: true }).click();
    await input.fill('&lt;i&gt;5 &gt; 3 &amp;&amp; 2 &lt; 4&lt;/i&gt;');
    await expect(output).toHaveValue('<i>5 > 3 && 2 < 4</i>');
  });

  test('Hex Converter round-trips text and hex', async ({ page }) => {
    const ws = workspace(page);
    await gotoHydrated(page, '/hex-converter', ws.getByRole('button', { name: 'Text to Hex' }));
    await typeInEditor(page, 'Hi!');
    // This tool converts on demand: pick a direction to run it.
    await ws.getByRole('button', { name: 'Text to Hex' }).click();
    await expect(ws).toContainText('48 69 21');

    await ws.getByRole('button', { name: 'Hex to Text' }).click();
    await typeInEditor(page, '48 65 6c 6c 6f');
    await ws.getByRole('button', { name: 'Hex to Text' }).click();
    await expect(ws).toContainText('Hello');
  });
});

test.describe('text-tools', () => {
  test('Slug Generator slugifies a title in kebab and snake case', async ({ page }) => {
    const input = page.getByRole('textbox', { name: 'Source text' });
    await gotoHydrated(page, '/slug-generator', input);
    await input.fill("Héllo, Wörld! Edition 2026");
    await expect(workspace(page)).toContainText('hello-world-edition-2026');

    await workspace(page).getByRole('button', { name: 'snake_case' }).click();
    await expect(workspace(page)).toContainText('hello_world_edition_2026');
  });

  test('Line Sorter sorts, reverses and removes duplicates', async ({ page }) => {
    const input = page.getByRole('textbox', { name: 'Input lines' });
    await gotoHydrated(page, '/line-sorter', input);
    await input.fill('pear\napple\nfig\napple');
    await expect(workspace(page)).toContainText('apple fig pear');
    await expect(workspace(page)).toContainText(/Removed\s*1/);

    await workspace(page).getByRole('button', { name: 'Z → A' }).click();
    await expect(workspace(page)).toContainText('pear fig apple');
  });

  test('Text Repeater repeats the text N times with a separator', async ({ page }) => {
    const input = page.getByRole('textbox', { name: 'Source Text' });
    await gotoHydrated(page, '/text-repeater', input);
    await input.fill('ab');
    await workspace(page).getByRole('button', { name: '10', exact: true }).click();
    await workspace(page).getByRole('button', { name: 'Comma' }).click();
    await expect(workspace(page)).toContainText(/(ab,\s?){9}ab/);
    await expect(workspace(page)).not.toContainText(/(ab,\s?){10}ab/);
  });
});

test.describe('generate-tools', () => {
  test('Password Generator honours the length setting and generates a unique batch', async ({ page }) => {
    const ws = workspace(page);
    await gotoHydrated(page, '/password-generator', ws.getByRole('button', { name: /^Generate/ }));
    await ws.locator('input[type="range"]').first().fill('24');
    await ws.getByRole('button', { name: /^Generate/ }).click();

    await expect(ws.getByText('10 passwords')).toBeVisible();
    const text = await ws.innerText();
    const batch = text
      .split('10 passwords')[1]
      .split('copy')
      .map((t) => t.trim())
      .filter(Boolean);
    expect(batch).toHaveLength(10);
    for (const password of batch) expect(password).toHaveLength(24);
    expect(new Set(batch).size).toBe(10);
  });

  test('ULID generator produces valid ULIDs and inspects a pasted one', async ({ page }) => {
    const generate = workspace(page).getByRole('button', { name: /Generate 5 ULIDs/ });
    await gotoHydrated(page, '/ulid-uuidv7-generator', generate);
    await generate.click();
    const text = await workspace(page).innerText();
    const ulids = text.match(/\b[0-9A-HJKMNP-TV-Z]{26}\b/g) ?? [];
    expect(ulids.length).toBeGreaterThanOrEqual(5);

    // The ULID spec's example value decodes to a timestamp in 2016.
    const paste = workspace(page).getByRole('textbox', { name: /Paste a ULID or UUID/ });
    await paste.fill('01ARZ3NDEKTSV4RRFFQ69G5FAV');
    await expect(workspace(page).getByText(/2016/).first()).toBeVisible();
  });
});

test.describe('auth-tools', () => {
  test('Basic Auth Header encodes credentials and decodes a header', async ({ page }) => {
    const user = page.getByRole('textbox', { name: 'Username' });
    await gotoHydrated(page, '/basic-auth-header', user);
    await user.fill('aladdin');
    await page.getByRole('textbox', { name: 'Password', exact: true }).fill('open sesame');
    await expect(workspace(page).getByText('Basic YWxhZGRpbjpvcGVuIHNlc2FtZQ==').first()).toBeVisible();

    await page.getByRole('textbox', { name: 'Decode existing header' }).fill('Basic dXNlcjpwYXNz');
    await expect(workspace(page).getByText('user', { exact: true }).first()).toBeVisible();
    await expect(workspace(page).getByText('pass', { exact: true }).first()).toBeVisible();
  });

  test('JWT Encoder signs a token whose payload decodes back', async ({ page }) => {
    const ws = workspace(page);
    await gotoHydrated(page, '/jwt-encoder', ws.getByRole('button', { name: 'Generate JWT Token' }));
    await ws.locator('textarea').nth(1).fill('{"sub":"e2e-user","admin":true}');
    await ws.getByPlaceholder('Enter your secret key').fill('s3cret');
    await ws.getByRole('button', { name: 'Generate JWT Token' }).click();

    const tokenPattern = /eyJ[\w-]+\.eyJ[\w-]+\.[\w-]+/;
    await expect(ws).toContainText(tokenPattern);
    const token = (await ws.innerText()).match(tokenPattern)![0];
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
    expect(payload.sub).toBe('e2e-user');
    expect(payload.admin).toBe(true);
  });
});

test.describe('web-tools', () => {
  test('HTTP Status Lookup finds codes by number and by phrase', async ({ page }) => {
    const search = page.getByRole('textbox', { name: 'Search by code or status text' });
    await gotoHydrated(page, '/http-status-lookup', search);
    await search.fill('404');
    await expect(workspace(page)).toContainText('Not Found');
    await expect(workspace(page)).not.toContainText('Continue');

    await search.fill('rate limit');
    await expect(workspace(page)).toContainText('429');
    await expect(workspace(page)).not.toContainText('Not Found');
  });

  test('Query String Parser splits a URL into decoded parameters', async ({ page }) => {
    const input = page.getByRole('textbox', { name: 'URL or query string' });
    await gotoHydrated(page, '/query-string-parser', input);
    await input.fill('https://example.com/cb?code=abc%20123&state=xyz&tag=a&tag=b');
    const ws = workspace(page);
    await expect(ws.getByText('abc 123').first()).toBeVisible();
    await expect(ws.getByText('state', { exact: true }).first()).toBeVisible();
    await expect(ws.getByText('xyz', { exact: true }).first()).toBeVisible();
  });
});

test.describe('data-tools', () => {
  test('Cron Parser describes an expression and lists the next runs', async ({ page }) => {
    const input = page.getByPlaceholder('* * * * *');
    await gotoHydrated(page, '/cron-parser', input);
    await expect(workspace(page)).toContainText('Runs every 15 minutes');

    await input.fill('0 9 * * 1');
    await expect(workspace(page)).toContainText('Runs at minute 0, at hour 9');
    // Next runs are all Mondays at 09:00 UTC.
    await expect(workspace(page).getByTestId('cron-run').filter({ hasText: /^\d+Mon\d{4}-\d{2}-\d{2}09:00/ })).toHaveCount(10);
  });

  test('Cron Parser rejects an out-of-range minute', async ({ page }) => {
    const input = page.getByPlaceholder('* * * * *');
    await gotoHydrated(page, '/cron-parser', input);
    await input.fill('61 * * * *');
    await expect(workspace(page)).toContainText('Invalid minute value "61": must be between 0 and 59.');
    await expect(workspace(page)).not.toContainText('Runs at minute 61');
  });

  test('Number to Words spells out numbers', async ({ page }) => {
    const input = page.getByRole('textbox', { name: 'Number', exact: true });
    await gotoHydrated(page, '/number-to-words', input);
    await input.fill('1234567');
    await expect(workspace(page)).toContainText(
      /one million,? two hundred (and )?thirty-four thousand,? five hundred (and )?sixty-seven/i
    );
  });

  test('Unix Permissions Calculator maps checkboxes to octal and symbolic modes', async ({ page }) => {
    const boxes = workspace(page).getByRole('checkbox');
    await gotoHydrated(page, '/unix-permissions-calculator', boxes);
    await expect(boxes).toHaveCount(9);
    for (let i = 0; i < 9; i++) {
      if (await boxes.nth(i).isChecked()) await boxes.nth(i).uncheck();
    }
    await expect(workspace(page).getByText('000', { exact: true }).first()).toBeVisible();
    await expect(workspace(page).getByText('---------').first()).toBeVisible();

    // Owner rwx, group r-x, others r-x: 755.
    for (const i of [0, 1, 2, 3, 5, 6, 8]) await boxes.nth(i).check();
    await expect(workspace(page).getByText('755', { exact: true }).first()).toBeVisible();
    await expect(workspace(page).getByText('rwxr-xr-x').first()).toBeVisible();
  });

  test('YAML/JSON converter converts both ways', async ({ page }) => {
    const ws = workspace(page);
    await gotoHydrated(page, '/yaml-json-converter', ws.getByRole('button', { name: /JSON ➔ YAML/ }));
    await typeInEditor(page, 'name: ada\nlangs:\n  - go\n  - rust\n');
    await expect(ws).toContainText('"name": "ada"');
    await expect(ws).toContainText('"rust"');

    await ws.getByRole('button', { name: /JSON ➔ YAML/ }).click();
    await typeInEditor(page, '{"a": 1, "b": [true, null]}');
    await expect(ws).toContainText('a: 1');
    await expect(ws).toContainText('- true');
  });
});

test.describe('crypto-tools', () => {
  test('HMAC Generator matches the RFC 4231 SHA-256 test vector', async ({ page }) => {
    const payload = page.getByPlaceholder('Paste raw request body or payload string...');
    await gotoHydrated(page, '/hmac-generator', payload);
    await payload.fill('what do ya want for nothing?');
    await page.getByPlaceholder('Enter secret key...').fill('Jefe');
    await expect(workspace(page)).toContainText(
      '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843'
    );
  });
});

test.describe('analyze-tools', () => {
  test('Word Counter counts words, sentences and characters', async ({ page }) => {
    const ws = workspace(page);
    await gotoHydrated(page, '/word-counter', ws.getByRole('button', { name: 'Clear' }));
    await typeInEditor(page, 'One two three. Four five!');
    await expect(ws).toContainText(/5\s*Words/);
    await expect(ws).toContainText(/2\s*Sentences/);
    await expect(ws).toContainText(/25\s*Characters/);
  });

  test('Password Strength Analyzer rates weak and strong passwords differently', async ({ page }) => {
    const input = page.getByRole('textbox', { name: 'Enter Password' });
    await gotoHydrated(page, '/password-strength-analyzer', input);
    await input.fill('password');
    await expect(workspace(page)).toContainText('Contains a commonly used password pattern');
    await expect(workspace(page)).not.toContainText('Very Strong');

    await input.fill('c0rrect-Horse-battery-STAPLE-91!');
    await expect(workspace(page)).toContainText('Very Strong');
    await expect(workspace(page)).toContainText('100/100');
  });
});
