// SPDX-License-Identifier: MPL-2.0
import { test, expect } from '@playwright/test';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { platforms } from '../site/platforms.ts';
import { flags } from '../src/types.ts';
import { translations } from '../src/i18n.ts';

for (const lang of ['he', 'en'])
  test(`public 320px reflow with 200 percent text ${lang}`, async ({ page }, info) => {
    await page.setViewportSize({ width: 320, height: 900 });
    await page.goto('/' + lang + '/');
    await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.locator('#statement-none').check();
    await page.locator('#statement-acknowledgement').check();
    await page.locator('#copy-code').scrollIntoViewIfNeeded();
    await expect(page.locator('#copy-code')).toBeVisible();
    await expect(page.locator('#copy-code')).toBeEnabled();
    await page.locator('#public-language').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('html')).toHaveAttribute('lang', lang === 'he' ? 'en' : 'he');
    await info.attach('text-resize-scope', {
      body: '200% root font size and 320 CSS-pixel layout; this is text-resize/reflow evidence, not native browser zoom.',
      contentType: 'text/plain',
    });
  });

test('HTTPS review origin generates only stable public installation assets', async ({ page }) => {
  const origin = 'https://candidate.review.test';
  await page.route(origin + '/**', async (route) => {
    const url = new URL(route.request().url());
    const response = await route.fetch({
      url: 'http://127.0.0.1:4173' + url.pathname + url.search,
    });
    await route.fulfill({ response });
  });
  await page.goto(origin + '/en/');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://nagish-public.pages.dev/en/',
  );
  const publication = JSON.parse(await readFile('deploy/publication.json', 'utf8'));
  if (publication.status === 'prepared')
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, nofollow',
    );
  else await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  await page.locator('#statement-none').check();
  await page.locator('#statement-acknowledgement').check();
  await expect(page.locator('#installation-code')).toHaveValue(
    /src="https:\/\/nagish-public.pages.dev\/widget\/loader.js"/,
  );
  for (const framework of ['react', 'next']) {
    await page.locator('#platform').selectOption(framework);
    await expect(page.locator('#copy-integration')).toBeEnabled();
    expect(await page.locator('#integration-code').inputValue()).toContain(
      'https://nagish-public.pages.dev/widget/loader.js',
    );
    expect(await page.locator('#integration-code').inputValue()).not.toContain(origin);
  }
});

