// SPDX-License-Identifier: MPL-2.0
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { contrast } from '../src/theme.ts';
const candidateVersion = JSON.parse(await readFile('package.json', 'utf8')).version;
const rgbHex = (value: string) =>
  '#' +
  value
    .match(/\d+/g)!
    .slice(0, 3)
    .map((v) => Number(v).toString(16).padStart(2, '0'))
    .join('');

const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'];

test('AUTO language keeps focus on the same preference and text-size control', async ({ page }) => {
  await page.goto('/lab/plain.html');
  await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('ready');
  const root = page.locator('[data-aw-root]');
  await root.locator('.launcher').click();
  for (const english of ['Reduce motion', 'Increase text size']) {
    const control = root.getByRole('button', { name: english, exact: true });
    // Use the runtime's actual translation, keeping the assertion tied to control identity.
    const index = await control.evaluate((n) =>
      [...(n.getRootNode() as ShadowRoot).querySelectorAll('button,select')].indexOf(n),
    );
    await control.focus();
    await page.evaluate(() => (document.documentElement.lang = 'he'));
    await expect(root.locator('.panel')).toHaveAttribute('dir', 'rtl');
    const active = await root.evaluate((n) => {
      const a = n.shadowRoot!.activeElement;
      return { index: a ? [...n.shadowRoot!.querySelectorAll('button,select')].indexOf(a) : -1 };
    });
    expect(active.index, `${english} stays at its own index`).toBe(index);
    await page.evaluate(() => (document.documentElement.lang = 'en'));
    await expect(control).toBeFocused();
  }
});

test('contrast restores nodes moved into an ignored subtree', async ({ page }) => {
  await page.goto('/lab/plain.html');
  await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('ready');
  const original = await page
    .locator('[data-text]')
    .evaluate((n) => getComputedStyle(n).backgroundColor);
  const root = page.locator('[data-aw-root]');
  await root.locator('.launcher').click();
  await root.getByRole('button', { name: 'High contrast', exact: true }).click();
  await root.locator('.close').click();
  await page.locator('[data-text]').evaluate((n) => n.setAttribute('data-aw-ignore', ''));
  await expect(page.locator('[data-text]')).not.toHaveAttribute('data-aw-paint');
  await expect(page.locator('[data-text]')).toHaveCSS('background-color', original);
  await page.locator('[data-text]').evaluate((n) => n.removeAttribute('data-aw-ignore'));
  await expect(page.locator('[data-text]')).toHaveAttribute('data-aw-paint', 'surface');
});

