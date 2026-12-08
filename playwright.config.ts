import {defineConfig, devices} from '@playwright/test'
export default defineConfig({
  testDir:'./tests',
  testMatch:'**/*.spec.ts',
  use:{baseURL:'http://localhost:3000',launchOptions:{executablePath:process.env.CHROMIUM_PATH||undefined}},
  webServer:{command:'npm run preview',url:'http://localhost:3000',reuseExistingServer:true},
  projects:[{name:'desktop',use:{...devices['Desktop Chrome'],viewport:{width:1440,height:1000}}},{name:'mobile',use:{...devices['Pixel 7']}}]
})
