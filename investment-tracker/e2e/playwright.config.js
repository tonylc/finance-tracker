const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { defineConfig, devices } = require('@playwright/test');

const useSystemChrome = !process.env.CI && fs.existsSync('/Applications/Google Chrome.app');

module.exports = defineConfig({
  testDir: '.',
  testMatch: '**/*.spec.js',
  use: {
    baseURL: pathToFileURL(path.resolve(__dirname, '..')).href + '/',
    browserName: 'chromium',
    ...(useSystemChrome ? { channel: 'chrome' } : {}),
    headless: true,
    permissions: ['clipboard-read', 'clipboard-write'],
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
