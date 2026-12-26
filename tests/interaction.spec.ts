// SPDX-License-Identifier: MPL-2.0
import { test, expect, type Page, type Locator, type Request } from '@playwright/test';
import { pages } from '../site/render.ts';
import { SOURCE } from '../site/model.ts';
import { translations } from '../src/i18n.ts';
import { flags } from '../src/types.ts';
import { readFileSync } from 'node:fs';
import { publicSettings } from '../site/settings.ts';
const configuredContact = publicSettings(
  JSON.parse(readFileSync('site/settings.json', 'utf8')),
).accessibilityContactEmail;

const scenarios = [
  { language: 'he' as const, width: 1280, touch: false },
  { language: 'en' as const, width: 1280, touch: false },
  { language: 'he' as const, width: 320, touch: true },
  { language: 'en' as const, width: 390, touch: true },
];
const publicControls = new Set([
  'platform',
  'copy-integration',
  'download-integration',
  'integration-code',
  'widget-language',
  'default-language',
  'color-picker',
  'color-hex',
  'position',
  'offset',
  'statement-url',
  'statement-existing',
  'statement-none',
  'statement-acknowledgement',
  'preview-size',
  'preview-language',
  'open-preview',
  'close-preview',
  'installation-code',
  'copy-code',
  'statement-language',
  'organization',
  'target',
  'measures',
  'limitations',
  'evidence',
  'environments',
  'contact-name',
  'contact-email',
  'contact-phone',
  'physical',
  'updated',
  'statement-code',
  'copy-statement',
  ...Array.from({ length: 8 }, (_, index) => 'check-' + index),
]);
function audit(page: Page) {
  const errors: string[] = [];
  const chooserRequests = new WeakSet<Request>();
  const chooserCancellations: string[] = [];
  page.on('request', (request) => {
    // The root chooser immediately redirects using entry.js. Its loader and stylesheet
    // can be cancelled by that real navigation; persistent-page assets stay audited.
    if (
      ['http://127.0.0.1:4173/widget/loader.js', 'http://127.0.0.1:4173/assets/site.css'].includes(
        request.url(),
      ) &&
      request.frame().url() === 'http://127.0.0.1:4173/'
    )
      chooserRequests.add(request);
  });
  page.on('pageerror', (error) => errors.push('page: ' + error.message));
  page.on('console', (message) => {
    // The automation evaluator is deliberately rejected by the script-disabled draft frame.
    // Only these exact protective browser messages are classified separately from app errors.
    if (
      message.type() === 'error' &&
      !/^Blocked script execution in 'about:(?:blank|srcdoc)' because the document's frame is sandboxed and the 'allow-scripts' permission is not set\.$/.test(
        message.text(),
      )
    )
      errors.push(
        'console: ' + message.text() + ' ' + message.location().url + ' at ' + page.url(),
      );
  });
  page.on('response', (response) => {
    if (new URL(response.url()).hostname === '127.0.0.1' && response.status() >= 400)
      errors.push('resource: ' + response.status() + ' ' + response.url());
  });
  page.on('requestfailed', (request) => {
    if (chooserRequests.has(request) && /ABORT|cancel/i.test(request.failure()?.errorText ?? '')) {
      chooserCancellations.push(request.url() + ' ' + request.failure()?.errorText);
      return;
    }
    const expectedOldStyleCancellation =
      /\/widget\/v\/[^/]+\/(ui|adaptations)\.css$/.test(request.url()) &&
      /ABORT|cancel/i.test(request.failure()?.errorText ?? '');
    if (new URL(request.url()).hostname === '127.0.0.1' && !expectedOldStyleCancellation)
      errors.push('failed: ' + request.url() + ' ' + request.failure()?.errorText);
  });
  return () => {
    expect(errors, 'Unexpected errors or failed first-party resources').toEqual([]);
    return chooserCancellations;
  };
}
async function captureClipboard(page: Page) {
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: (value: string) => {
          Reflect.set(window, 'interactionClipboard', value);
          return Promise.resolve();
        },
      },
    }),
  );
}
async function activate(control: Locator, touch: boolean) {
  if (touch) await control.tap();
  else await control.click();
}
async function publicPageReady(page: Page) {
  await page.waitForLoadState('load');
  await expect(page.locator('[data-aw-root] .launcher')).toBeVisible();
  // The controller creates the widget iframe after the parent load event.
  // Observe its real ready UI before a navigation walk leaves the homepage.
  if (/^\/(?:he|en)\/$/.test(new URL(page.url()).pathname))
    await expect(page.frameLocator('#preview').locator('[data-aw-root] .launcher')).toBeVisible();
  if (new URL(page.url()).pathname.endsWith('/statement/'))
    await expect(page.frameLocator('#statement-preview').locator('body')).toHaveCSS(
      'padding-top',
      '24px',
    );
}
for (const scenario of scenarios) {
  const { language, width } = scenario;
  const suffix = `${language} ${width} ${scenario.touch ? 'mobile' : 'desktop'}`;
  // Independent journeys retain every control assertion and the 90-second deadline.
  // A single context previously accumulated dozens of full page/frame replacements.
  for (const phase of ['inventory', 'navigation', 'outgoing'] as const)
    test(`public ${phase} completeness ${suffix}`, async ({ browser }, testInfo) => {
      test.setTimeout(90000);
      // Firefox does not support Playwright's isMobile mode. Keep all small-layout assertions
      // there with pointer/keyboard input; Chromium/WebKit run mobile mode and real taps.
      const touch = scenario.touch && browser.browserType().name() !== 'firefox';
      const context = await browser.newContext({
        viewport: { width, height: 900 },
        hasTouch: touch,
        isMobile: touch,
      });
      const page = await context.newPage();
      const checkErrors = audit(page);
      const inventory = [];
      const external = new Map<string, { path: string; index: number }>();
      const emailActions = new Map<string, { path: string; index: number }>();
      const internal = new Set<string>();
      if (phase !== 'navigation')
        for (const path of pages) {
          await page.goto(`http://127.0.0.1:4173/${language}/${path ? path + '/' : ''}`);
          await publicPageReady(page);
          if (!path)
            await expect(
              page.frameLocator('#preview').locator('[data-aw-root] .launcher'),
            ).toBeVisible();
          // Inventory the native public page. Widget controls have their own complete inventory;
          // querySelectorAll keeps its Shadow DOM out of this host-page control map.
          const records = await page.locator('body').evaluate((body) =>
            Array.from(body.querySelectorAll('a,button,input,select,textarea,summary')).map(
              (node) => ({
                tag: node.tagName.toLowerCase(),
                id: node.id,
                label: node.getAttribute('aria-label') ?? node.textContent?.trim().slice(0, 80),
                href: node.getAttribute('href'),
                preset: node.getAttribute('data-color'),
              }),
            ),
          );
          inventory.push({ path, records });
          await expect(page.locator('#accessibility-contact,a[href^="mailto:"]')).toHaveCount(
            configuredContact ? (path === 'accessibility' ? 2 : 1) : 0,
          );
          for (const record of records) {
            if (['button', 'input', 'select', 'textarea'].includes(record.tag))
              expect(
                publicControls.has(record.id) || /^#[0-9a-f]{6}$/.test(record.preset ?? ''),
                'Unmapped interactive control: ' + JSON.stringify(record),
              ).toBe(true);
            if (record.tag === 'a') {
              expect(record.href).not.toBe('#');
              const url = new URL(record.href!, page.url());
              if (url.protocol === 'mailto:') {
                expect(['accessibility-contact', 'help-contact']).toContain(record.id);
                expect(record.href).toBe('mailto:' + configuredContact);
                emailActions.set(url.href, {
                  path,
                  index: records
                    .filter((r) => r.tag === 'a')
                    .findIndex((r) => r.href === record.href),
                });
                continue;
              }
              if (url.origin === new URL(page.url()).origin) {
                internal.add(url.pathname);
                if (url.hash && url.pathname === new URL(page.url()).pathname)
                  await expect(page.locator(url.hash)).toHaveCount(1);
              } else {
                expect(url.protocol).toBe('https:');
                external.set(url.href, {
                  path,
                  index: records
                    .filter((r) => r.tag === 'a')
                    .findIndex((r) => r.href === record.href),
                });
              }
            }
          }
          if (phase === 'inventory') {
            await activate(page.locator('#public-language'), touch);
            await page.waitForURL(
              new RegExp(`/${language === 'he' ? 'en' : 'he'}/${path ? path + '/' : ''}$`),
              { waitUntil: 'load' },
            );
            await expect(page.locator('html')).toHaveAttribute(
              'lang',
              language === 'he' ? 'en' : 'he',
            );
            await expect(page.locator('html')).toHaveAttribute(
              'dir',
              language === 'he' ? 'ltr' : 'rtl',
            );
            await publicPageReady(page);
            await activate(page.locator('#public-language'), touch);
            await page.waitForURL(new RegExp(`/${language}/${path ? path + '/' : ''}$`), {
              waitUntil: 'load',
            });
            await expect(page).toHaveURL(new RegExp(`/${language}/${path ? path + '/' : ''}$`));
            await publicPageReady(page);
            expect(
              await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
            ).toBe(true);
          }
        }
      for (const path of internal)
        expect((await context.request.get('http://127.0.0.1:4173' + path)).status()).toBe(200);
      if (phase === 'navigation') {
        await page.goto(`http://127.0.0.1:4173/${language}/`);
        await publicPageReady(page);
        await page.locator('.skip-link').focus();
        await page.keyboard.press('Enter');
        await expect(page.locator('#main')).toBeFocused();
        const nav = await page
          .locator('header a,footer a')
          .evaluateAll((nodes) =>
            nodes
              .map((node, index) => ({ index, href: (node as HTMLAnchorElement).href }))
              .filter((link) => new URL(link.href).origin === location.origin),
          );
        for (const link of nav) {
          await page.goto(`http://127.0.0.1:4173/${language}/`);
          await publicPageReady(page);
          await activate(page.locator('header a,footer a').nth(link.index), touch);
          await expect(page).toHaveURL(link.href);
          await publicPageReady(page);
        }
        await page.goto(`http://127.0.0.1:4173/${language}/`);
        await publicPageReady(page);
        await page.locator('.hero .primary').focus();
        await page.keyboard.press('Enter');
        await expect(page).toHaveURL(/#generator$/);
        await activate(page.locator('.installation a'), touch);
        await expect(page).toHaveURL(/\/guides\/$/);
        for (const checkbox of await page.locator('.check input').all()) {
          await checkbox.focus();
          await page.keyboard.press('Space');
          await expect(checkbox).toBeChecked();
          await activate(checkbox, touch);
          await expect(checkbox).not.toBeChecked();
        }
        await activate(page.locator('.page-intro .primary'), touch);
        await expect(page).toHaveURL(new RegExp(`/${language}/$`));
        await publicPageReady(page);
        // The header language link was intentionally activated once in the navigation inventory.
        const remembered = await page.evaluate(() => localStorage.getItem('aw:public-language:v1'));
        expect(remembered).toBe(language === 'he' ? 'en' : 'he');
        await page.goto('http://127.0.0.1:4173/404.html');
        await publicPageReady(page);
        expect(await page.evaluate(() => innerWidth)).toBe(width);
        const recovery = page.getByRole('link', { name: 'Home · דף הבית', exact: true });
        expect((await recovery.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        await activate(recovery, touch);
        await expect(page).toHaveURL(new RegExp(`/${remembered}/$`));
        await publicPageReady(page);
        await page.goto(`http://127.0.0.1:4173/${language}/faq/`);
        for (const summary of await page.locator('summary').all()) {
          await summary.focus();
          await page.keyboard.press('Enter');
          await expect(summary.locator('..')).toHaveAttribute('open', '');
          await activate(summary, touch);
          await expect(summary.locator('..')).not.toHaveAttribute('open', '');
        }
      }
      if (phase === 'outgoing') {
        // Exercise outgoing navigation locally; do not contact payment or documentation services.
        expect(external.has(SOURCE)).toBe(true);
        await context.route(/^https:\/\//, (route) =>
          route.fulfill({
            status: 200,
            contentType: 'text/html',
            body: '<!doctype html><html lang="en"><head><title>Outgoing target verified</title></head><body>Outgoing target verified</body></html>',
          }),
        );
        for (const [url, source] of external) {
          await page.goto(
            `http://127.0.0.1:4173/${language}/${source.path ? source.path + '/' : ''}`,
          );
          await publicPageReady(page);
          const link = page.locator('a').nth(source.index);
          if ((await link.getAttribute('target')) === '_blank') {
            const popup = context.waitForEvent('page');
            await activate(link, touch);
            const opened = await popup;
            await expect(opened).toHaveURL(url);
            await expect(opened).toHaveTitle('Outgoing target verified');
            await opened.close();
          } else {
            await activate(link, touch);
            await expect(page).toHaveURL(url);
            await expect(page).toHaveTitle('Outgoing target verified');
          }
        }
        for (const [url, source] of emailActions) {
          await page.goto(`http://127.0.0.1:4173/${language}/${source.path}/`);
          await publicPageReady(page);
          const link = page.locator('a').nth(source.index);
          // Observe the real activation, while preventing an OS mail application from being launched.
          await link.evaluate((node: HTMLAnchorElement) =>
            node.addEventListener('click', (event) => {
              event.preventDefault();
              Reflect.set(window, 'outgoingMailAction', node.href);
            }),
          );
          await activate(link, touch);
          expect(await page.evaluate(() => Reflect.get(window, 'outgoingMailAction'))).toBe(url);
          await link.focus();
          await page.keyboard.press('Enter');
          expect(await page.evaluate(() => Reflect.get(window, 'outgoingMailAction'))).toBe(url);
        }
      }
      const expectedChooserCancellations = checkErrors();
      await testInfo.attach(
        phase === 'inventory' ? 'interaction-inventory' : `public-${phase}-completeness`,
        {
          body: JSON.stringify({
            scenario,
            actualInput: touch ? 'mobile touch emulation' : 'pointer and keyboard',
            mobileMode: touch,
            inventory,
            internalRoutes: [...internal],
            outgoingURLs: [...external.keys()],
            outgoingEmailActions: [...emailActions.keys()],
            brokenInternalLinks: 0,
            expectedChooserCancellations,
          }),
          contentType: 'application/json',
        },
      );
      if (phase === 'navigation') {
        const noJS = await browser.newContext({
          javaScriptEnabled: false,
          viewport: { width, height: 900 },
          hasTouch: touch,
          isMobile: touch,
        });
        const chooser = await noJS.newPage();
        for (const choice of ['he', 'en']) {
          await chooser.goto('http://127.0.0.1:4173/');
          await expect(chooser.locator('main a')).toHaveCount(2);
          await expect(chooser.locator('#help-contact')).toHaveAttribute(
            'href',
            'https://github.com/nassielior-cell/Nagish/issues',
          );
          await activate(chooser.locator(`a[href="/${choice}/"]`), touch);
          await expect(chooser.locator('html')).toHaveAttribute('lang', choice);
        }
        await noJS.close();
      }
      await context.close();
    });

  test(`generator and every preview control produce real effects ${suffix}`, async ({
    browser,
  }) => {
    test.setTimeout(90000);
    const touch = scenario.touch && browser.browserType().name() !== 'firefox';
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      hasTouch: touch,
      isMobile: touch,
    });
    const page = await context.newPage();
    const checkErrors = audit(page);
    await page.goto(`http://127.0.0.1:4173/${language}/`);
    await page.locator('#statement-none').check();
    await page.locator('#statement-acknowledgement').check();
    const frame = page.frameLocator('#preview');
    const root = frame.locator('[data-aw-root]');
    const launcher = root.locator('.launcher'),
      panel = root.locator('.panel');
    await expect(launcher).toBeVisible();
    await activate(frame.locator('#preview-link'), touch);
    await expect(frame.locator('#more-heading')).toBeVisible();
    // Wait for the real compatibility click even when the first preset is already selected.
    // Otherwise a delayed touch click can be followed by a second tap inside its gesture window.
    await page.evaluate(() => {
      Reflect.set(window, 'presetActivations', 0);
      document.addEventListener('click', (event) => {
        if ((event.target as Element).closest('[data-color]'))
          Reflect.set(window, 'presetActivations', Reflect.get(window, 'presetActivations') + 1);
      });
    });
    let presetActivations = 0;
    for (const swatch of await page.locator('[data-color]').all()) {
      const color = (await swatch.getAttribute('data-color'))!;
      await activate(swatch, touch);
      await expect
        .poll(() => page.evaluate(() => Reflect.get(window, 'presetActivations')))
        .toBe(++presetActivations);
      await expect(swatch).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('#installation-code')).toHaveValue(
        new RegExp(`data-aw-color="${color}"`),
      );
      await expect(launcher).toHaveCSS(
        'background-color',
        'rgb(' + [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)).join(', ') + ')',
      );
    }
    await page.locator('#color-picker').fill('#ffffff');
    await expect(page.locator('#color-hex')).toHaveValue('#ffffff');
    await expect(launcher).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    await page.locator('#color-hex').fill('oops');
    await expect(page.locator('#color-error')).not.toBeEmpty();
    await expect(page.locator('#copy-code')).toBeDisabled();
    await page.locator('#color-hex').fill('#67d4ed');
    await page.locator('#statement-none').check();
    await page.locator('#statement-acknowledgement').check();
    const sides = [];
    for (const side of ['right', 'left']) {
      await page.locator('#position').selectOption(side);
      await expect(root).toHaveAttribute('data-side', side);
      await expect(page.locator('#installation-code')).toHaveValue(
        new RegExp(`data-aw-position="${side}"`),
      );
      await expect(launcher).toBeVisible();
      sides.push((await launcher.boundingBox())!.x);
    }
    expect(sides[0]!).toBeGreaterThan(sides[1]!);
    const offsets = [];
    for (const offset of ['24', '72', '120']) {
      await page.locator('#offset').selectOption(offset);
      await expect(page.locator('#installation-code')).toHaveValue(
        new RegExp(`data-aw-offset="${offset}"`),
      );
      await expect(launcher).toHaveCSS('bottom', offset + 'px');
      offsets.push((await launcher.boundingBox())!.y);
    }
    expect(offsets[0]! - offsets[1]!).toBeCloseTo(48, 0);
    expect(offsets[1]! - offsets[2]!).toBeCloseTo(48, 0);
    await page.locator('#offset').selectOption('24');
    for (const mode of ['he', 'en', 'auto']) {
      await page.locator('#widget-language').selectOption(mode);
      await expect(page.locator('#installation-code')).toHaveValue(
        new RegExp(`data-aw-language="${mode}"`),
      );
      if (mode !== 'auto') await expect(root).toHaveAttribute('lang', mode);
    }
    for (const fallback of ['en', 'he']) {
      await page.locator('#default-language').selectOption(fallback);
      await expect(page.locator('#installation-code')).toHaveValue(
        new RegExp(`data-aw-default-language="${fallback}"`),
      );
    }
    for (const lang of ['en', 'he']) {
      await page.locator('#preview-language').selectOption(lang);
      await expect(root).toHaveAttribute('lang', lang);
      await expect(root).toHaveAttribute('dir', lang === 'he' ? 'rtl' : 'ltr');
    }
    for (const size of ['mobile', 'desktop']) {
      await page.locator('#preview-size').selectOption(size);
      const mobileClass = await page.locator('#preview').getAttribute('class');
      expect(Boolean(mobileClass?.includes('mobile-preview'))).toBe(size === 'mobile');
    }
    await activate(page.locator('#open-preview'), touch);
    await expect(panel).toBeVisible();
    await activate(page.locator('#close-preview'), touch);
    await expect(panel).not.toBeVisible();
    await launcher.focus();
    await page.keyboard.press('Enter');
    await expect(panel).toBeVisible();
    await root.locator('.close').focus();
    await page.keyboard.press('Enter');
    await expect(panel).not.toBeVisible();
    await expect(launcher).toBeFocused();
    await activate(launcher, touch);
    await root.locator('select').selectOption('en');
    await expect(panel).toHaveAttribute('dir', 'ltr');
    // Bring the complete iframe into view, as a visitor scrolling the surrounding page would.
    // Top-layer controls cannot make a clipped parent iframe scroll themselves.
    await page.locator('#preview').scrollIntoViewIfNeeded();
    const t = translations.en;
    const text = frame.locator('#preview-text');
    const original = await text.evaluate((n) => getComputedStyle(n).fontSize);
    await root.getByRole('button', { name: t.increase, exact: true }).click();
    await expect(text).not.toHaveCSS('font-size', original);
    await root.getByRole('button', { name: t.textReset, exact: true }).click();
    await expect(text).toHaveCSS('font-size', original);
    await root.getByRole('button', { name: t.decrease, exact: true }).click();
    await expect(text).not.toHaveCSS('font-size', original);
    await root.getByRole('button', { name: t.reset, exact: true }).click();
    await expect(text).toHaveCSS('font-size', original);
    await root.locator('select').selectOption('en');
    for (const flag of flags) {
      const tile = root.getByRole('button', { name: t[flag], exact: true });
      await activate(tile, touch);
      await expect(tile).toHaveAttribute('aria-pressed', 'true');
      await expect(frame.locator('html')).toHaveAttribute('data-aw-preferences', new RegExp(flag));
      await activate(tile, touch);
      await expect(tile).toHaveAttribute('aria-pressed', 'false');
    }
    await expect(root.locator('.statement-link,.back,article')).toHaveCount(0);
    await page.locator('#statement-existing').check();
    await page.locator('#statement-url').fill('data:text/html,bad');
    await expect(page.locator('#url-error')).not.toBeEmpty();
    await expect(page.locator('#copy-code')).toBeDisabled();
    await page.locator('#statement-url').fill('/pages/accessibility');
    await expect(page.locator('#copy-code')).toBeEnabled();
    await activate(page.locator('#open-preview'), touch);
    await expect(panel).toBeVisible();
    await root.locator('.statement-link').click();
    await expect(page.locator('#preview-status')).toContainText('/pages/accessibility');
    await captureClipboard(page);
    await page.locator('#copy-code').focus();
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => Reflect.get(window, 'interactionClipboard'))).toBe(
      await page.locator('#installation-code').inputValue(),
    );
    await expect(page.locator('#copy-status')).not.toBeEmpty();
    await page.evaluate(() =>
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: () => Promise.reject(Error('Denied clipboard')) },
      }),
    );
    await page.locator('#copy-code').click();
    await expect(page.locator('#installation-code')).toBeFocused();
    expect(
      await page
        .locator('#installation-code')
        .evaluate((n: HTMLTextAreaElement) => n.selectionEnd - n.selectionStart),
    ).toBe((await page.locator('#installation-code').inputValue()).length);
    checkErrors();
    await context.close();
  });

  test(`every statement field, preview and copy produces expected content ${suffix}`, async ({
    browser,
  }) => {
    const touch = scenario.touch && browser.browserType().name() !== 'firefox';
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      hasTouch: touch,
      isMobile: touch,
    });
    const page = await context.newPage();
    const checkErrors = audit(page);
    await page.goto(`http://127.0.0.1:4173/${language}/statement/`);
    await expect(page.frameLocator('#statement-preview').locator('script')).toHaveCount(0);
    await expect(page.locator('#evidence')).toHaveAttribute('maxlength', '500');
    const fullList = Array.from({ length: 20 }, (_, index) => {
      const prefix = `${index + 1}:`;
      return prefix + 'x'.repeat(1000 - prefix.length);
    }).join('\n');
    await page.locator('#organization').fill('Owner review site');
    await page.locator('#contact-email').fill('fixture@sample.local');
    await page.locator('#measures').fill(fullList);
    await expect(page.locator('#measures')).toHaveValue(fullList);
    await expect(page.locator('#statement-code')).toHaveValue(
      new RegExp('<li>' + fullList.split('\n').at(-1)! + '</li>'),
    );
    await expect(page.frameLocator('#statement-preview').locator('li')).toHaveCount(20);
    await expect(page.frameLocator('#statement-preview').locator('body')).toHaveCSS(
      'padding-top',
      '24px',
    );
    await page.locator('#measures').fill('x'.repeat(1001));
    await expect(page.locator('#statement-error')).not.toBeEmpty();
    await expect(page.locator('#measures')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#copy-statement')).toBeDisabled();
    await expect(page.locator('#statement-code')).toHaveValue('');
    await page
      .locator('#measures')
      .fill(Array.from({ length: 21 }, (_, i) => 'Item ' + i).join('\n'));
    await expect(page.locator('#copy-statement')).toBeDisabled();
    const values: Record<string, string> = {
      organization: 'Example & Co',
      target: 'Owner reviewed target',
      measures: 'Keyboard journey\nVisible focus',
      limitations: 'Known limitation & alternative',
      evidence: 'Assessment scope reviewed',
      environments: 'Chromium with keyboard',
      'contact-name': 'Example contact',
      'contact-email': 'fixture@sample.local',
      'contact-phone': '0000000',
      physical: 'Accessible service route',
      updated: '2026-10-07',
    };
    for (const [id, value] of Object.entries(values)) await page.locator('#' + id).fill(value);
    await expect(page.locator('#statement-error')).toBeEmpty();
    await expect(page.locator('#copy-statement')).toBeEnabled();
    for (const lang of ['he', 'en']) {
      await page.locator('#statement-language').selectOption(lang);
      await expect(page.frameLocator('#statement-preview').locator('article')).toHaveAttribute(
        'dir',
        lang === 'he' ? 'rtl' : 'ltr',
      );
      await expect(page.frameLocator('#statement-preview').locator('article')).toContainText(
        'Example & Co',
      );
    }
    const output = await page.locator('#statement-code').inputValue();
    for (const value of Object.values(values))
      for (const line of value.split('\n')) expect(output).toContain(line.replaceAll('&', '&amp;'));
    await captureClipboard(page);
    await page.locator('#copy-statement').focus();
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => Reflect.get(window, 'interactionClipboard'))).toBe(output);
    await expect(page.locator('#copy-status')).not.toBeEmpty();
    await page.evaluate(() =>
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: () => Promise.reject(Error('Denied clipboard')) },
      }),
    );
    await page.locator('#copy-statement').click();
    await expect(page.locator('#statement-code')).toBeFocused();
    expect(
      await page
        .locator('#statement-code')
        .evaluate((n: HTMLTextAreaElement) => n.selectionEnd - n.selectionStart),
    ).toBe(output.length);
    await activate(page.locator('.statement-result > a'), touch);
    await expect(page).toHaveURL(/\/guides\/$/);
    checkErrors();
    await context.close();
  });
}

