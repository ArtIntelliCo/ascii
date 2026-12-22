import { defineConfig, devices } from '@playwright/test';

const phone = { viewport: { width: 390, height: 844 }, locale: 'uk-UA', timezoneId: 'Europe/Kyiv', baseURL: 'http://localhost:4399' };
export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  fullyParallel: true,
  workers: 4,
  reporter: 'line',
  use: phone,
  projects: [
    { name: 'chromium', use: { launchOptions: { args: process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu'] : [] }, ...devices['Desktop Chrome'], ...phone } },
    { name: 'webkit', use: { ...devices['Desktop Safari'], ...phone } },
  ],
  webServer: { command: 'npx vite preview --outDir dist --port 4399 --strictPort --bypass-lock', url: 'http://localhost:4399/s/tree/', reuseExistingServer: false },
});
