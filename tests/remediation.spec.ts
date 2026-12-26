// SPDX-License-Identifier: MPL-2.0
import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { translations } from '../src/i18n.ts';
const css = (page: Page, selector: string, property: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((node, key) => getComputedStyle(node).getPropertyValue(key), property);
async function ready(page: Page, path = '/lab/remediation.html') {
  await page.goto(path);
  await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('ready');
}
const cases = [
  ['sepia', 'Sepia', '.hero-image', 'filter', 'sepia(0.65)'],
  ['invert', 'Invert colors', '[data-text]', 'color', 'rgb(219, 196, 202)'],
  ['blackYellow', 'Black & yellow', '[data-text]', 'background-color', 'rgb(0, 0, 0)'],
  ['blackCursor', 'Black cursor', '[data-text]', 'cursor', 'cursor-black.svg'],
] as const;
for (const [flag, name, selector, property, effect] of cases)
  test(`new preference actual effect, persistence, reversal and lifecycle: ${flag}`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await ready(page);
    const root = page.locator('[data-aw-root]');
    const original = await css(page, selector, property);
    const textStyle = await page.locator('[data-text]').getAttribute('style');
    const image = page.locator('.hero-image');
    const originalFilter = await css(page, '.hero-image', 'filter');
    // Compare opaque media pixels, excluding rounded transparent corners which show the page background.
    const mediaPixels = async () => {
      const png = await image.screenshot(),
        dimensions = await sharp(png).metadata();
      const pixels = await sharp(png)
        .extract({
          left: Math.floor(dimensions.width! / 2) - 24,
          top: Math.floor(dimensions.height! / 2) - 24,
          width: 48,
          height: 48,
        })
        .raw()
        .toBuffer();
      return createHash('sha256').update(pixels).digest('hex');
    };
    const imagePixels = flag === 'invert' ? await mediaPixels() : undefined;
    const backgroundText = await css(page, '[data-image-text]', 'color');
    const widgetColor = await css(page, '[data-aw-root] .launcher', 'background-color');
    const frameColor = await page
      .frameLocator('iframe')
      .locator('body')
      .evaluate((node) => getComputedStyle(node).backgroundColor);
    const toggle = async () => {
      await root.locator('.launcher').click();
      await root.getByRole('button', { name, exact: true }).focus();
      await page.keyboard.press('Space');
    };
    await toggle();
    await page.mouse.move(0, 0);
    expect(await css(page, selector, property)).toContain(effect);
    expect(await css(page, '[data-aw-root] .launcher', 'background-color')).toBe(widgetColor);
    expect(
      await page
        .frameLocator('iframe')
        .locator('body')
        .evaluate((node) => getComputedStyle(node).backgroundColor),
    ).toBe(frameColor);
    if (flag === 'invert') {
      await root.locator('.close').click();
      expect(await mediaPixels()).toBe(imagePixels);
      expect(await css(page, '.hero-image', 'filter')).toBe(originalFilter);
      expect(await css(page, '[data-image-text]', 'color')).toBe(backgroundText);
      await page.locator('[data-add]').click();
      await expect.poll(() => css(page, '[data-dynamic] p', 'color')).toBe('rgb(219, 196, 202)');
      await root.locator('.launcher').click();
    }
    await root.getByRole('button', { name, exact: true }).click();
    expect(await css(page, selector, property)).toBe(original);
    await root.getByRole('button', { name, exact: true }).click();
    await page.reload();
    await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('ready');
    expect(await css(page, selector, property)).toContain(effect);
    await root.locator('.launcher').click();
    await expect(root.getByRole('button', { name, exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await page.evaluate(() => window.AccessibilityWidget?.destroy());
    await expect(root).toHaveCount(0);
    expect(await css(page, selector, property)).toBe(original);
    expect(await page.locator('[data-text]').getAttribute('style')).toBe(textStyle);
    await page.evaluate(() => window.AccessibilityWidget?.init());
    await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('ready');
    expect(await css(page, selector, property)).toContain(effect);
    await root.locator('.launcher').click();
    await root.locator('.reset').click();
    expect(await css(page, selector, property)).toBe(original);
    expect(await page.locator('[data-text]').getAttribute('style')).toBe(textStyle);
    expect(await page.evaluate(() => localStorage.getItem('aw:prefs:v1:local'))).toBeNull();
    await root.locator('.close').click();
    await page.locator('[data-cart]').click();
    await expect(page.locator('[data-count]')).toHaveText('Cart: 1');
    expect(errors).toEqual([]);
  });
test('color and cursor exclusivity, media combinations and host actions remain usable', async ({
  page,
}) => {
  await ready(page);
  const root = page.locator('[data-aw-root]');
  const click = (name: string) => root.getByRole('button', { name, exact: true }).click();
  await root.locator('.launcher').click();
  for (const name of ['High contrast', 'Invert colors', 'Black & yellow']) {
    await click(name);
    for (const other of ['High contrast', 'Invert colors', 'Black & yellow'])
      await expect(root.getByRole('button', { name: other, exact: true })).toHaveAttribute(
        'aria-pressed',
        String(other === name),
      );
  }
  await click('Grayscale');
  await click('Sepia');
  expect(await css(page, '.hero-image', 'filter')).toBe('grayscale(1) sepia(0.65)');
  expect(await css(page, '[data-text]', 'color')).toBe('rgb(255, 235, 59)');
  expect(await css(page, '#search', 'background-color')).toBe('rgb(0, 0, 0)');
  await click('Large cursor');
  await click('Black cursor');
  await expect(root.getByRole('button', { name: 'Large cursor', exact: true })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await click('Readable font');
  await click('Increase text size');
  expect(await css(page, '[data-text]', 'font-size')).toBe('18px');
  await root.locator('.close').click();
  await page.locator('#search').fill('vase');
  await page.locator('#search').focus();
  await page.keyboard.press('Tab');
  expect(await css(page, '#form button', 'outline-color')).toBe('rgb(0, 255, 255)');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-result]')).toHaveText('Found: vase');
  await page.locator('[data-dropdown]').click();
  await expect(page.locator('[data-menu]')).toBeVisible();
  await page.locator('[data-modal]').click();
  await expect(page.locator('dialog')).toBeVisible();
  await page.locator('[data-close]').click();
  await expect(page.locator('dialog')).not.toBeVisible();
  await page.locator('[data-cart]').click();
  await expect(page.locator('[data-count]')).toHaveText('Cart: 1');
  await page.evaluate(() => window.scrollTo(0, 600));
  expect((await page.locator('.site-header').boundingBox())!.y).toBe(0);
  const cart = (await page.locator('[data-cart]').boundingBox())!;
  expect(cart.y + cart.height).toBeLessThanOrEqual(900);
  await root.locator('.launcher').click();
  await root.locator('.reset').click();
  await expect(page.locator('html')).not.toHaveAttribute('data-aw-preferences');
});
test('inversion and text scaling restore author styles and preserve host writes', async ({
  page,
}) => {
  await ready(page);
  const root = page.locator('[data-aw-root]');
  await root.locator('.launcher').click();
  await root.getByRole('button', { name: 'Invert colors', exact: true }).click();
  await root.getByRole('button', { name: 'Increase text size', exact: true }).click();
  await root.getByRole('button', { name: 'Invert colors', exact: true }).click();
  await root.getByRole('button', { name: 'Reset text size', exact: true }).click();
  expect(await page.locator('[data-text]').getAttribute('style')).toBeNull();
  await root.getByRole('button', { name: 'Invert colors', exact: true }).click();
  await page
    .locator('[data-text]')
    .evaluate((node) => node.style.setProperty('color', 'rgb(70, 80, 90)', 'important'));
  await root.locator('.reset').click();
  expect(await css(page, '[data-text]', 'color')).toBe('rgb(70, 80, 90)');
});
for (const language of ['he', 'en'] as const)
  for (const width of [320, 390])
    test(`grouped mobile controls stay reachable with real scrolling: ${language} ${width}`, async ({
      browser,
    }, info) => {
      const touch = browser.browserType().name() !== 'firefox';
      const context = await browser.newContext({
        viewport: { width, height: 844 },
        isMobile: touch,
        hasTouch: touch,
      });
      const page = await context.newPage();
      await ready(page);
      await page.evaluate((lang) => (document.documentElement.lang = lang), language);
      const root = page.locator('[data-aw-root]'),
        t = translations[language];
      if (touch) await root.locator('.launcher').tap();
      else await root.locator('.launcher').click();
      const panel = root.locator('.panel');
      await expect(panel).toHaveAttribute('dir', language === 'he' ? 'rtl' : 'ltr');
      await expect(root.locator('.preference-group')).toHaveCount(5);
      const box = (await panel.boundingBox())!;
      expect(box.width).toBeLessThanOrEqual(width);
      expect(box.height).toBeLessThan(844);
      expect(await panel.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
      for (const name of [t.sepia, t.invert, t.blackYellow, t.blackCursor]) {
        const tile = root.getByRole('button', { name, exact: true });
        await tile.scrollIntoViewIfNeeded();
        expect((await tile.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        if (touch) await tile.tap();
        else await tile.click();
        await expect(tile).toHaveAttribute('aria-pressed', 'true');
      }
      await expect(root.locator('.close')).toBeVisible();
      await expect(root.locator('.reset')).toBeVisible();
      await expect(root.locator('.statement-link')).toHaveCount(0);
      await root.locator('.reset').focus();
      await page.keyboard.press('Enter');
      await expect(page.locator('html')).not.toHaveAttribute('data-aw-preferences');
      await expect(root.locator('.reset')).toBeFocused();
      const result = await new AxeBuilder({ page })
        .include('[data-aw-root]')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'])
        .analyze();
      expect(result.violations).toEqual([]);
      await info.attach('grouped-panel-review', {
        body: await panel.screenshot(),
        contentType: 'image/png',
      });
      await expect(root.locator('article,.back')).toHaveCount(0);
      await root.locator('.close').focus();
      await page.keyboard.press('Enter');
      await expect(panel).not.toBeVisible();
      await expect(root.locator('.launcher')).toBeFocused();
      await context.close();
    });
for (const width of [320, 390, 1280])
  test(`CSS whole-page zoom safety evidence, omitted public control: ${width}`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 844 });
    await page.setContent(
      '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0} header{position:fixed;top:0;left:0;width:100vw;display:flex;justify-content:space-between} .sticky{position:sticky;top:0;width:100vw} main{padding-top:80px} button{min-width:90px;min-height:44px} @media(max-width:400px){nav{display:none}}</style></head><body><header><strong>Logo</strong><nav>Desktop navigation</nav><button>Cart</button></header><main><div class="sticky">Sticky content</div><label>Search<input></label><p>Author text</p></main></body></html>',
    );
    const collect = () =>
      page.evaluate(() => ({
        viewport: innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        headerWidth: document.querySelector('header')!.getBoundingClientRect().width,
        cartRight: document.querySelector('button')!.getBoundingClientRect().right,
        mediaWidth: matchMedia('(max-width:400px)').matches,
      }));
    const before = await collect();
    await page.evaluate(() => document.body.style.setProperty('zoom', '1.5'));
    const scaled = await collect();
    expect(scaled.headerWidth).toBeGreaterThan(width * 1.4);
    expect(scaled.cartRight).toBeGreaterThan(width);
    expect(scaled.mediaWidth).toBe(before.mediaWidth);
    await page.evaluate(() => document.body.style.removeProperty('zoom'));
    expect(await collect()).toEqual(before);
    await info.attach('page-zoom-safety-probe', {
      body: JSON.stringify({ before, scaled, restored: await collect() }),
      contentType: 'application/json',
    });
    await ready(page);
    await page.locator('[data-aw-root] .launcher').click();
    await expect(
      page.locator('[data-aw-root]').getByRole('button', {
        name: /Page zoom|הגדלת תצוגה|Screen reader mode|Keyboard navigation/i,
      }),
    ).toHaveCount(0);
  });
