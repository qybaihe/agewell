import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:5210',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    reducedMotion: 'reduce'
  },
  projects: [
    {
      name: 'mobile',
      use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
    },
    {
      name: 'desktop',
      use: { viewport: { width: 1280, height: 800 } }
    }
  ],
  webServer: [
    {
      command:
        'node -e "require(\'node:fs\').rmSync(\'data/e2e\',{recursive:true,force:true})" && MODEL_MODE=mock WHATSAPP_MODE=fake ENABLE_DEMO_CONTROLS=true RATE_LIMIT_MAX=1000 COOKIE_SECURE=false PORT=3210 HOST=127.0.0.1 DATA_DIR="$PWD/data/e2e" pnpm --filter @kakisteps/api start',
      url: 'http://127.0.0.1:3210/health',
      reuseExistingServer: false,
      timeout: 120_000
    },
    {
      command:
        'VITE_ENABLE_DESIGN_STATES=true VITE_ENABLE_DEMO_UI=true VITE_API_TARGET=http://127.0.0.1:3210 pnpm --filter @kakisteps/web exec vite --host 127.0.0.1 --port 5210 --strictPort',
      url: 'http://127.0.0.1:5210',
      reuseExistingServer: false,
      timeout: 120_000
    }
  ]
})
