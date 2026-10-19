import { defineConfig } from "vitest/config"
import { fullCoverage, pureDomainModules, pureDomainTests } from "./vitest.shared.ts"

export default defineConfig({
  test: {
    name: "logic",
    include: [
      "src/kernel/**/*.test.ts",
      ...pureDomainTests,
      "src/client/lib/**/*.test.ts",
      "src/client/pages/**/*.test.ts",
      "src/client/app/**/*.test.ts",
      "lint/**/*.test.ts",
      "tools/**/*.test.ts"
    ],
    coverage: {
      ...fullCoverage([
        "src/kernel/**",
        ...pureDomainModules,
        "src/client/lib/**",
        "src/client/pages/**/update.ts",
        "src/client/pages/**/model.ts",
        "src/client/app/**/update.ts",
        "src/client/app/selectors.ts",
        "tools/attribution.ts"
      ]),
      reportsDirectory: "coverage/logic"
    }
  }
})
