// SPDX-License-Identifier: MPL-2.0
import { test, expect, type Page } from '@playwright/test';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
const launcher = (page: Page) => page.locator('[data-aw-root] .launcher');
async function ready(page: Page) {
  await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('ready');
}
const hostFiles = new WeakMap<Page, string>();
async function install(page: Page, code: string, lang = 'he') {
  let name = hostFiles.get(page);
  if (!name) {
    name = randomUUID() + '.html';
    hostFiles.set(page, name);
  }
  await mkdir('.cache/hosts', { recursive: true });
  const body = (await readFile('lab/plain.html', 'utf8'))
    .replace('<html lang="en"', `<html lang="${lang}"`)
    .replace(/<script\s+defer\s+src="\/widget\/loader\.js"[\s\S]*?<\/script>/, code);
  await writeFile('.cache/hosts/' + name, body);
  await page.goto('http://127.0.0.1:4174/independent/' + name);
  await ready(page);
}

test('public generator → exact copied snippet → independent host → owner replaces snippet', async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/he/');
  await page.locator('#public-language').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.locator('#public-language').click();
  await page.locator('#widget-language').selectOption('auto');
  await page.locator('#color-hex').fill('#67d4ed');
  await page.locator('#position').selectOption('left');
  await page.locator('#statement-existing').check();
  await page.locator('#statement-url').fill('/lab/statement.html');
  await page.locator('#open-preview').click();
  const preview = page.frameLocator('#preview');
  await expect(preview.locator('[data-aw-root] .panel')).toBeVisible();
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: (value: string) => {
          Reflect.set(window, 'copiedSnippet', value);
          return Promise.resolve();
        },
      },
    }),
  );
  await page.locator('#copy-code').click();
  await expect(page.locator('#copy-status')).toContainText('הועתק');
  const code = await page.evaluate(() => String(Reflect.get(window, 'copiedSnippet')));
  expect(code).toBe(await page.locator('#installation-code').inputValue());
  const host = await context.newPage();
  await install(host, code, 'he-IL');
  await expect(launcher(host)).toHaveAttribute('aria-label', 'נגישות');
  expect(await launcher(host).evaluate((node) => getComputedStyle(node).backgroundColor)).toBe(
    'rgb(103, 212, 237)',
  );
  const before = await launcher(host).boundingBox();
  await host.evaluate(() => window.scrollTo(0, 900));
  await expect
    .poll(async () => Math.round((await launcher(host).boundingBox())!.y))
    .toBe(Math.round(before!.y));
  await host.evaluate(() => {
    history.pushState({}, '', '?english');
    document.documentElement.lang = 'en-US';
  });
  await expect(launcher(host)).toHaveAttribute('aria-label', 'Accessibility');
  await launcher(host).click();
  await host.locator('[data-aw-root] select').selectOption('he');
  await host.evaluate(() => (document.documentElement.lang = 'en-GB'));
  await expect(host.locator('[data-aw-root] .panel')).toHaveAttribute('lang', 'he');
  await host.reload();
  await ready(host);
  await expect(launcher(host)).toHaveAttribute('aria-label', 'נגישות');
  await launcher(host).click();
  await host.getByRole('button', { name: 'הגדלת הטקסט', exact: true }).click();
  await expect(host.locator('[data-text]')).toHaveCSS('font-size', '18px');
  await host.locator('[data-aw-root] .reset').click();
  await expect(host.locator('[data-text]')).toHaveCSS('font-size', '16px');
  expect(await host.evaluate(() => localStorage.getItem('aw:language:v1'))).toBeNull();
  await host.locator('[data-aw-root] .statement-link').click();
  await expect(host).toHaveURL(/\/lab\/statement.html$/);
  await page.locator('#color-hex').fill('#24445a');
  await page.locator('#copy-code').click();
  const second = await page.evaluate(() => String(Reflect.get(window, 'copiedSnippet')));
  expect(second).not.toBe(code);

  await install(host, second, 'en');
  await expect(launcher(host)).toHaveCSS('background-color', 'rgb(36, 68, 90)');
  await host.locator('[data-cart]').click();
  await expect(host.locator('[data-count]')).toHaveText('Cart: 1');
  expect(errors).toEqual([]);
});
for (const [htmlLang, fallback, expected] of [
  ['he', 'en', 'he'],
  ['he-IL', 'en', 'he'],
  ['en', 'he', 'en'],
  ['en-US', 'he', 'en'],
  ['en-GB', 'he', 'en'],
  ['fr', 'en', 'en'],
  ['', 'he', 'he'],
])
  test(`AUTO host language ${htmlLang || 'missing'} fallback ${fallback}`, async ({ page }) => {
    await install(
      page,
      `<script defer src="http://127.0.0.1:4173/widget/loader.js" data-aw-language="auto" data-aw-default-language="${fallback}"></script>`,
      htmlLang,
    );
    await expect(page.locator('[data-aw-root]')).toHaveAttribute('lang', expected!);
    await page.evaluate(() => (document.documentElement.lang = 'he'));
    await expect(page.locator('[data-aw-root]')).toHaveAttribute('lang', 'he');
    await page.evaluate(() => (document.documentElement.lang = 'en'));
    await expect(page.locator('[data-aw-root]')).toHaveAttribute('lang', 'en');
  });
