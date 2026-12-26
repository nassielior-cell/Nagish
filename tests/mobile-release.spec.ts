// SPDX-License-Identifier: MPL-2.0
import { test, expect, type Page, type Locator } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { build } from 'esbuild';
import AxeBuilder from '@axe-core/playwright';
import { translations } from '../src/i18n';

async function center(page: Page, target: Locator, touch: boolean) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  const box = await target.boundingBox();
  expect(box).not.toBeNull();
  const x = box!.x + box!.width / 2,
    y = box!.y + box!.height / 2;
  const hit = await target.evaluate(
    (node, point) => {
      const tree = node.getRootNode();
      const hit = (tree instanceof ShadowRoot ? tree : document).elementFromPoint(point.x, point.y);
      return {
        correct: hit === node || node.contains(hit),
        target: node.outerHTML.slice(0, 120),
        hit: hit?.outerHTML.slice(0, 120),
        x: point.x,
        y: point.y,
      };
    },
    { x, y },
  );
  expect(hit.correct, JSON.stringify(hit)).toBe(true);
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
  return { x, y, width: box!.width, height: box!.height };
}
async function purchasePosition(page: Page, y: number) {
  await page.locator('#add').evaluate((n, y) => {
    const b = n.getBoundingClientRect();
    window.scrollBy(0, b.y + b.height / 2 - y);
  }, y);
}

test('prior 0.5.8 purchase-center interception reproduces; compact launcher fixes actual input', async ({
  browser,
  browserName,
}, info) => {
  test.skip(process.env.NAGISH_LEGACY !== '1', 'Requires the optional frozen archive');
  const manifest = JSON.parse(await readFile('dist/site/widget/v/0.5.8/manifest.json', 'utf8'));
  const legacy = await build({
    entryPoints: ['src/loader.ts'],
    bundle: true,
    minify: true,
    format: 'iife',
    write: false,
    define: { __AW_RELEASE__: JSON.stringify(manifest) },
  });
  const evidence = [];
  for (const touch of browserName === 'firefox' ? [false] : [false, true]) {
    const context = await browser.newContext({
      viewport: { width: 320, height: 900 },
      isMobile: touch,
      hasTouch: touch,
    });
    const page = await context.newPage();
    await page.route('**/widget/loader.js', (r) =>
      r.fulfill({ contentType: 'text/javascript', body: legacy.outputFiles[0]!.text }),
    );
    await page.goto('/lab/ecommerce.html');
    const root = page.locator('[data-aw-root]');
    await expect(root.locator('.launcher')).toBeVisible();
    await purchasePosition(page, 850);
    const box = (await page.locator('#add').boundingBox())!;
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2;
    expect(
      await page.evaluate(
        ({ x, y }) => document.elementFromPoint(x, y)?.hasAttribute('data-aw-root'),
        { x, y },
      ),
    ).toBe(true);
    if (touch) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
    await expect(root.locator('.panel')).toBeVisible();
    await expect(page.locator('#items')).toHaveText('Items: 0');
    await page.unroute('**/widget/loader.js');
    await page.reload();
    await expect(root.locator('.launcher')).toBeVisible();
    await purchasePosition(page, 850);
    const point = await center(page, page.locator('#add'), touch);
    await expect(page.locator('#items')).toHaveText('Items: 1');
    await expect(root.locator('.panel')).not.toBeVisible();
    await expect(root.locator('.launcher')).toHaveAccessibleName('Accessibility');
    expect((await root.locator('.launcher').boundingBox())!.width).toBe(52);
    evidence.push({
      input: touch ? 'touch' : 'pointer',
      prior: 'purchase intercepted by Nagish',
      candidate: 'purchase center receives input',
      point,
    });
    await context.close();
  }
  await info.attach('mobile-regression', {
    body: JSON.stringify(evidence),
    contentType: 'application/json',
  });
});

