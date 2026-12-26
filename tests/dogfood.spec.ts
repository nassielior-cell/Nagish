// SPDX-License-Identifier: MPL-2.0
import { test, expect, type Page, type Locator, type Request } from '@playwright/test';
import { pages } from '../site/render.ts';
import { translations } from '../src/i18n.ts';
import { flags, type Flag } from '../src/types.ts';
import { SOURCE } from '../site/model.ts';

const issueURL = 'https://github.com/nassielior-cell/Nagish/issues';
const own = (page: Page) => page.locator('[data-aw-root]');
async function ready(page: Page, path: string) {
  await page.goto(path);
  await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('ready');
  await expect(own(page)).toHaveCount(1);
  await expect(own(page).locator('.launcher')).toBeVisible();
  if (/^\/(he|en)\/$/.test(new URL(page.url()).pathname))
    await expect(page.frameLocator('#preview').locator('[data-aw-root] .launcher')).toBeVisible();
}
function audit(page: Page) {
  const errors: string[] = [],
    external: string[] = [];
  const chooserRequests = new WeakSet<Request>();
  const chooserCancellations: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (
      m.type() === 'error' &&
      !/^Blocked script execution in 'about:(?:blank|srcdoc)' because the document's frame is sandboxed and the 'allow-scripts' permission is not set\.$/.test(
        m.text(),
      )
    )
      errors.push(m.text());
  });
  page.on('request', (r) => {
    if (new URL(r.url()).hostname !== '127.0.0.1') external.push(r.url());
    // The native 404 Home action visits the root chooser before its entry.js redirect.
    // Record only that document's exact loader/stylesheet cancellations; persistent-page
    // assets and all other failed requests remain errors.
    if (
      ['http://127.0.0.1:4173/widget/loader.js', 'http://127.0.0.1:4173/assets/site.css'].includes(
        r.url(),
      ) &&
      r.frame().url() === 'http://127.0.0.1:4173/'
    )
      chooserRequests.add(r);
  });
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`);
  });
  page.on('requestfailed', (r) => {
    if (chooserRequests.has(r) && /ABORT|cancel/i.test(r.failure()?.errorText ?? '')) {
      chooserCancellations.push(r.url() + ' ' + r.failure()?.errorText);
      return;
    }
    // A preview reconfiguration intentionally replaces its two old stylesheet links.
    if (!(
      /\/widget\/v\/[^/]+\/(ui|adaptations)\.css$/.test(r.url()) &&
      /ABORT|cancel/i.test(r.failure()?.errorText ?? '')
    ))
      errors.push(`${r.url()} ${r.failure()?.errorText}`);
  });
  return () => {
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
    return chooserCancellations;
  };
}
async function css(node: Locator, property: string) {
  return node.evaluate((n, p) => getComputedStyle(n).getPropertyValue(p), property);
}
async function clearOfLauncher(page: Page, target: Locator) {
  // Wait for a stable element and the browser's completed scroll before measuring it.
  // A one-shot DOM scroll after Copy can leave WebKit's mobile viewport at the old position.
  await target.scrollIntoViewIfNeeded();
  await target.evaluate((n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await expect(target).toBeVisible();
  await expect(target).toBeInViewport();
  const a = (await target.boundingBox())!,
    b = (await own(page).locator('.launcher').boundingBox())!;
  expect(
    a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y,
    `Launcher overlaps ${(await target.getAttribute('id')) ?? (await target.textContent())}`,
  ).toBe(true);
}

for (const language of ['he', 'en'] as const) {
  test(`self-installed stable widget and real help across all public routes: ${language}`, async ({
    page,
  }) => {
    test.setTimeout(90000);
    const check = audit(page);
    for (const path of pages) {
      await ready(page, `/${language}/${path ? path + '/' : ''}`);
      const root = own(page);
      await expect(page.locator('script[src="/widget/loader.js"]')).toHaveCount(1);
      await expect(root).toHaveAttribute('lang', language);
      await expect(root).toHaveAttribute('dir', language === 'he' ? 'rtl' : 'ltr');
      await expect(root.locator('.launcher')).toHaveAccessibleName(translations[language].launcher);
      await expect(root.locator('.launcher')).toHaveCSS('background-color', 'rgb(103, 212, 237)');
      await expect(page.locator('#help-contact')).toHaveAttribute('href', issueURL);
      await expect(page.locator('a[href^="mailto:"]')).toHaveCount(0);
      await expect(page.locator('.public-help')).toContainText(
        language === 'he' ? 'ללא זמן מענה מובטח' : 'without a guaranteed response time',
      );
      const ids = await page
        .locator('body')
        .evaluate((n) => Array.from(n.querySelectorAll('[id]')).map((e) => e.id));
      expect(new Set(ids).size).toBe(ids.length);
      await root.locator('.launcher').click();
      await expect(root.locator('.tile')).toHaveCount(flags.length);
      await expect(page.locator('script[src="/widget/loader.js"]')).toHaveAttribute(
        'data-aw-statement-url',
        `/${language}/accessibility/`,
      );
      await root.locator('.close').click();
      if (!path) {
        await expect(page.frameLocator('#preview').locator('[data-aw-root]')).toHaveCount(1);
        await page.locator('#statement-none').check();
        await page.locator('#statement-acknowledgement').check();
        await expect(page.locator('#installation-code')).toHaveValue(
          /data-aw-position="left".*data-aw-offset="24"/s,
        );
      }
      if (path === 'accessibility')
        await expect(page.locator('#help-contact')).toHaveAttribute('href', issueURL);
    }
    await own(page).locator('.launcher').click();
    await own(page).locator('.statement-link').click();
    await expect(page).toHaveURL(new RegExp(`/${language}/accessibility/$`));
    await expect(page.locator('#help-contact')).toHaveAttribute('href', issueURL);
    await expect(own(page).locator('.launcher')).toBeVisible();
    check();
  });

  test(`static public help works without JavaScript: ${language}`, async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    for (const path of ['', 'guides/', 'faq/', 'accessibility/']) {
      await page.goto(`http://127.0.0.1:4173/${language}/${path}`);
      const link = page.locator('#help-contact');
      await link.scrollIntoViewIfNeeded();
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute('href', issueURL);
      await link.focus();
      await expect(link).toBeFocused();
    }
    await context.close();
  });

  test(`every preference visibly changes and restores our actual site: ${language}`, async ({
    page,
  }, info) => {
    test.setTimeout(90000);
    const check = audit(page);
    await ready(page, `/${language}/`);
    await page.locator('#statement-none').check();
    await page.locator('#statement-acknowledgement').check();
    const root = own(page),
      t = translations[language];
    const probes: Record<Flag, [string, string, string]> = {
      readable: ['h1', 'font-family', 'Arial'],
      contrast: ['h1', 'background-color', 'rgb(17, 24, 39)'],
      grayscale: ['.home-support img', 'filter', 'grayscale(1)'],
      links: ['.hero a', 'outline-width', '2px'],
      headings: ['h1', 'outline-width', '2px'],
      focus: ['#copy-code', 'box-shadow', '6px'],
      motion: ['.hero a', 'transition-duration', '0s'],
      spacing: ['h1', 'word-spacing', '12.16px'],
      cursor: ['h1', 'cursor', '/cursor.svg'],
      sepia: ['.home-support img', 'filter', 'sepia(0.65)'],
      invert: ['h1', 'color', 'rgb(233, 197, 185)'],
      blackYellow: ['h1', 'color', 'rgb(255, 235, 59)'],
      blackCursor: ['h1', 'cursor', '/cursor-black.svg'],
    };
    const evidence = [];
    for (const flag of flags) {
      const [selector, property, expected] = probes[flag],
        host = page.locator(selector).first();
      if (flag === 'focus') {
        await page.locator('#installation-code').focus();
        await page.keyboard.press('Tab');
        await expect(host).toBeFocused();
      }
      const before = await css(host, property);
      await root.locator('.launcher').click();
      const tile = root.getByRole('button', { name: t[flag], exact: true });
      await tile.click();
      if (flag === 'focus') {
        await root.locator('.close').click();
        await page.locator('#installation-code').focus();
        await page.keyboard.press('Tab');
        await expect(host).toBeFocused();
      }
      if (flag === 'spacing') {
        const size = Number.parseFloat(await css(host, 'font-size'));
        await expect
          .poll(async () => Number.parseFloat(await css(host, property)))
          .toBeCloseTo(size * 0.16, 3);
      } else await expect.poll(() => css(host, property)).toContain(expected);
      const active = await css(host, property);
      expect(active).not.toBe(before);
      if (flag === 'focus') await root.locator('.launcher').click();
      await tile.click();
      await root.locator('.close').click();
      if (flag === 'focus') {
        await page.locator('#installation-code').focus();
        await page.keyboard.press('Tab');
        await expect(host).toBeFocused();
      }
      await expect.poll(() => css(host, property)).toBe(before);
      evidence.push({ flag, selector, property, before, active, restored: true });
    }
    const text = page.locator('.hero .lead'),
      original = await css(text, 'font-size');
    await root.locator('.launcher').click();
    for (const name of [t.increase, t.decrease]) {
      await root.getByRole('button', { name, exact: true }).click();
      expect(await css(text, 'font-size')).not.toBe(original);
      await root.getByRole('button', { name: t.textReset, exact: true }).click();
      await expect(text).toHaveCSS('font-size', original);
    }
    for (const flag of [
      'grayscale',
      'sepia',
      'readable',
      'spacing',
      'links',
      'headings',
      'motion',
    ] as const)
      await root.getByRole('button', { name: t[flag], exact: true }).click();
    await expect(page.locator('.home-support img')).toHaveCSS('filter', 'grayscale(1) sepia(0.65)');
    for (const flag of ['contrast', 'invert', 'blackYellow'] as const) {
      await root.getByRole('button', { name: t[flag], exact: true }).click();
      for (const other of ['contrast', 'invert', 'blackYellow'] as const)
        await expect(root.getByRole('button', { name: t[other], exact: true })).toHaveAttribute(
          'aria-pressed',
          String(other === flag),
        );
    }
    for (const flag of ['cursor', 'blackCursor'] as const)
      await root.getByRole('button', { name: t[flag], exact: true }).click();
    await expect(root.getByRole('button', { name: t.cursor, exact: true })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    await root.getByRole('button', { name: t.increase, exact: true }).click();
    await root.locator('.reset').click();
    await expect(page.locator('html')).not.toHaveAttribute('data-aw-preferences', /.+/);
    await expect(text).toHaveCSS('font-size', original);
    for (const [flag, [selector, property]] of Object.entries(probes)) {
      if (flag !== 'focus')
        await expect
          .poll(() => css(page.locator(selector).first(), property))
          .toBe(evidence.find((e) => e.flag === flag)!.before);
    }
    expect(await page.evaluate(() => localStorage.getItem('aw:prefs:v1:local'))).toBeNull();
    await info.attach('own-site-visible-effects', {
      body: JSON.stringify(evidence, null, 2),
      contentType: 'application/json',
    });
    check();
  });

  for (const width of [1280, 320, 390])
    test(`own site and preview stay separate; adapted product controls and floating placement: ${language} ${width}`, async ({
      browser,
    }, info) => {
      test.setTimeout(90000);
      const touch = width < 500 && browser.browserType().name() !== 'firefox';
      const context = await browser.newContext({
        viewport: { width, height: 900 },
        isMobile: touch,
        hasTouch: touch,
      });
      const page = await context.newPage();
      const check = audit(page);
      await ready(page, `/${language}/`);
      const root = own(page),
        preview = page.frameLocator('#preview').locator('[data-aw-root]'),
        t = translations[language];
      await page.locator('#statement-none').check();
      await page.locator('#statement-acknowledgement').check();
      const baseline = await page.locator('#installation-code').inputValue();
      expect(
        await page.evaluate(() => {
          const frame = document.querySelector<HTMLIFrameElement>('#preview')!.contentWindow!;
          return (
            !!frame.__AW_RUNTIME__ &&
            !!window.__AW_RUNTIME__ &&
            frame.__AW_RUNTIME__ !== window.__AW_RUNTIME__ &&
            !frame.AccessibilityWidget
          );
        }),
      ).toBe(true);
      const launchY = (await root.locator('.launcher').boundingBox())!.y;
      await clearOfLauncher(page, page.locator('.home-support a'));
      expect((await root.locator('.launcher').boundingBox())!.y).toBeCloseTo(launchY, 1);
      await root.locator('.launcher').focus();
      await page.keyboard.press('Enter');
      await expect(root.locator('.close')).toBeFocused();
      await expect(preview.locator('.panel')).not.toBeVisible();
      for (const flag of [
        'readable',
        'spacing',
        'blackYellow',
        'links',
        'headings',
        'focus',
        'motion',
      ] as const)
        await root.getByRole('button', { name: t[flag], exact: true }).click();
      await root.getByRole('button', { name: t.increase, exact: true }).click();
      await root.locator('.close').click();
      await expect(root.locator('.launcher')).toBeFocused();
      if (touch) {
        await root.locator('.launcher').tap();
        await expect(root.locator('.panel')).toBeVisible();
        await root.locator('.close').tap();
      }
      await expect(page.locator('#installation-code')).toHaveValue(baseline);
      await expect(page.frameLocator('#preview').locator('html')).not.toHaveAttribute(
        'data-aw-preferences',
        /.+/,
      );
      const controls = [
        '#color-picker',
        '#color-hex',
        '#widget-language',
        '#default-language',
        '#position',
        '#offset',
        '#open-preview',
        '#close-preview',
        '#copy-code',
      ];
      for (const selector of controls) await clearOfLauncher(page, page.locator(selector));
      await page.locator('#color-picker').fill('#8bc7b0');
      await expect(page.locator('#color-hex')).toHaveValue('#8bc7b0');
      await page.locator('#color-hex').fill('#a99be8');
      await page.locator('#widget-language').selectOption(language === 'he' ? 'en' : 'he');
      await page.locator('#default-language').selectOption('en');
      await page.locator('#position').selectOption('right');
      await page.locator('#offset').selectOption('72');
      await expect(preview.locator('.launcher')).toHaveCSS('bottom', '72px');
      await expect(preview.locator('.launcher')).toHaveCSS(
        'background-color',
        'rgb(169, 155, 232)',
      );
      await expect(root.locator('.launcher')).toHaveCSS('bottom', '24px');
      await expect(root.locator('.launcher')).toHaveCSS('background-color', 'rgb(103, 212, 237)');
      await page.locator('#open-preview').click();
      await expect(preview.locator('.panel')).toBeVisible();
      await expect(root.locator('.panel')).not.toBeVisible();
      await page.locator('#preview').scrollIntoViewIfNeeded();
      await preview
        .getByRole('button', {
          name: translations[language === 'he' ? 'en' : 'he'].sepia,
          exact: true,
        })
        .click();
      await expect(page.locator('html')).not.toHaveAttribute('data-aw-preferences', /sepia/);
      await root.locator('.launcher').click();
      await expect(root.locator('.panel')).toBeVisible();
      await expect(preview.locator('.panel')).toBeVisible();
      await expect(root.locator('.close')).toBeFocused();
      await root.locator('.close').click();
      await expect(root.locator('.launcher')).toBeFocused();
      await expect(preview.locator('.panel')).toBeVisible();
      await page.locator('#close-preview').click();
      await expect(preview.locator('.panel')).not.toBeVisible();
      await page.evaluate(() =>
        Object.defineProperty(navigator, 'clipboard', {
          configurable: true,
          value: {
            writeText: (value: string) => {
              Reflect.set(window, 'copiedDogfood', value);
              return Promise.resolve();
            },
          },
        }),
      );
      await page.locator('#copy-code').click();
      expect(await page.evaluate(() => Reflect.get(window, 'copiedDogfood'))).toBe(
        await page.locator('#installation-code').inputValue(),
      );
      await clearOfLauncher(page, page.locator('#help-contact'));
      await page.locator('#help-contact').evaluate((n) =>
        n.addEventListener('click', (e) => {
          e.preventDefault();
          Reflect.set(window, 'helpActivated', (e.currentTarget as HTMLAnchorElement).href);
        }),
      );
      await page.locator('#help-contact').focus();
      await page.keyboard.press('Enter');
      expect(await page.evaluate(() => Reflect.get(window, 'helpActivated'))).toBe(issueURL);
      await clearOfLauncher(page, page.locator('.home-support a'));
      await context.route(SOURCE, (r) =>
        r.fulfill({ body: '<title>Verified source destination</title>', contentType: 'text/html' }),
      );
      const opened = context.waitForEvent('page');
      await page.locator('.home-support a').focus();
      await page.keyboard.press('Enter');
      const popup = await opened;
      await expect(popup).toHaveURL(SOURCE);
      await popup.close();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      // Continue with the same persisted adaptations on the other product flows.
      await page.locator('#public-language').click();
      await expect(page.locator('html')).toHaveAttribute('lang', language === 'he' ? 'en' : 'he');
      // Complete the real destination load before the next navigation cancels its styles.
      await expect
        .poll(() => page.evaluate(() => window.AccessibilityWidget?.status))
        .toBe('ready');
      await expect(page.frameLocator('#preview').locator('[data-aw-root] .launcher')).toBeVisible();
      await ready(page, `/${language}/statement/`);
      // Observe the real iframe load from its parent. Firefox's automation navigation
      // event can stall across same-URL srcdoc replacement after an initial frame probe.
      // Read the new rendered frame only after this native load; keep its sandbox intact.
      await page.locator('#statement-preview').evaluate((frame) => {
        Reflect.set(window, 'dogfoodStatementLoaded', false);
        document.addEventListener(
          'load',
          (event) => {
            if (
              event.target instanceof HTMLIFrameElement &&
              event.target.id === 'statement-preview' &&
              event.target !== frame
            )
              Reflect.set(window, 'dogfoodStatementLoaded', true);
          },
          true,
        );
      });
      await page.locator('#organization').fill(language === 'he' ? 'אתר בדיקה' : 'Review website');
      await page.locator('#contact-email').fill('fixture@sample.local');
      await expect
        .poll(() => page.evaluate(() => Reflect.get(window, 'dogfoodStatementLoaded')))
        .toBe(true);
      // Read the rendered document in its main world. Firefox can retain a stale
      // Playwright utility world after same-URL srcdoc navigation even after load.
      // Keep the native sandbox, exact computed padding and actual article assertions.
      const statementFrame = await (await page
        .locator('#statement-preview')
        .elementHandle())!.contentFrame();
      expect(statementFrame).not.toBeNull();
      await expect
        .poll(() =>
          statementFrame!.evaluate(() => ({
            padding: getComputedStyle(document.body).paddingTop,
            organization: document.querySelector('article h1')!.textContent,
          })),
        )
        .toEqual({
          padding: '24px',
          organization:
            language === 'he'
              ? 'טיוטת הצהרת נגישות — אתר בדיקה'
              : 'Accessibility statement draft — Review website',
        });
      await page.evaluate(() =>
        Object.defineProperty(navigator, 'clipboard', {
          configurable: true,
          value: {
            writeText: (value: string) => {
              Reflect.set(window, 'copiedDogfood', value);
              return Promise.resolve();
            },
          },
        }),
      );
      await clearOfLauncher(page, page.locator('#copy-statement'));
      await page.locator('#copy-statement').click();
      expect(await page.evaluate(() => Reflect.get(window, 'copiedDogfood'))).toBe(
        await page.locator('#statement-code').inputValue(),
      );
      await ready(page, `/${language}/guides/`);
      expect(await page.evaluate(() => innerWidth)).toBe(width);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      const checkbox = page.locator('#check-0');
      await clearOfLauncher(page, checkbox);
      if (touch) await checkbox.tap();
      else await checkbox.check();
      await expect(page.locator('#check-0')).toBeChecked();
      await ready(page, `/${language}/faq/`);
      await page.locator('summary').first().click();
      await expect(page.locator('details').first()).toHaveAttribute('open', '');
      for (const selector of ['#public-language', '#help-contact', 'summary'])
        await clearOfLauncher(page, page.locator(selector).first());
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      expect(await page.evaluate(() => innerWidth)).toBe(width);
      await root.locator('.launcher').click();
      await root.locator('.reset').click();
      await root.locator('.close').click();
      expect(await page.evaluate(() => localStorage.getItem('aw:prefs:v1:local'))).toBeNull();
      // Keep functional error auditing free of screenshot CSS injection in WebKit.
      // The independent visual gallery and native browser review capture the same states.
      await info.attach('own-site-reset', {
        body: JSON.stringify({
          language,
          width,
          touch,
          preferencesCleared: true,
          controlsUsable: true,
        }),
        contentType: 'application/json',
      });
      check();
      await context.close();
    });
}

