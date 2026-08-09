import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './scripts/ppt-capture',
  timeout: 300_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:5210',
    trace: 'retain-on-failure'
  },
  projects: [{ name: 'ppt-assets', use: { viewport: { width: 390, height: 844 } } }],
  webServer: [
    {
      command:
        'node -e "require(\'node:fs\').rmSync(\'data/ppt-capture\',{recursive:true,force:true})" && MODEL_MODE=mock WHATSAPP_MODE=fake ENABLE_DEMO_CONTROLS=true RATE_LIMIT_MAX=1000 COOKIE_SECURE=false PORT=3210 HOST=127.0.0.1 DATA_DIR="$PWD/data/ppt-capture" pnpm --filter @kakisteps/api start',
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
