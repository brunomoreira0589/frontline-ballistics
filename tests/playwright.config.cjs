const { defineConfig } = require('playwright/test');
const custom = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
module.exports = defineConfig({
  testDir: './e2e',
  timeout: 90000,
  expect: { timeout: 10000, toHaveScreenshot: { maxDiffPixelRatio: 0.005, threshold: 0.2 } },
  workers: 1,
  retries: 0,
  forbidOnly: !!process.env.CI,
  updateSnapshots: 'none',
  snapshotPathTemplate: '{testDir}/snapshots/{platform}/{projectName}/{arg}{ext}',
  reporter: [['list'], ['html', {open: 'never'}], ['json', {outputFile: 'test-results/results.json'}]],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    browserName: 'chromium',
    serviceWorkers: 'block',
    contextOptions: {reducedMotion: 'reduce'},
    deviceScaleFactor: 1,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: custom ? {executablePath: custom} : {}
  },
  projects: [
    {name:'desktop', use:{viewport:{width:1366,height:768}}},
    {name:'mobile', use:{viewport:{width:844,height:390},isMobile:true,hasTouch:true}},
    {name:'mobile-compact', use:{viewport:{width:780,height:360},isMobile:true,hasTouch:true}}
  ],
  webServer: {command: 'node server.cjs', url: 'http://127.0.0.1:4173', reuseExistingServer: false, timeout: 15000}
});