test('recovery page installs the real widget and publishes usable help', async ({ page }, info) => {
  const check = audit(page);
  await ready(page, '/404.html');
  await expect(page.locator('#help-contact')).toHaveAttribute('href', issueURL);
  await expect(own(page)).toHaveAttribute('lang', 'en');
  await own(page).locator('.launcher').click();
  await expect(page.locator('script[src="/widget/loader.js"]')).toHaveAttribute(
    'data-aw-statement-url',
    '/en/accessibility/',
  );
  await own(page).locator('.close').click();
  await page.locator('main a').click();
  await expect(page).toHaveURL(/\/(he|en)\/$/);
  await expect(own(page).locator('.launcher')).toBeVisible();
  await expect(page.frameLocator('#preview').locator('[data-aw-root] .launcher')).toBeVisible();
  await info.attach('recovery-chooser-navigation', {
    body: JSON.stringify({
      recoveredURL: page.url(),
      siteAndPreviewReady: true,
      expectedChooserCancellations: check(),
    }),
    contentType: 'application/json',
  });
});

test('parent and real preview share one immutable runtime transfer on a cold homepage', async ({
  page,
}, info) => {
  await ready(page, '/en/');
  const entries = await page.evaluate(() =>
    [
      ...performance.getEntriesByType('resource'),
      ...document
        .querySelector<HTMLIFrameElement>('#preview')!
        .contentWindow!.performance.getEntriesByType('resource'),
    ]
      .filter((e) => /\/widget\/v\/[^/]+\/widget\.js$/.test(e.name))
      .map((e) => ({
        name: e.name,
        transferSize: (e as PerformanceResourceTiming).transferSize,
        bodySize: (e as PerformanceResourceTiming).encodedBodySize,
      })),
  );
  expect(new Set(entries.map((e) => e.name)).size).toBe(1);
  expect(entries).toHaveLength(2); // One evaluation in each independent Window.
  // WebKit reports 300 bytes for a cached/header-only resource with no body.
  // Count actual runtime body downloads, not the fixed resource-timing header estimate.
  expect(entries.filter((e) => e.transferSize > 300 && e.bodySize > 0)).toHaveLength(1);
  await info.attach('shared-runtime-transfers', {
    body: JSON.stringify(entries, null, 2),
    contentType: 'application/json',
  });
});
