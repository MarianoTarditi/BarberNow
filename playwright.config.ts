import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 30_000,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:3000",
    headless: true,
  },
  webServer: {
    command: "node ./node_modules/next/dist/bin/next dev",
    port: 3000,
    reuseExistingServer: true,
    timeout: 120_000,
    env: {
      ...process.env,
      STORAGE_MODE: "memory",
      SMTP_MODE: "fake",
      ADMIN_EMAIL: "zurdotarditi@gmail.com",
      ADMIN_PASSWORD_HASH:
        "scrypt$N=16384,r=8,p=1$vBtmrWZu+kK/jaY52c8+dg==$0acybncp0VKuOWsYYs8Rjqu+ONAHyYIQipaXrrj3iFwECqUHBJlAmVWzvrkGD/ZIbMj91ZRgWWTJQk6Vmk4wXg==",
    },
  },
});
