// @ts-check
const { defineConfig, devices } = require('@playwright/test')

/** The shop, wherever it runs: E2E_BASE_URL is its address. */
module.exports = defineConfig({
  testDir: './specs',
  timeout: 90000,
  expect: { timeout: 15000 },
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? [['list'], ['junit', { outputFile: 'results/junit.xml' }]] : 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: process.env.E2E_BASE_URL || 'http://127.0.0.1:3000',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
})