test('native clipboard action in all four presentations, with Chromium readback', async ({
  page,
  context,
  browserName,
}, testInfo) => {
  if (browserName !== 'chromium') {
    await testInfo.attach('clipboard-platform-limit', {
      body: 'Real OS clipboard readback is verified in Chromium. This engine runs exact writeText payload/success/fallback tests; automated read permissions are not portable.',
      contentType: 'text/plain',
    });
  }
  if (browserName === 'chromium')
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const verifyCopy = async (id: string) => {
    await page.locator(id === '#installation-code' ? '#copy-code' : '#copy-statement').click();
    if (browserName === 'chromium')
      expect(
        (await page.evaluate(() => navigator.clipboard.readText())).replaceAll('\r\n', '\n'),
      ).toBe(await page.locator(id).inputValue());
    else {
      await expect(page.locator('#copy-status')).toContainText(
        /Copied|הועתק|Select and copy|הקוד נבחר/,
      );
      if (/Select and copy|הקוד נבחר/.test(await page.locator('#copy-status').innerText())) {
        await expect(page.locator(id)).toBeFocused();
        expect(
          await page
            .locator(id)
            .evaluate((n: HTMLTextAreaElement) => n.selectionEnd - n.selectionStart),
        ).toBe((await page.locator(id).inputValue()).length);
      }
    }
  };
  for (const { language, width } of scenarios) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`/${language}/`);
    await page.locator('#statement-none').check();
    await page.locator('#statement-acknowledgement').check();
    await expect(page.locator('#installation-code')).not.toHaveValue('');
    await verifyCopy('#installation-code');
    await page.goto(`/${language}/statement/`);
    await page.locator('#organization').fill('Clipboard round trip');
    await page.locator('#contact-email').fill('fixture@sample.local');
    await verifyCopy('#statement-code');
  }
});

