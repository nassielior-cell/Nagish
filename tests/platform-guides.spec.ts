// SPDX-License-Identifier: MPL-2.0
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFile } from 'node:fs/promises';
import { platforms } from '../site/platforms.ts';
import { snippet, type Draft } from '../site/model.ts';
import { integrationFile } from '../site/integration.ts';

for (const language of ['he', 'en'])
  for (const width of [320, 390, 1280])
    test(`platform guides and complete file clipboard/download ${language} ${width}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      const errors: string[] = [],
        external: string[] = [],
        lazy: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('request', (r) => {
        if (new URL(r.url()).hostname !== '127.0.0.1') external.push(r.url());
        if (r.url().endsWith('/assets/integration.js')) lazy.push(r.url());
      });
      await page.goto(`/${language}/`);
      await expect(page.locator('#platform')).toHaveValue('');
      await expect(page.locator('#copy-code')).toBeDisabled();
      expect(lazy).toEqual([]);
      await page.locator('#widget-language').selectOption('en');
      await page.locator('#default-language').selectOption('en');
      await page.locator('#position').selectOption('right');
      await page.locator('#offset').selectOption('120');
      await page.locator('#color-hex').fill('#563830');
      await page.locator('#statement-existing').check();
      await page.locator('#statement-url').fill('/pages/הצהרת-נגישות?mode=1&view=2');
      const draft: Draft = {
        language: 'en',
        defaultLanguage: 'en',
        position: 'right',
        offset: 120,
        color: '#563830',
        statementChoice: 'existing',
        statementUrl: '/pages/הצהרת-נגישות?mode=1&view=2',
      };
      const expected = snippet(draft, 'http://127.0.0.1:4173');
      await expect(page.locator('#installation-code')).toHaveValue(expected);
      await expect(page.locator('#copy-code')).toBeEnabled(); // Platform is optional.
      await page.evaluate(() =>
        Object.defineProperty(navigator, 'clipboard', {
          configurable: true,
          value: {
            writeText: (value: string) => {
              Reflect.set(window, 'integrationClipboard', value);
              return Promise.resolve();
            },
          },
        }),
      );
      for (const [platform] of platforms) {
        await page.locator('#platform').selectOption(platform);
        const guide = page.locator(`[data-platform="${platform}"]`);
        await expect(guide).toBeVisible();
        await expect(page.locator('[data-platform]:visible')).toHaveCount(1);
        await expect(guide.locator('.platform-steps li')).toHaveCount(4);
        await expect(guide.locator('a[href^="https:"]').first()).toBeVisible();
        await guide.locator('summary').click();
        await expect(guide.locator(`a[href="/${language}/statement/"]`)).toBeVisible();
        await expect(page.locator('#installation-code')).toHaveValue(expected);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
        if (platform === 'react' || platform === 'next') {
          const file = integrationFile(draft, 'http://127.0.0.1:4173', platform);
          await expect(page.locator('#copy-integration')).toBeEnabled();
          await expect(page.locator('#integration-code')).toHaveValue(file);
          await page.locator('#copy-integration').focus();
          await page.keyboard.press('Enter');
          expect(await page.evaluate(() => Reflect.get(window, 'integrationClipboard'))).toBe(file);
          const downloadEvent = page.waitForEvent('download');
          await page.locator('#download-integration').click();
          const download = await downloadEvent;
          expect(download.suggestedFilename()).toBe('NagishWidget.jsx');
          expect(await readFile((await download.path())!, 'utf8')).toBe(file);
          await page.locator('#statement-url').fill('https://example.com/accessibility');
          await expect(page.locator('#copy-integration')).toBeDisabled();
          await expect(page.locator('#download-integration')).toBeDisabled();
          await expect(page.locator('#integration-code')).toHaveValue('');
          await expect(page.locator('#url-error')).toContainText(
            language === 'he' ? 'הוראות הפלטפורמה' : 'platform guide',
          );
          await page.locator('#statement-none').check();
          await page.locator('#statement-acknowledgement').uncheck();
          await expect(page.locator('#copy-integration')).toBeDisabled();
          await page.locator('#statement-acknowledgement').check();
          const none = { ...draft, statementChoice: 'none' as const, statementAcknowledged: true };
          await expect(page.locator('#integration-code')).toHaveValue(
            integrationFile(none, 'http://127.0.0.1:4173', platform),
          );
          expect(await page.locator('#integration-code').inputValue()).not.toContain(
            'data-aw-statement-url',
          );
          await page.locator('#color-hex').fill('invalid');
          await expect(page.locator('#copy-integration')).toBeDisabled();
          await expect(page.locator('#copy-code')).toBeDisabled();
          await page.locator('#color-hex').fill('#563830');
          await page.locator('#statement-existing').check();
          await page.locator('#statement-url').fill(draft.statementUrl);
        } else await expect(page.locator('#framework-file')).toBeHidden();
      }
      expect(lazy).toHaveLength(1);
      await page.locator('#copy-code').click();
      expect(await page.evaluate(() => Reflect.get(window, 'integrationClipboard'))).toBe(expected);
      await page.locator('#platform').focus();
      await expect(page.locator('#platform')).toBeFocused();
      expect(
        await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'])
          .analyze()
          .then((r) => r.violations),
      ).toEqual([]);
      expect(external).toEqual([]);
      expect(errors).toEqual([]);
    });

for (const language of ['he', 'en'])
  test(`dedicated platform guides and contextual deep links ${language}`, async ({
    page,
    request,
  }) => {
    await page.goto(`/${language}/guides/`);
    for (const [platform] of platforms) {
      const guide = page.locator(`#guide-${platform}`);
      await expect(guide).toBeVisible();
      await expect(guide.locator('.platform-steps li')).toHaveCount(4);
      await guide.locator('summary').click();
      await expect(guide.locator('.platform-create p').first()).toBeVisible();
      const href = await guide.locator('a[href*="?platform="]').getAttribute('href');
      expect((await request.get(href!)).ok()).toBe(true);
    }
    await page.locator('#guide-next a[href*="?platform="]').click();
    await expect(page.locator('#platform')).toHaveValue('next');
    await expect(page.locator('[data-platform="next"]')).toBeVisible();
    await expect(page.locator('#copy-integration')).toBeDisabled();
    await page.goto(`/${language}/?platform=unknown`);
    await expect(page.locator('#platform')).toHaveValue('');
    await expect(page.locator('[data-platform]:visible')).toHaveCount(0);
  });