for (const width of [320, 390, 768, 1280])
  for (const direction of ['ltr', 'rtl'])
    for (const mode of ['High contrast', 'Black & yellow', 'Invert colors'])
      test(`independent ecommerce interactions, semantics and reflow ${width} ${direction} ${mode}`, async ({
        page,
      }, info) => {
        await page.setViewportSize({ width, height: 900 });
        await page.goto('/lab/ecommerce.html');
        await expect
          .poll(() => page.evaluate(() => window.AccessibilityWidget?.status))
          .toBe('ready');
        await page.evaluate((direction) => (document.documentElement.dir = direction), direction);
        const root = page.locator('[data-aw-root]');
        const before = await page.locator('main').innerHTML();
        const semantics = await page.locator('main').ariaSnapshot();
        const color = page.getByRole('radio', { name: 'Ocean', exact: true });
        const pixels = async () =>
          createHash('sha256')
            .update(
              await sharp(await color.screenshot())
                .extract({ left: 16, top: 16, width: 12, height: 12 })
                .raw()
                .toBuffer(),
            )
            .digest('hex');
        const originalPixels = await pixels();
        const originalSelection = await page
          .getByRole('radio', { name: 'Rose', exact: true })
          .evaluate((n) => ({
            outline: getComputedStyle(n).outlineColor,
            width: getComputedStyle(n).outlineWidth,
            shadow: getComputedStyle(n).boxShadow,
          }));
        const background = await page
          .locator('#background-media')
          .evaluate((n) => getComputedStyle(n).backgroundImage);
        await root.locator('.launcher').click();
        await root.getByRole('button', { name: mode, exact: true }).click();
        for (const name of ['Text spacing', 'Emphasize links', 'Stronger focus', 'Reduce motion'])
          await root.getByRole('button', { name, exact: true }).click();
        for (let i = 0; i < 4; i++)
          await root.getByRole('button', { name: 'Increase text size', exact: true }).click();
        await root.locator('.close').click();
        expect(await page.locator('main').ariaSnapshot()).toBe(semantics);
        expect(await pixels(), 'Radio color content survives adaptation').toBe(originalPixels);
        const selected = page.getByRole('radio', { name: 'Rose', exact: true });
        await expect(selected).toHaveCSS('outline-width', '3px');
        const indicator = await selected.evaluate((n) => {
          let ancestor = n.parentElement!;
          let background = getComputedStyle(ancestor).backgroundColor;
          while (ancestor.parentElement && /^(transparent|rgba\(.*[,]\s*0\))$/.test(background)) {
            ancestor = ancestor.parentElement;
            background = getComputedStyle(ancestor).backgroundColor;
          }
          return {
            outline: getComputedStyle(n).outlineColor,
            shadow: getComputedStyle(n).boxShadow,
            background,
          };
        });
        if (mode === 'Invert colors') {
          expect(indicator.shadow).toContain('rgb(255, 255, 255)');
          expect(indicator.shadow).toContain('rgb(0, 0, 0)');
          expect(
            Math.max(
              contrast('#ffffff', rgbHex(indicator.background)),
              contrast('#000000', rgbHex(indicator.background)),
            ),
          ).toBeGreaterThanOrEqual(3);
        } else
          expect(
            contrast(rgbHex(indicator.outline), rgbHex(indicator.background)),
          ).toBeGreaterThanOrEqual(3);
        await expect(page.locator('#background-media')).toHaveCSS('background-image', background);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        ).toBe(true);
        await page.locator('#chat').click();
        await expect(page.locator('#chat')).toHaveText('Local chat opened');
        await page.locator('#filter').fill('no matching item');
        await expect(page.locator('#cards')).toBeHidden();
        await page.locator('#filter').fill('');
        await expect(page.locator('#cards')).toBeVisible();
        await page.getByRole('radio', { name: 'Glazed', exact: true }).check();
        await color.focus();
        await page.keyboard.press('Space');
        await expect(color).toHaveAttribute('aria-checked', 'true');
        await page.keyboard.press('ArrowRight');
        await expect(page.getByRole('radio', { name: 'Rose', exact: true })).toBeFocused();
        await page.locator('#size').selectOption('Large');
        await page.locator('#bundle-open').click();
        await page.locator('#bundle-choice').check();
        await expect(page.locator('#price')).toHaveText('Price: 70');
        await page.locator('#gallery-next').click();
        await expect(page.locator('#gallery')).toHaveAttribute(
          'alt',
          'Outline illustration of a vase',
        );
        await page.locator('#quick-open').click();
        await expect(page.locator('#quick')).toBeVisible();
        await page.locator('#quick-add').click();
        await page.getByRole('button', { name: 'Close quick add', exact: true }).click();
        await page.locator('#add').click();
        await page.locator('#cart-open').focus();
        await page.keyboard.press('Enter');
        await expect(page.locator('#cart-count')).toHaveText('Items: 2');
        await page.keyboard.press('Escape');
        await expect(page.locator('#cart')).not.toBeVisible();
        await expect(page.locator('#cart-open')).toBeFocused();
        await page.locator('#cookies-open').click();
        await page
          .getByRole('checkbox', { name: 'Optional example preference', exact: true })
          .check();
        await page.getByRole('button', { name: 'Save local choice', exact: true }).click();
        await page.locator('#email').fill('invalid');
        await page.getByRole('button', { name: 'Send local example', exact: true }).focus();
        await page.keyboard.press('Enter');
        await expect(page.locator('#form-result')).toBeEmpty();
        expect(
          await page.locator('#email').evaluate((n) => (n as HTMLInputElement).validity.valid),
        ).toBe(false);
        await page.locator('#email').fill('fixture@sample.local');
        await expect(page.locator('#email')).toHaveValue('fixture@sample.local');
        expect(
          await page.locator('#email').evaluate((n) => (n as HTMLInputElement).validity.valid),
        ).toBe(true);
        await page.getByRole('button', { name: 'Send local example', exact: true }).focus();
        await page.keyboard.press('Enter');
        await expect(page.locator('#form-result')).toHaveText('Local validation passed');
        await page.locator('#insert').click();
        await expect(page.locator('#dynamic p')).toHaveCSS('font-size', '24px');
        await root.locator('.launcher').click();
        await root.locator('.reset').click();
        await root.locator('.close').click();
        await expect(page.locator('#dynamic p')).toHaveCSS('font-size', '16px');
        await expect(page.locator('main [data-aw-paint]')).toHaveCount(0);
        expect(await pixels()).toBe(originalPixels);
        expect(
          await page.getByRole('radio', { name: 'Rose', exact: true }).evaluate((n) => ({
            outline: getComputedStyle(n).outlineColor,
            width: getComputedStyle(n).outlineWidth,
            shadow: getComputedStyle(n).boxShadow,
          })),
        ).toEqual(originalSelection);
        // Author state survives Reset: changes to gallery, price, form, selection and cart remain.
        await expect(page.locator('#price')).toHaveText('Price: 70');
        await expect(page.locator('#items')).toHaveText('Items: 2');
        await expect(page.locator('#gallery')).toHaveAttribute(
          'alt',
          'Outline illustration of a vase',
        );
        await expect(page.locator('#email')).toHaveValue('fixture@sample.local');
        await page.reload();
        await expect
          .poll(() => page.evaluate(() => window.AccessibilityWidget?.status))
          .toBe('ready');
        expect(await page.locator('main').innerHTML()).toBe(before);
        await page.locator('#cart-open').focus();
        await page.keyboard.press('Enter');
        await page.getByRole('link', { name: 'Checkout handoff example', exact: true }).click();
        await expect(page).toHaveURL(/\/lab\/statement\.html$/);
        await info.attach('ecommerce-acceptance', {
          body: JSON.stringify({
            width,
            direction,
            mode,
            semanticsPreserved: true,
            mediaPixelsPreserved: true,
            noOverflow: true,
            interactionsPassed: true,
            authorChangesPreserved: true,
          }),
          contentType: 'application/json',
        });
      });