test('each installed adaptation reverses without destroying another enabled setting', async ({
  page,
}) => {
  // Thirteen preferences each exercise activation, restoration, combination and reset.
  // Keep every assertion and zero retries; allow the full sequence on slower CI WebKit hosts.
  test.setTimeout(60000);
  await page.goto('/lab/plain.html');
  await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('ready');
  const root = page.locator('[data-aw-root]');
  await root.locator('.launcher').click();
  const t = translations.en;
  const effects = {
    readable: ['[data-text]', 'font-family', 'Arial'],
    contrast: ['[data-text]', 'background-color', 'rgb(17, 24, 39)'],
    grayscale: ['.hero-image', 'filter', 'grayscale(1)'],
    links: ['main a', 'outline-style', 'solid'],
    headings: ['h1', 'outline-style', 'solid'],
    spacing: ['[data-text]', 'letter-spacing', '1.92px'],
    motion: ['.ticker', 'animation-play-state', 'paused'],
    cursor: ['[data-text]', 'cursor', 'cursor.svg'],
    sepia: ['.hero-image', 'filter', 'sepia(0.65)'],
    invert: ['[data-text]', 'color', 'rgb(219, 196, 202)'],
    blackYellow: ['[data-text]', 'background-color', 'rgb(0, 0, 0)'],
    blackCursor: ['[data-text]', 'cursor', 'cursor-black.svg'],
  } as const;
  const css = (selector: string, property: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((node, key) => getComputedStyle(node).getPropertyValue(key), property);
  const focusHost = async () => {
    await root.locator('.close').click();
    await page.locator('.site-header a').last().focus();
    await page.keyboard.press('Tab');
    await expect(page.locator('[data-cart]')).toBeFocused();
  };
  for (const flag of flags) {
    const keep = flag === 'readable' ? 'contrast' : 'readable';
    const other = root.getByRole('button', { name: t[keep], exact: true });
    await other.click();
    if (flag === 'focus') {
      await focusHost();
    }
    const effect = flag === 'focus' ? ['[data-cart]', 'box-shadow', '6px'] : effects[flag];
    const original = await css(effect[0]!, effect[1]!);
    if (flag === 'focus') await root.locator('.launcher').click();
    const tile = root.getByRole('button', { name: t[flag], exact: true });
    await tile.click();
    if (flag === 'focus') await focusHost();
    expect(await css(effect[0]!, effect[1]!)).toContain(effect[2]);
    if (flag === 'focus') await root.locator('.launcher').click();
    await expect(page.locator('html')).toHaveAttribute('data-aw-preferences', new RegExp(flag));
    await tile.click();
    if (flag === 'focus') await focusHost();
    expect(await css(effect[0]!, effect[1]!)).toBe(original);
    if (flag === 'focus') await root.locator('.launcher').click();
    await expect(other).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('html')).toHaveAttribute('data-aw-preferences', new RegExp(keep));
    expect(await css(effects[keep][0], effects[keep][1])).toContain(effects[keep][2]);
    await root.locator('.reset').click();
    await expect(page.locator('html')).not.toHaveAttribute('data-aw-preferences');
  }
  const readable = root.getByRole('button', { name: t.readable, exact: true });
  await readable.click();
  const originalSize = await css('[data-text]', 'font-size');
  await root.getByRole('button', { name: t.increase, exact: true }).click();
  expect(await css('[data-text]', 'font-size')).not.toBe(originalSize);
  await root.getByRole('button', { name: t.decrease, exact: true }).click();
  expect(await css('[data-text]', 'font-size')).toBe(originalSize);
  await root.getByRole('button', { name: t.decrease, exact: true }).click();
  expect(await css('[data-text]', 'font-size')).not.toBe(originalSize);
  await root.getByRole('button', { name: t.textReset, exact: true }).click();
  expect(await css('[data-text]', 'font-size')).toBe(originalSize);
  await expect(readable).toHaveAttribute('aria-pressed', 'true');
  await root.locator('.reset').click();
  await root.locator('.close').click();
  await page.locator('[data-cart]').click();
  await expect(page.locator('[data-count]')).toHaveText('Cart: 1');
});