for (const [platform] of platforms)
  test(`complete generator-to-host acceptance ${platform}`, async ({
    page,
    context,
    browser,
  }, info) => {
    await page.goto('/en/');
    await page.locator('#platform').selectOption(platform);
    await expect(page.locator(`[data-platform="${platform}"]`)).toBeVisible();
    await page.locator('#widget-language').selectOption('auto');
    await page.locator('#default-language').selectOption('en');
    await page.locator('#color-hex').fill('#563830');
    await page.locator('#position').selectOption('right');
    await page.locator('#offset').selectOption('72');
    await page.locator('#statement-existing').check();
    const statement = platform === 'next' ? '/integration-statement' : '/lab/statement.html';
    await page.locator('#statement-url').fill(statement);
    await page.evaluate(() =>
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: (value: string) => {
            Reflect.set(window, 'acceptedClipboard', value);
            return Promise.resolve();
          },
        },
      }),
    );
    const framework = platform === 'react' || platform === 'next';
    if (framework) await expect(page.locator('#copy-integration')).toBeEnabled();
    const code = await page
      .locator(framework ? '#integration-code' : '#installation-code')
      .inputValue();
    await page.locator(framework ? '#copy-integration' : '#copy-code').focus();
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => Reflect.get(window, 'acceptedClipboard'))).toBe(code);
    const host = await context.newPage();
    let url: string;
    if (framework) {
      expect(code).toBe(
        await readFile(
          platform === 'react' ? '.cache/frameworks/with.jsx' : 'fixtures/next/generated/with.jsx',
          'utf8',
        ),
      );
      url =
        platform === 'react'
          ? 'http://127.0.0.1:4173/dist/lab/integration-react-with.html'
          : 'http://127.0.0.1:4175/integration-next/with';
    } else {
      await mkdir('.cache/hosts', { recursive: true });
      const name = randomUUID() + '.html';
      const fixture = (await readFile('lab/ecommerce.html', 'utf8')).replace(
        /<script\s+defer\s+src="\/widget\/loader\.js"[\s\S]*?<\/script>/,
        code,
      );
      await writeFile('.cache/hosts/' + name, fixture);
      url = 'http://127.0.0.1:4174/independent/' + name;
    }
    await host.goto(url);
    const root = host.locator('[data-aw-root]');
    await expect(root).toHaveCount(1);
    await expect(root.locator('.launcher')).toHaveAccessibleName('Accessibility');
    expect(
      await root.locator('.launcher').evaluate((n) => getComputedStyle(n).backgroundColor),
    ).toBe('rgb(86, 56, 48)');
    await root.locator('.launcher').focus();
    await host.keyboard.press('Enter');
    for (const flag of flags) {
      const control = root.getByRole('button', { name: translations.en[flag], exact: true });
      await control.click();
      await expect(control).toHaveAttribute('aria-pressed', 'true');
      await expect(host.locator('html')).toHaveAttribute('data-aw-preferences', new RegExp(flag));
      await control.click();
      await expect(control).toHaveAttribute('aria-pressed', 'false');
    }
    const text = host.locator(framework ? '[data-integration-text]' : '#product h2');
    const originalSize = await text.evaluate((n) => getComputedStyle(n).fontSize);
    await root.getByRole('button', { name: translations.en.increase, exact: true }).click();
    expect(await text.evaluate((n) => getComputedStyle(n).fontSize)).not.toBe(originalSize);
    await root.getByRole('button', { name: translations.en.textReset, exact: true }).click();
    expect(await text.evaluate((n) => getComputedStyle(n).fontSize)).toBe(originalSize);
    await root.getByRole('button', { name: 'Text spacing', exact: true }).click();
    await host.keyboard.press('Escape');
    await expect(root.locator('.launcher')).toBeFocused();
    await host.reload();
    await expect(host.locator('html')).toHaveAttribute('data-aw-preferences', /spacing/);
    if (framework) {
      await host
        .getByRole(platform === 'react' ? 'button' : 'link', { name: 'Change route', exact: true })
        .click();
      await expect(host.getByRole('heading', { name: 'Product', exact: true })).toBeVisible();
      await expect(root).toHaveCount(1);
      await host.getByRole('button', { name: 'Add item', exact: true }).click();
      await expect(
        host.locator('main').getByRole('status').filter({ hasText: 'Items: 1' }),
      ).toBeVisible();
    } else {
      await host.locator('#add').click();
      await expect(host.locator('#items')).toHaveText('Items: 1');
    }
    await root.locator('.launcher').click();
    await root.locator('.reset').click();
    await expect(host.locator('html')).not.toHaveAttribute('data-aw-preferences');
    await root.locator('.statement-link').click();
    await expect(host).toHaveURL(new RegExp(statement + '$'));
    // A cold context avoids reusing an already loaded Next.js script/browser cache.
    // Require the aborted request itself as evidence before checking failure isolation.
    const failureContext = await browser.newContext();
    let abortedLoads = 0;
    await failureContext.route('**/widget/loader.js', (route) => {
      abortedLoads++;
      return route.abort();
    });
    try {
      const failureHost = await failureContext.newPage();
      await failureHost.goto(url);
      await expect.poll(() => abortedLoads).toBeGreaterThan(0);
      await expect(failureHost.locator('[data-aw-root]')).toHaveCount(0);
      await failureHost
        .getByRole('button', { name: framework ? 'Add item' : 'Add selected item', exact: true })
        .click();
      await expect(failureHost.getByRole('status').filter({ hasText: 'Items: 1' })).toBeVisible();
      await info.attach('cold-loader-failure', {
        body: JSON.stringify({ platform, abortedLoads, widgetRoots: 0, hostPurchase: 'Items: 1' }),
        contentType: 'application/json',
      });
    } finally {
      await failureContext.close();
    }
  });
