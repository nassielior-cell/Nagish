// SPDX-License-Identifier: MPL-2.0
import { test, expect } from '@playwright/test';
import sharp from 'sharp';
import { createHash } from 'node:crypto';
const property = (node: import('@playwright/test').Locator, key: string, pseudo?: string) =>
  node.evaluate((n, { key, pseudo }) => getComputedStyle(n, pseudo).getPropertyValue(key), {
    key,
    pseudo,
  });
for (const mode of ['High contrast', 'Black & yellow'])
  for (const width of [1280, 320, 390])
    test(`media content and readable overlays survive ${mode}: ${width}`, async ({
      browser,
    }, info) => {
      test.setTimeout(60000);
      const context = await browser.newContext({
        viewport: { width, height: 900 },
        isMobile: width < 500 && browser.browserType().name() !== 'firefox',
        hasTouch: width < 500 && browser.browserType().name() !== 'firefox',
      });
      const page = await context.newPage();
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto('/lab/media-preservation.html');
      await expect
        .poll(() => page.evaluate(() => window.AccessibilityWidget?.status))
        .toBe('ready');
      const root = page.locator('[data-aw-root]');
      const selectors = [
        '#native',
        '#css-image',
        '#text-image',
        '#pseudo-image',
        '#mixed-image',
        '#direct-text',
        '#card-image',
      ];
      const pixels = async (selector: string, phase: string) => {
        const node = page.locator(selector);
        // Use the same integer scroll position for each original/adapted crop.
        // WebKit's automatic center scroll can otherwise change SVG subpixel
        // rasterization after the swatch at the bottom of the page was visited.
        await node.evaluate((n) =>
          window.scrollTo({
            left: 0,
            top: Math.max(0, Math.floor(n.getBoundingClientRect().top + scrollY) - 100),
            behavior: 'instant',
          }),
        );
        await expect(node).toBeInViewport();
        const image = await node.screenshot();
        await info.attach(selector + '-' + phase, { body: image, contentType: 'image/png' });
        const b = await sharp(image)
          .extract({ left: 32, top: 80, width: 96, height: 64 })
          .raw()
          .toBuffer();
        return createHash('sha256').update(b).digest('hex');
      };
      // Element screenshots scroll the same page. Capture sequentially so WebKit's
      // baseline cannot race another element's scroll before its pseudo image paints.
      const baseline = [];
      for (const selector of selectors)
        baseline.push({
          selector,
          pixels: await pixels(selector, 'original'),
          background: await property(page.locator(selector), 'background-image'),
          filter: await property(page.locator(selector), 'filter'),
        });
      const before = await page.locator('main').innerHTML();
      const pseudo = await property(page.locator('#pseudo-image'), 'background-image', '::before');
      const gradient = await property(page.locator('#gradient'), 'background-image');
      const label = await property(page.locator('#image-label'), 'background-color');
      const controlSurface = await property(page.locator('#cart'), 'background-color', '::before');
      const swatchColor = await property(page.locator('#pink-swatch'), 'background-color');
      const swatchPixels = async () =>
        createHash('sha256')
          .update(
            await sharp(await page.locator('#pink-swatch').screenshot())
              .extract({ left: 12, top: 12, width: 24, height: 24 })
              .raw()
              .toBuffer(),
          )
          .digest('hex');
      const originalSwatchPixels = await swatchPixels();
      await root.locator('.launcher').click();
      await root.getByRole('button', { name: mode, exact: true }).click();
      await root.locator('.close').click();
      const surface = mode === 'High contrast' ? 'rgb(17, 24, 39)' : 'rgb(0, 0, 0)';
      await expect(page.locator('#gradient')).toHaveCSS('background-image', 'none');
      await expect(page.locator('#gradient')).toHaveCSS('background-color', surface);
      await expect(page.locator('#image-label')).toHaveCSS('background-color', surface);
      await expect(page.locator('#card-cover')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      await expect(page.locator('#pink-swatch')).toHaveCSS('background-color', swatchColor);
      expect(await swatchPixels(), 'Actual solid-color product-choice pixels').toBe(
        originalSwatchPixels,
      );
      await page.locator('label[for="pink-choice"]').click();
      await expect(page.getByRole('radio', { name: 'Pink', exact: true })).toBeChecked();
      await expect(page.locator('.card-caption')).toHaveCSS('background-color', surface);
      expect(await property(page.locator('#cart'), 'background-color', '::before')).toBe(surface);
      await expect(page.locator('#cart')).toHaveCSS(
        'color',
        mode === 'High contrast' ? 'rgb(255, 255, 255)' : 'rgb(255, 235, 59)',
      );
      await expect(page.locator('#image-label')).toHaveCSS(
        'color',
        mode === 'High contrast' ? 'rgb(255, 255, 255)' : 'rgb(255, 235, 59)',
      );
      expect(await property(page.locator('#direct-text'), 'text-shadow')).toContain('rgb(0, 0, 0)');
      expect(await property(page.locator('#pseudo-image'), 'background-image', '::before')).toBe(
        pseudo,
      );
      for (const original of baseline) {
        expect(await property(page.locator(original.selector), 'background-image')).toBe(
          original.background,
        );
        expect(await property(page.locator(original.selector), 'filter')).toBe(original.filter);
        expect(
          await pixels(original.selector, 'adapted'),
          original.selector + ' actual visible media pixels',
        ).toBe(original.pixels);
      }
      await page.locator('#query').fill('vase');
      await page.locator('#form button').click();
      await expect(page.locator('#result')).toHaveText('vase');
      await page.locator('#cart').click();
      await expect(page.locator('#count')).toHaveText('1');
      await page.locator('#dynamic').evaluate((n) => {
        const child = document.createElement('div');
        child.id = 'added-image';
        child.className = 'visual picture';
        n.append(child);
      });
      await expect(page.locator('#added-image')).toHaveCSS(
        'background-image',
        baseline[1]!.background,
      );
      await expect(page.locator('#added-image')).toHaveCSS(
        'background-color',
        'rgb(255, 255, 255)',
      );
      await page
        .locator('#css-image')
        .evaluate((n) => ((n as HTMLElement).style.backgroundColor = 'rgb(232, 220, 190)'));
      await expect(page.locator('#css-image')).toHaveCSS('background-color', 'rgb(232, 220, 190)');
      await root.locator('.launcher').click();
      await root.locator('.reset').click();
      await root.locator('.close').click();
      await expect(page.locator('#gradient')).toHaveCSS('background-image', gradient);
      await expect(page.locator('#pink-swatch')).toHaveCSS('background-color', swatchColor);
      expect(await swatchPixels()).toBe(originalSwatchPixels);
      await expect(page.locator('#image-label')).toHaveCSS('background-color', label);
      expect(await property(page.locator('#cart'), 'background-color', '::before')).toBe(
        controlSurface,
      );
      expect(await property(page.locator('#direct-text'), 'text-shadow')).toBe('none');
      expect(await page.locator('[data-aw-paint]').count()).toBe(0);
      expect(await page.locator('[style*="--aw-media-backdrop"]').count()).toBe(0);
      expect(await property(page.locator('#css-image'), 'background-color')).toBe(
        'rgb(232, 220, 190)',
      );
      // Remove only these explicit host test writes; complete original DOM must then match.
      await page.locator('#dynamic').evaluate((n) => n.replaceChildren());
      await page.locator('#css-image').evaluate((n) => n.removeAttribute('style'));
      await page.locator('#result').evaluate((n) => (n.textContent = ''));
      await page.locator('#count').evaluate((n) => (n.textContent = '0'));
      await page
        .getByRole('radio', { name: 'Pink', exact: true })
        .evaluate((n) => ((n as HTMLInputElement).checked = false));
      expect(await page.locator('main').innerHTML()).toBe(before);
      for (const original of baseline)
        expect(
          await pixels(original.selector, 'reset'),
          original.selector + ' restored pixels',
        ).toBe(original.pixels);
      await root.locator('.launcher').click();
      await root.getByRole('button', { name: 'Grayscale', exact: true }).click();
      await expect(page.locator('#native')).toHaveCSS('filter', 'grayscale(1)');
      await root.getByRole('button', { name: 'Sepia', exact: true }).click();
      await expect(page.locator('#native')).toHaveCSS('filter', 'grayscale(1) sepia(0.65)');
      await root.locator('.reset').click();
      await expect(page.locator('#native')).toHaveCSS('filter', baseline[0]!.filter);
      await info.attach('media-preservation', {
        body: JSON.stringify({
          mode,
          width,
          baseline,
          pseudo,
          gradient,
          mediaPixelsUnchanged: true,
          gradientSuppressed: true,
          readableTextSurface: true,
          positionedCardImagePixelsUnchanged: true,
          solidColorChoicePixelsUnchanged: true,
          nativeRadioChoiceUsable: true,
          generatedControlSurface: { original: controlSurface, adapted: surface, restored: true },
          hostActionsUsable: true,
          resetExactDOM: true,
        }),
        contentType: 'application/json',
      });
      expect(errors).toEqual([]);
      await context.close();
    });

for (const mode of ['High contrast', 'Black & yellow'])
  test(`preserved media classification restores through persistence and lifecycle: ${mode}`, async ({
    page,
  }) => {
    await page.goto('/lab/media-preservation.html');
    await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('ready');
    const root = page.locator('[data-aw-root]');
    const original = await page.locator('main').innerHTML();
    const image = await property(page.locator('#css-image'), 'background-image');
    const gradient = await property(page.locator('#gradient'), 'background-image');
    await root.locator('.launcher').click();
    await root.getByRole('button', { name: mode, exact: true }).click();
    await page.reload();
    await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('ready');
    await expect(page.locator('#gradient')).toHaveCSS('background-image', 'none');
    await expect(page.locator('#css-image')).toHaveCSS('background-image', image);
    await page.evaluate(() => window.AccessibilityWidget?.destroy());
    expect(await page.locator('main').innerHTML()).toBe(original);
    await expect(page.locator('#gradient')).toHaveCSS('background-image', gradient);
    await page.evaluate(() => window.AccessibilityWidget?.init());
    await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('ready');
    await expect(page.locator('#gradient')).toHaveCSS('background-image', 'none');
    await expect(page.locator('#css-image')).toHaveCSS('background-image', image);
    await root.locator('.launcher').click();
    await root.getByRole('button', { name: mode, exact: true }).click();
    expect(await page.locator('main').innerHTML()).toBe(original);
    await expect(page.locator('#gradient')).toHaveCSS('background-image', gradient);
  });