test('already accessible ecommerce retains full-page axe results and exact default markup', async ({
  page,
}, info) => {
  await page.route('**/widget/loader.js', (route) => route.abort());
  await page.goto('/lab/ecommerce.html');
  const original = await page.locator('main').innerHTML();
  await page.locator('#filter').fill('no matching item');
  await expect(page.locator('#cards')).toBeHidden();
  await page.locator('#filter').fill('');
  await expect(page.locator('#cards')).toBeVisible();
  const baseline = await new AxeBuilder({ page }).withTags(tags).analyze();
  expect(baseline.violations).toEqual([]);
  await page.unroute('**/widget/loader.js');
  await page.reload();
  await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('ready');
  expect(await page.locator('main').innerHTML()).toBe(original);
  const root = page.locator('[data-aw-root]');
  const results = [];
  for (const mode of ['default', 'High contrast', 'Black & yellow']) {
    if (mode !== 'default') {
      await root.locator('.launcher').click();
      await root.getByRole('button', { name: mode, exact: true }).click();
      await root.locator('.close').click();
    }
    const audit = await new AxeBuilder({ page }).withTags(tags).analyze();
    expect(audit.violations).toEqual([]);
    results.push({
      mode,
      violations: audit.violations.length,
      incomplete: audit.incomplete.map((r) => r.id),
    });
  }
  await info.attach('semantic-host-axe', {
    body: JSON.stringify(results),
    contentType: 'application/json',
  });
});

test('problematic image and form semantics remain owner content; widget never fabricates repairs', async ({
  page,
}) => {
  await page.goto('/lab/poorly-structured.html');
  await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('ready');
  const before = await page.locator('main').innerHTML();
  const semantics = await page.locator('main').ariaSnapshot();
  const root = page.locator('[data-aw-root]');
  await root.locator('.launcher').click();
  await root.getByRole('button', { name: 'High contrast', exact: true }).click();
  await root.locator('.reset').click();
  await root.locator('.close').click();
  expect(await page.locator('main').innerHTML()).toBe(before);
  expect(await page.locator('main').ariaSnapshot()).toBe(semantics);
  await expect(page.locator('#missing-alt')).not.toHaveAttribute('alt');
  await expect(page.locator('#hash-alt')).toHaveAttribute(
    'alt',
    '4d85e622100cf238ce819ef23634ce22',
  );
  const audit = await new AxeBuilder({ page }).include('[data-aw-root]').withTags(tags).analyze();
  expect(audit.violations).toEqual([]);
  const host = await new AxeBuilder({ page }).withTags(tags).analyze();
  expect(host.violations.map((r) => r.id)).toEqual(
    expect.arrayContaining([
      'html-has-lang',
      'image-alt',
      'button-name',
      'label',
      'color-contrast',
    ]),
  );
});

