import { defineConfig } from "vitest/config"
import { fullCoverage, pureDomainModules, pureDomainTests } from "./vitest.shared.ts"

export default defineConfig({
  test: {
    name: "server",
    include: [
      "src/framework/**/*.test.ts",
      "src/domains/**/*.test.ts",
      "src/features/**/*.test.ts",
      "src/app/**/*.test.ts",
      "test/**/*.test.ts"
    ],
    exclude: [...pureDomainTests],
    sequence: { concurrent: false },
    coverage: {
      ...fullCoverage(
        ["src/framework/**", "src/domains/**", "src/features/**", "src/app/**"],
        [...pureDomainModules, "src/app/server.ts"]
      ),
      reportsDirectory: "coverage/server"
    }
  }
})
