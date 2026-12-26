// SPDX-License-Identifier: MPL-2.0
import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests',
  testMatch: /.*\.spec\.ts/,
  fullyParallel: true,
  workers: process.platform === 'win32' ? 1 : 3,
  retries: 0,
  timeout: 30000,
  expect: { timeout: 6000, toHaveScreenshot: { maxDiffPixelRatio: 0.005 } },
  reporter: [
    ['list'],
    ['json', { outputFile: 'test-results/report.json' }],
    ['html', { open: 'never' }],
  ],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    viewport: { width: 1280, height: 900 },
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'firefox', use: { browserName: 'firefox' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
  webServer: [
    {
      command: 'npm run serve:test',
      url: 'http://127.0.0.1:4173',
      reuseExistingServer: false,
      timeout: 60000,
    },
    {
      command: 'npm run serve:next',
      url: 'http://127.0.0.1:4175',
      reuseExistingServer: false,
      timeout: 60000,
    },
  ],
});
