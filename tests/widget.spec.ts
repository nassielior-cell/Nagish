// SPDX-License-Identifier: MPL-2.0
import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';
const selectedVersion = JSON.parse(readFileSync('package.json', 'utf8')).version;
const fixtures = ['plain', 'shopify', 'wordpress', 'styled', 'dynamic', 'modal', 'rtl'];
async function ready(page: Page, path = '/lab/plain.html') {
  await page.goto(path);
  await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('ready');
  await expect(page.locator('[data-aw-root] .launcher')).toBeVisible();
}
async function open(page: Page) {
  await page.locator('[data-aw-root] .launcher').click();
  await expect(page.getByRole('dialog').filter({ has: page.locator('#aw-title') })).toBeVisible();
}
const panel = (page: Page) => page.locator('[data-aw-root] .panel');
const css = (page: Page, selector: string, property: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((node, p) => getComputedStyle(node).getPropertyValue(p), property);
for (const fixture of fixtures)
  test(`loader and host interactions: ${fixture}`, async ({ page }) => {
    const errors: string[] = [];
    const failedRequests: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('requestfailed', (request) =>
      failedRequests.push(`${request.url()}: ${request.failure()?.errorText}`),
    );
    await ready(page, `/lab/${fixture}.html`);
    expect(failedRequests).toEqual([]);
    await open(page);
    await page.locator('[data-aw-root] .close').click();
    await expect(panel(page)).toBeHidden();
    await page.locator('[data-cart]').click();
    await expect(page.locator('[data-count]')).toHaveText('Cart: 1');
    expect(errors).toEqual([]);
  });
test('duplicate loader has one instance; destroy/reinitialize cleans effects', async ({ page }) => {
  await ready(page);
  await open(page);
  await page.getByRole('button', { name: 'Emphasize links', exact: true }).click();
  await page.addScriptTag({ url: '/widget/loader.js' });
  await expect(page.locator('[data-aw-root]')).toHaveCount(1);
  await page.evaluate(() => window.AccessibilityWidget?.destroy());
  await expect(page.locator('[data-aw-root]')).toHaveCount(0);
  expect(await css(page, 'main a', 'outline-style')).toBe('none');
  await page.evaluate(() => window.AccessibilityWidget?.init());
  await expect(page.locator('[data-aw-root]')).toHaveCount(1);
  expect(await css(page, 'main a', 'outline-style')).toBe('solid');
});
test('keyboard opening, focus indication, Escape, restoration and no trap', async ({ page }) => {
  await ready(page);
  const launcher = page.locator('[data-aw-root] .launcher');
  await launcher.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-aw-root] .close')).toBeFocused();
  expect(await css(page, '[data-aw-root] .close', 'outline-style')).toBe('solid');
  await page.keyboard.press('Tab');
  await expect(page.locator('[data-aw-root] select')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(panel(page)).toBeHidden();
  await expect(launcher).toBeFocused();
  await page.keyboard.press('Enter');
  await page.locator('[data-aw-root] .reset').focus();
  await page.keyboard.press('Tab');
  await expect(panel(page)).toBeHidden();
  await page.locator('[data-cart]').focus();
  await page.evaluate(() => window.AccessibilityWidget?.open());
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-cart]')).toBeFocused();
});
test('language switching updates direction and names while retaining focus and preferences', async ({
  page,
}) => {
  await ready(page);
  await open(page);
  await page.getByRole('button', { name: 'Readable font', exact: true }).click();
  await page.locator('[data-aw-root] select').selectOption('he');
  await expect(panel(page)).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('button', { name: 'גופן קריא', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.locator('[data-aw-root] select')).toBeFocused();
  await page.locator('[data-aw-root] select').selectOption('en');
  await expect(panel(page)).toHaveAttribute('dir', 'ltr');
});
test('preferences persist across reload and independent host navigation', async ({ page }) => {
  await ready(page);
  await open(page);
  await page.getByRole('button', { name: 'Text spacing', exact: true }).click();
  await page.getByRole('button', { name: 'Increase text size', exact: true }).click();
  await page.reload();
  await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('ready');
  expect(Number.parseFloat(await css(page, '[data-text]', 'line-height'))).toBeCloseTo(29.7, 2);
  expect(await css(page, '[data-text]', 'font-size')).toBe('18px');
  await ready(page, '/lab/wordpress.html');
  await open(page);
  await expect(page.getByRole('button', { name: 'Text spacing', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});
const adaptations = [
  ['Readable font', '[data-text]', 'font-family', 'Arial'],
  ['High contrast', '[data-text]', 'background-color', 'rgb(17, 24, 39)'],
  ['Grayscale', '.hero-image', 'filter', 'grayscale(1)'],
  ['Emphasize links', 'main a', 'outline-style', 'solid'],
  ['Emphasize headings', 'h1', 'outline-style', 'solid'],
  ['Text spacing', '[data-text]', 'letter-spacing', '1.92px'],
  ['Reduce motion', '.ticker', 'animation-play-state', 'paused'],
  ['Large cursor', '[data-text]', 'cursor', 'cursor.svg'],
] as const;
for (const [name, selector, property, value] of adaptations)
  test(`adaptation is effective and reversible: ${name}`, async ({ page }) => {
    await ready(page);
    const original = await css(page, selector, property);
    await open(page);
    await page.getByRole('button', { name, exact: true }).click();
    expect(await css(page, selector, property)).toContain(value);
    await page.getByRole('button', { name, exact: true }).click();
    expect(await css(page, selector, property)).toBe(original);
  });
test('enhanced host keyboard focus is effective and reversible', async ({ page }) => {
  await ready(page);
  await open(page);
  await page.getByRole('button', { name: 'Stronger focus', exact: true }).click();
  await page.locator('[data-aw-root] .close').click();
  await page.locator('.site-header a').last().focus();
  await page.keyboard.press('Tab');
  await expect(page.locator('[data-cart]')).toBeFocused();
  expect(await css(page, '[data-cart]', 'outline-width')).toBe('3px');
  expect(await css(page, '[data-cart]', 'box-shadow')).toContain('6px');
  await page.evaluate(() => window.AccessibilityWidget?.destroy());
  expect(await css(page, '[data-cart]', 'box-shadow')).toBe('none');
});
test('text scaling decreases/increases without compounding and restores original inline values', async ({
  page,
}) => {
  await ready(page);
  await page.locator('[data-text]').evaluate((node) => {
    node.style.setProperty('font-size', '20px', 'important');
    const span = document.createElement('span');
    span.textContent = ' nested text';
    node.append(span);
  });
  await open(page);
  await page.getByRole('button', { name: 'Increase text size', exact: true }).click();
  expect(await css(page, '[data-text]', 'font-size')).toBe('22.5px');
  expect(await css(page, '[data-text] span', 'font-size')).toBe('22.5px');
  await page.getByRole('button', { name: 'Reset text size', exact: true }).click();
  expect(await css(page, '[data-text]', 'font-size')).toBe('20px');
  await page.getByRole('button', { name: 'Decrease text size', exact: true }).click();
  expect(await css(page, '[data-text]', 'font-size')).toBe('17.5px');
  await page.getByRole('button', { name: 'Reset all preferences', exact: true }).click();
  expect(await page.locator('[data-text]').getAttribute('style')).toBe(
    'font-size: 20px !important;',
  );
});
test('all simultaneous adaptations reset without semantic or event mutations', async ({ page }) => {
  await ready(page);
  const before = await page.locator('main').evaluate((node) => node.outerHTML);
  await open(page);
  for (const tile of await page.locator('[data-aw-root] .tile').all()) await tile.click();
  await page.getByRole('button', { name: 'Increase text size', exact: true }).click();
  expect(await css(page, '[data-text]', 'font-size')).toBe('18px');
  await page.getByRole('button', { name: 'Reset all preferences', exact: true }).click();
  expect(await page.locator('main').evaluate((node) => node.outerHTML)).toBe(before);
  expect(await page.evaluate(() => localStorage.getItem('aw:prefs:v1:local'))).toBeNull();
  expect(await page.locator('html').getAttribute('data-aw-preferences')).toBeNull();
  await page.locator('[data-aw-root] .close').click();
  await page.locator('[data-cart]').click();
  await expect(page.locator('[data-count]')).toHaveText('Cart: 1');
});
test('dynamic subtrees are adapted exactly once', async ({ page }) => {
  await ready(page, '/lab/dynamic.html');
  await open(page);
  await page.getByRole('button', { name: 'Increase text size', exact: true }).click();
  await page.getByRole('button', { name: 'High contrast', exact: true }).click();
  await page.locator('[data-aw-root] .close').click();
  await page.getByRole('button', { name: 'Add dynamic content', exact: true }).click();
  await expect
    .poll(() => css(page, '[data-dynamic] article:last-child p', 'font-size'))
    .toBe('18px');
  expect(await css(page, '[data-dynamic] article:last-child p', 'background-color')).toBe(
    'rgb(17, 24, 39)',
  );
  await page.locator('[data-text]').evaluate((node) => {
    const span = document.createElement('span');
    span.textContent = 'Late inherited text';
    node.append(span);
  });
  await expect.poll(() => css(page, '[data-text] span', 'font-size')).toBe('18px');
});
test('React client routes and browser history retain working preferences and host state', async ({
  page,
}) => {
  await ready(page, '/lab/spa.html');
  await open(page);
  await page.getByRole('button', { name: 'Increase text size', exact: true }).click();
  await page.getByRole('button', { name: 'Emphasize headings', exact: true }).click();
  await page.locator('[data-aw-root] .close').click();
  await page.getByRole('button', { name: 'Change route', exact: true }).click();
  await expect(page.locator('h1')).toHaveText('A considered little vase.');
  await expect.poll(() => css(page, '[data-spa-text]', 'font-size')).toBe('18px');
  expect(await css(page, 'h1', 'outline-style')).toBe('solid');
  await page.getByRole('button', { name: 'Add to cart', exact: true }).click();
  await expect(page.locator('main [role=status]')).toHaveText('Cart: 1');
  await page.goBack();
  await expect(page.locator('h1')).toHaveText('Objects for slow living.');
});
test('host modal and dropdown keep their own focus and Escape behavior', async ({ page }) => {
  await ready(page, '/lab/modal.html');
  await open(page);
  await page.getByRole('button', { name: 'Open host modal', exact: true }).click();
  await expect(panel(page)).toBeHidden();
  await expect(page.locator('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog')).toBeHidden();
  await page.getByRole('button', { name: 'Host dropdown', exact: true }).click();
  await expect(page.locator('[data-menu]')).toBeVisible();
});
for (const language of ['en', 'he'])
  test(`axe widget settings/statement: ${language}`, async ({ page }, testInfo) => {
    await ready(page, language === 'he' ? '/lab/rtl.html' : '/lab/styled.html');
    await open(page);
    const results = [];
    for (const state of ['settings', 'reset']) {
      if (state === 'reset') await page.locator('[data-aw-root] .reset').click();
      const result = await new AxeBuilder({ page })
        .include('[data-aw-root]')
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
      expect(result.violations).toEqual([]);
      results.push({
        state,
        passes: result.passes.length,
        incomplete: result.incomplete.map((rule) => rule.id),
        violations: result.violations.length,
      });
    }
    await testInfo.attach(`axe-${language}`, {
      body: JSON.stringify(results, null, 2),
      contentType: 'application/json',
    });
  });
test('loader asset failure, retry and attribute failure leave host operational', async ({
  page,
}) => {
  await page.route('**/widget.js', (route) => route.abort());
  await page.goto('/lab/plain.html');
  await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('failed');
  await expect(page.locator('[data-aw-root]')).toHaveCount(0);
  await page.locator('[data-cart]').click();
  await expect(page.locator('[data-count]')).toHaveText('Cart: 1');
  await page.unroute('**/widget.js');
  await page.evaluate(() => window.AccessibilityWidget?.init());
  await expect(page.locator('[data-aw-root]')).toHaveCount(1);
  await page.route('**/plain.html', async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: (await response.text()).replace('data-aw-language="auto"', 'data-aw-color="malicious"'),
    });
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('failed');
  await page.locator('[data-cart]').click();
  await expect(page.locator('[data-count]')).toHaveText('Cart: 1');
});
test('runtime initialization error fails open and can recover', async ({ page }) => {
  await page.addInitScript(() => {
    window.__AW_RUNTIME__ = {
      mount: () => {
        throw new Error('Injected initialization failure');
      },
    };
  });
  await page.goto('/lab/plain.html');
  await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('failed');
  await expect(page.locator('[data-aw-root]')).toHaveCount(0);
  await page.locator('[data-cart]').click();
  await expect(page.locator('[data-count]')).toHaveText('Cart: 1');
  await page.evaluate(() => {
    delete window.__AW_RUNTIME__;
  });
  await page.evaluate(() => window.AccessibilityWidget?.init());
  await expect(page.locator('[data-aw-root]')).toHaveCount(1);
});
test('corrupt/invalid preferences cannot inject behavior', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('aw:prefs:v1:local'))
      localStorage.setItem(
        'aw:prefs:v1:local',
        JSON.stringify({ textSize: 999, contrast: 'yes', links: true, script: 'evil' }),
      );
  });
  await ready(page);
  await open(page);
  await expect(page.getByRole('button', { name: 'High contrast', exact: true })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await expect(page.getByRole('button', { name: 'Emphasize links', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(await css(page, '[data-text]', 'font-size')).toBe('16px');
  await page.evaluate(() => {
    localStorage.setItem('aw:prefs:v1:local', '{bad');
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('ready');
  expect(await css(page, 'main a', 'outline-style')).toBe('none');
});
test('malformed config and extreme strings render safely; no invented conformance', async ({
  page,
}) => {
  await ready(page);
  await open(page);
  await expect(page.locator('[data-aw-root] .statement-link')).toHaveCount(0);
  await expect(page.locator('[data-aw-root] article')).toHaveCount(0);
  await expect(panel(page)).not.toContainText('Information unavailable');
  await expect(page.locator('[data-aw-root] article img')).toHaveCount(0);
  await expect(page.locator('[data-aw-root] article script')).toHaveCount(0);
  expect(await panel(page).evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
});
test('missing config defaults and left placement with offset are usable', async ({ page }) => {
  await page.route('**/plain.html', async (route) => {
    const response = await route.fetch();
    const html = (await response.text()).replace(
      'data-aw-language="auto"',
      'data-aw-language="auto" data-aw-position="left" data-aw-offset="100"',
    );
    await route.fulfill({ response, body: html });
  });
  await ready(page);
  const box = await page.locator('[data-aw-root] .launcher').boundingBox();
  expect(box?.x).toBeLessThan(40);
  await open(page);
  expect((await panel(page).boundingBox())?.y).toBeGreaterThan(0);
  await expect(page.locator('[data-aw-root] .statement-link')).toHaveCount(0);
  await expect(panel(page)).not.toContainText('Information unavailable');
});
test('strict CSP supports all controls without violations', async ({ page }) => {
  await page.addInitScript(() => {
    const violations: string[] = [];
    Object.assign(window, { cspViolations: violations });
    document.addEventListener('securitypolicyviolation', (event) =>
      violations.push(event.violatedDirective),
    );
  });
  await ready(page);
  await open(page);
  for (const tile of await page.locator('[data-aw-root] .tile').all()) await tile.click();
  await page.getByRole('button', { name: 'Increase text size', exact: true }).click();
  expect(await page.evaluate(() => Reflect.get(window, 'cspViolations'))).toEqual([]);
});
for (const width of [320, 390, 768])
  test(`responsive touch targets and reflow: ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 720 });
    await ready(page);
    await open(page);
    const box = await panel(page).boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(width);
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(await panel(page).evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
    for (const control of await page.locator('[data-aw-root] button,[data-aw-root] select').all()) {
      const b = await control.boundingBox();
      if (b) {
        expect(b.height).toBeGreaterThanOrEqual(44);
        expect(b.width).toBeGreaterThanOrEqual(44);
      }
    }
    await page
      .getByRole('button', { name: 'Reset all preferences', exact: true })
      .scrollIntoViewIfNeeded();
    await expect(
      page.getByRole('button', { name: 'Reset all preferences', exact: true }),
    ).toBeInViewport();
  });
test('reduced-motion preference and system forced colors keep controls usable', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ready(page);
  await open(page);
  expect(await css(page, '[data-aw-root] .tile', 'transition-duration')).toBe('0s');
  await page.emulateMedia({ forcedColors: 'active' });
  await page.getByRole('button', { name: 'Readable font', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Readable font', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});
test('host-authored inline changes and opt-out areas survive reset', async ({ page }) => {
  await ready(page);
  await page.locator('.brand').evaluate((node) => node.setAttribute('data-aw-ignore', ''));
  const font = await css(page, '.brand', 'font-size');
  await open(page);
  await page.getByRole('button', { name: 'Increase text size', exact: true }).click();
  expect(await css(page, '.brand', 'font-size')).toBe(font);
  await page.locator('[data-text]').evaluate((node) => node.style.setProperty('font-size', '23px'));
  await page.getByRole('button', { name: 'Reset all preferences', exact: true }).click();
  expect(await css(page, '[data-text]', 'font-size')).toBe('23px');
});
test('idle-loaded assets and measured initial impact', async ({ page, browser }, testInfo) => {
  await ready(page);
  const metrics = await page.evaluate(() => ({
    resources: performance
      .getEntriesByType('resource')
      .filter((entry) => entry.name.includes('/widget/'))
      .map((entry) => ({
        name: new URL(entry.name).pathname,
        start: entry.startTime,
        duration: entry.duration,
        bytes: (entry as PerformanceResourceTiming).decodedBodySize,
      })),
    paint: performance
      .getEntriesByType('paint')
      .map((entry) => ({ name: entry.name, start: entry.startTime })),
    navigation: performance.getEntriesByType('navigation').map((entry) => ({
      domContentLoaded: (entry as PerformanceNavigationTiming).domContentLoadedEventEnd,
    })),
    runtimeDependencies: document.querySelectorAll('[data-aw-root]').length,
  }));
  const assets = metrics.resources.map((entry) => entry.name);
  expect(assets.some((name) => name.includes('axe'))).toBe(false);
  expect(assets).toContain(`/widget/v/${selectedVersion}/widget.js`);
  await testInfo.attach('initial-load-metrics', {
    body: JSON.stringify({ browser: browser.version(), ...metrics }, null, 2),
    contentType: 'application/json',
  });
});
