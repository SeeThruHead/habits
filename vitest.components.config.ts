import stylex from "@stylexjs/unplugin/vite"
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin"
import { playwright } from "@vitest/browser-playwright"
import { defineConfig } from "vitest/config"

export default defineConfig({
  plugins: [stylex({ devMode: "full" }), storybookTest({ configDir: ".storybook" })],
  test: {
    name: "components",
    browser: { enabled: true, headless: true, provider: playwright(), instances: [{ browser: "chromium" }] }
  }
})