test('contrast ignores its own style writes and bounds computed-style reads on large hosts', async ({
  page,
}, info) => {
  await page.goto('/lab/ecommerce.html');
  await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('ready');
  await page.evaluate(() => {
    const fragment = document.createDocumentFragment();
    for (let i = 0; i < 6000; i++) {
      const p = document.createElement('p');
      p.textContent = 'Large host example';
      fragment.append(p);
    }
    document.querySelector('main')!.append(fragment);
  });
  const root = page.locator('[data-aw-root]');
  await root.locator('.launcher').click();
  await root.getByRole('button', { name: 'High contrast', exact: true }).click();
  await root.locator('.close').click();
  expect(await page.locator('[data-aw-paint]').count()).toBeLessThanOrEqual(5000);
  const reads = await page.evaluate(async () => {
    const original = window.getComputedStyle;
    let count = 0;
    window.getComputedStyle = (...args) => {
      count++;
      return original(...args);
    };
    // Host write must be observed; widget backdrop writes must not cause another complete pass.
    (document.querySelector('#background-media') as HTMLElement).style.backgroundColor =
      'rgb(240, 220, 200)';
    await new Promise((resolve) => setTimeout(resolve, 500));
    window.getComputedStyle = original;
    return count;
  });
  expect(reads).toBeGreaterThan(1000);
  expect(reads).toBeLessThan(15100);
  await info.attach('bounded-mutation-reads', {
    body: JSON.stringify({ reads, eligibleLimit: 5000, noSelfTriggeredRescan: true }),
    contentType: 'application/json',
  });
});

test('ecommerce interactions survive complete widget load failure', async ({ page }) => {
  await page.route('**/widget/**', (route) => route.abort());
  await page.goto('/lab/ecommerce.html');
  await page.locator('#add').click();
  await page.locator('#cart-open').click();
  await expect(page.locator('#cart-count')).toHaveText('Items: 1');
  await page.keyboard.press('Escape');
  await page.locator('#bundle-open').click();
  await page.locator('#bundle-choice').check();
  await expect(page.locator('#price')).toHaveText('Price: 52');
  await expect(page.locator('[data-aw-root]')).toHaveCount(0);
});

test('existing snippet and v1 preferences survive upgrade and rollback to frozen 0.5.6', async ({
  page,
}) => {
  test.skip(process.env.NAGISH_LEGACY !== '1', 'Requires the optional frozen archive');
  const archived = JSON.parse(await readFile('dist/site/widget/v/0.5.6/manifest.json', 'utf8'));
  const rollback = await build({
    entryPoints: ['src/loader.ts'],
    bundle: true,
    minify: true,
    format: 'iife',
    write: false,
    define: { __AW_RELEASE__: JSON.stringify(archived) },
  });
  const loader = rollback.outputFiles[0]!.text;
  const urls: string[] = [];
  page.on('request', (r) => {
    if (r.url().endsWith('/widget.js')) urls.push(new URL(r.url()).pathname);
  });
  for (const version of ['0.5.6', 'candidate', '0.5.6']) {
    if (version === '0.5.6')
      await page.route('**/widget/loader.js', (r) =>
        r.fulfill({ contentType: 'text/javascript', body: loader }),
      );
    else await page.unroute('**/widget/loader.js');
    await page.goto('/lab/ecommerce.html');
    await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('ready');
    const root = page.locator('[data-aw-root]');
    await root.locator('.launcher').click();
    const readable = root.getByRole('button', { name: 'Readable font', exact: true });
    if (urls.length === 1) await readable.click();
    await expect(readable).toHaveAttribute('aria-pressed', 'true');
    await root.locator('.close').click();
    await page.locator('#add').click();
    await expect(page.locator('#items')).toHaveText('Items: 1');
    if (version === '0.5.6') await page.unroute('**/widget/loader.js');
  }
  expect(urls[0]).toBe('/widget/v/0.5.6/widget.js');
  expect(urls[1]).toBe(`/widget/v/${candidateVersion}/widget.js`);
  expect(urls[2]).toBe('/widget/v/0.5.6/widget.js');
});
