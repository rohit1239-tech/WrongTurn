import { defineConfig, devices } from '@playwright/test'
const baseURL = 'http://127.0.0.1:4173'
const preview = 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort'
export default defineConfig({
  testDir: './tests/e2e',
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: process.env.WRONGTURN_PREBUILT === '1' ? preview : `npm run build && ${preview}`,
    url: baseURL,
    reuseExistingServer: false,
  },
})