test('invalid inputs disable copying and cannot inject code; no generation network or persisted drafts', async ({
  page,
}) => {
  const requests: string[] = [];
  await page.goto('/en/');
  await expect(page.frameLocator('#preview').locator('[data-aw-root] .launcher')).toBeVisible();
  page.on('request', (request) => {
    if (!/\/widget\/v\//.test(request.url())) requests.push(request.url());
  });
  await page.locator('#color-hex').fill('red');
  await expect(page.locator('#copy-code')).toBeDisabled();
  await expect(page.locator('#color-hex')).toHaveAttribute('aria-invalid', 'true');
  await page.locator('#color-hex').fill('#ffffff');
  await expect(page.locator('#color-note')).toContainText('deeper shade');
  await page.locator('#statement-existing').check();
  await page.locator('#statement-url').fill('javascript:alert(1)');
  await expect(page.locator('#copy-code')).toBeDisabled();
  await page.locator('#statement-url').fill('/pages/accessibility?one=1&two=2');
  await expect(page.locator('#copy-code')).toBeEnabled();
  expect(requests).toEqual([]);
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
  await page.goto('/en/statement/');
  await page.locator('#organization').fill('<img src=x onerror=alert(1)>');
  await page.locator('#contact-email').fill('fixture@sample.local');
  await page.locator('#measures').fill('<script>evil()</script>');
  const html = await page.locator('#statement-code').inputValue();
  expect(html).toContain('&lt;img');
  expect(html).not.toContain('<script>');
  const frame = page.frameLocator('#statement-preview');
  await expect(frame.locator('article')).toContainText('<img');
  await expect(frame.locator('img,script')).toHaveCount(0);
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
});
for (const language of ['he', 'en'])
  for (const width of [390, 1280])
    for (const path of [
      '',
      'guides/',
      'statement/',
      'faq/',
      'privacy/',
      'terms/',
      'accessibility/',
      'support/',
    ])
      test(`public accessibility, keyboard and reflow ${language} ${width} ${path || 'home'}`, async ({
        page,
      }, testInfo) => {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(`/${language}/${path}`);
        if (!path)
          await expect(
            page.frameLocator('#preview').locator('[data-aw-root] .launcher'),
          ).toBeVisible();
        await expect(page.locator('html')).toHaveAttribute(
          'dir',
          language === 'he' ? 'rtl' : 'ltr',
        );
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
        const results = await new AxeBuilder({ page })
          .exclude('#statement-preview')
          .withTags([
            'wcag2a',
            'wcag2aa',
            'wcag21a',
            'wcag21aa',
            'wcag22a',
            'wcag22aa',
            'best-practice',
          ])
          .analyze();
        expect(results.violations).toEqual([]);
        await page.locator('.skip-link').focus();
        await expect(page.locator('.skip-link')).toBeFocused();
        await expect(page.locator('.skip-link')).toHaveCSS('outline-style', 'solid');
        await page.keyboard.press('Enter');
        await expect(page.locator('main')).toBeFocused();
        await testInfo.attach('public-axe-review', {
          body: JSON.stringify({
            path,
            violations: results.violations.length,
            incomplete: results.incomplete.map((item) => item.id),
          }),
          contentType: 'application/json',
        });
      });
test('public site reduced motion, 400 percent reflow and no-JS content', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/he/');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(page.locator('#copy-code')).toBeVisible();
  expect(
    await page
      .locator('.primary')
      .first()
      .evaluate((node) => getComputedStyle(node).transitionDuration),
  ).toBe('0s');
  const noJS = await context.browser()!.newContext({ javaScriptEnabled: false });
  const p = await noJS.newPage();
  await p.goto('http://127.0.0.1:4173/he/privacy/');
  await expect(p.locator('h1')).toContainText('פרטיות');
  await expect(p.locator('#public-language')).toBeVisible();
  await noJS.close();
});

test('generator keyboard controls and rapid preview changes remain usable', async ({ page }) => {
  await page.goto('/en/');
  const preview = page.frameLocator('#preview');
  await expect(preview.locator('[data-aw-root] .launcher')).toBeVisible();
  let releaseStyles!: () => void;
  const stylesReleased = new Promise<void>((resolve) => (releaseStyles = resolve));
  await page.route('**/widget/v/*/ui.css', async (route) => {
    await stylesReleased;
    await route.continue();
  });
  await page.locator('#widget-language').focus();
  await page.keyboard.press('Tab');
  await expect(page.locator('#default-language')).toBeFocused();
  await page.locator('[data-color="#24445a"]').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#color-hex')).toHaveValue('#24445a');
  for (const color of ['#ffffff', '#000000', '#67d4ed'])
    await page.locator('#color-hex').fill(color);
  await page.locator('#open-preview').focus();
  await page.keyboard.press('Enter');
  releaseStyles();
  await expect(preview.locator('[data-aw-root] .panel')).toBeVisible();
  await expect(preview.locator('[data-aw-root] .saved')).toContainText('not saved');
  await expect(page.locator('#preview-status')).toBeEmpty();
});
test('Next.js hydration, client navigation and host cart remain functional', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('http://127.0.0.1:4175');
  await ready(page);
  await launcher(page).click();
  await page.getByRole('button', { name: 'Increase text size', exact: true }).click();
  await page.locator('[data-aw-root] .close').click();
  await page.getByRole('link', { name: 'Product', exact: true }).click();
  await expect(page.locator('h1')).toContainText('vase');
  await expect(page.locator('[data-aw-root]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Add to cart', exact: true }).click();
  await expect(page.locator('header [role=status]')).toContainText('1');
  expect(errors).toEqual([]);
});
test('help is available without payment links or external requests', async ({ page }) => {
  const external: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).hostname !== '127.0.0.1') external.push(request.url());
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/he/support/');
  await expect(page.locator('.home-support a')).toHaveAttribute(
    'href',
    'https://github.com/nassielior-cell/Nagish/tree/v0.5.9',
  );
  await expect(page.locator('a[href^="mailto:"],img[src*="qr"]')).toHaveCount(0);
  expect(external).toEqual([]);
});