for (const width of [320, 360, 390, 430, 768, 1280])
  for (const direction of ['ltr', 'rtl'] as const)
    test(`mobile purchase/launcher hit matrix ${width} ${direction}`, async ({
      browser,
      browserName,
    }, info) => {
      test.setTimeout(120000);
      const touch = width <= 480 && browserName !== 'firefox';
      const context = await browser.newContext({
        viewport: { width, height: 900 },
        isMobile: touch,
        hasTouch: touch,
      });
      const page = await context.newPage();
      await page.goto('/lab/ecommerce.html');
      const lang = direction === 'rtl' ? 'he' : 'en',
        t = translations[lang];
      await page.evaluate(
        ({ direction, lang }) => {
          document.documentElement.dir = direction;
          document.documentElement.lang = lang;
        },
        { direction, lang },
      );
      const root = page.locator('[data-aw-root]'),
        launcher = root.locator('.launcher');
      await expect(launcher).toHaveAccessibleName(t.launcher);
      const evidence = [];
      let items = 0;
      for (const mode of [
        'normal',
        'contrast',
        'blackYellow',
        'invert',
        'text',
        'spacing',
        'combined',
      ]) {
        await center(page, launcher, touch);
        await root.locator('.reset').click();
        if (['contrast', 'blackYellow', 'invert'].includes(mode))
          await root
            .getByRole('button', {
              name: t[mode as 'contrast' | 'blackYellow' | 'invert'],
              exact: true,
            })
            .click();
        if (mode === 'text' || mode === 'combined')
          for (let step = 0; step < 4; step++)
            await root.getByRole('button', { name: t.increase, exact: true }).click();
        if (mode === 'spacing' || mode === 'combined')
          await root.getByRole('button', { name: t.spacing, exact: true }).click();
        if (mode === 'combined')
          for (const flag of ['contrast', 'links', 'focus', 'motion'] as const)
            await root.getByRole('button', { name: t[flag], exact: true }).click();
        await root.locator('.close').click();
        await page.evaluate(
          () =>
            new Promise<void>((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
            ),
        );
        // At 320px LTR the old pill covered the purchase center here. RTL chat is host-owned;
        // ordinary scrolling exposes the purchase at a clear point without moving host controls.
        await purchasePosition(page, direction === 'ltr' && width <= 480 ? 850 : 600);
        await page.evaluate(
          () =>
            new Promise<void>((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
            ),
        );
        const collision = await page.locator('#add').evaluate((n) => {
          const b = n.getBoundingClientRect();
          const hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
          return hit === n ? null : { id: hit?.id, widget: !!hit?.closest('[data-aw-root]') };
        });
        if (collision) {
          // Enlarged host chat can independently cover the product. Never accept widget interception.
          expect(collision).toEqual({ id: 'chat', widget: false });
          await purchasePosition(page, 600);
        }
        const point = await center(page, page.locator('#add'), touch);
        items++;
        await expect(page.locator('#items')).toHaveText(`Items: ${items}`);
        await center(page, launcher, touch);
        await expect(root.locator('.panel')).toBeVisible();
        const size = (await launcher.boundingBox())!;
        expect(size.width).toBeGreaterThanOrEqual(52);
        expect(size.height).toBeGreaterThanOrEqual(52);
        if (width <= 480) expect(size.width).toBe(52);
        await root.locator('.close').click();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
        evidence.push({
          mode,
          collision,
          point,
          launcher: { width: size.width, height: size.height },
          input: touch ? 'touch' : 'pointer',
        });
      }
      await center(page, page.locator('#chat'), touch);
      await expect(page.locator('#chat')).toHaveText('Local chat opened');
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await center(page, page.locator('#cookies-open'), touch);
      await expect(page.locator('#cookies')).toBeVisible();
      await page.getByRole('button', { name: 'Save local choice' }).click();
      await launcher.focus();
      await page.keyboard.press('Enter');
      await expect(root.locator('.panel')).toBeVisible();
      const panel = root.locator('.panel');
      await panel.evaluate((n) => n.scrollTo(0, n.scrollHeight));
      expect(await panel.evaluate((n) => n.scrollTop)).toBeGreaterThan(0);
      await page.keyboard.press('Escape');
      await expect(panel).not.toBeVisible();
      await expect(launcher).toBeFocused();
      await launcher.click();
      await root.locator('.reset').click();
      await root.locator('.close').click();
      await expect(page.locator('html')).not.toHaveAttribute('data-aw-preferences');
      await page.locator('#cart-open').click();
      await expect(page.locator('#cart-count')).toHaveText(`Items: ${items}`);
      await page.keyboard.press('Escape');
      await info.attach('mobile-hit-matrix', {
        body: JSON.stringify({ width, direction, evidence }),
        contentType: 'application/json',
      });
      await context.close();
    });

for (const direction of ['ltr', 'rtl'] as const)
  test(`configured offset clears sticky bars and dynamic floating controls ${direction}`, async ({
    browser,
    browserName,
  }, info) => {
    const touch = browserName !== 'firefox';
    const context = await browser.newContext({
      viewport: { width: 360, height: 800 },
      isMobile: touch,
      hasTouch: touch,
    });
    const page = await context.newPage();
    await page.goto('/lab/mobile-controls.html');
    await page.evaluate((d) => (document.documentElement.dir = d), direction);
    const root = page.locator('[data-aw-root]');
    await expect(root.locator('.launcher')).toBeVisible();
    await center(page, page.locator('#sticky-add'), touch);
    await expect(page.locator('#count')).toHaveText('Items: 1');
    await center(page, page.locator('#bottom-cart'), touch);
    await expect(page.locator('#cart')).toBeVisible();
    await page.locator('#cart-close').click();
    await center(page, page.locator('#chat'), touch);
    await expect(page.locator('#chat')).toHaveText('Chat opened');
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.locator('#dynamic-open').evaluate((n) => {
      const b = n.getBoundingClientRect();
      window.scrollBy(0, b.y + b.height / 2 - 550);
    });
    await center(page, page.locator('#dynamic-open'), touch);
    await center(page, page.locator('#help'), touch);
    await expect(page.locator('#help')).toHaveText('Help opened');
    await center(page, root.locator('.launcher'), touch);
    await expect(root.locator('.panel')).toBeVisible();
    await root.locator('.panel').evaluate((n) => n.scrollTo(0, n.scrollHeight));
    expect(await root.locator('.panel').evaluate((n) => n.scrollTop)).toBeGreaterThan(0);
    await root.locator('.reset').click();
    await root.locator('.close').click();
    await center(page, page.locator('#home'), touch);
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    await center(page, page.locator('#cookie-open'), touch);
    await expect(page.locator('#cookies')).toBeVisible();
    await page.locator('#cookie-close').click();
    await page.locator('#add').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#count')).toHaveText('Items: 2');
    const axe = await new AxeBuilder({ page }).analyze();
    expect(axe.violations).toEqual([]);
    await info.attach('sticky-host-acceptance', {
      body: JSON.stringify({
        direction,
        input: touch ? 'touch' : 'pointer',
        offset: 120,
        axeViolations: axe.violations,
      }),
      contentType: 'application/json',
    });
    await context.close();
  });
