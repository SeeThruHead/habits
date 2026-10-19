import type { ViteUserConfig } from "vitest/config"
import { isPureDomainModule } from "./lint/layout.ts"

export const fullCoverage = (include: ReadonlyArray<string>, exclude: ReadonlyArray<string> = []) =>
  ({
    enabled: true,
    provider: "istanbul",
    include: [...include],
    exclude: ["**/*.test.ts", "**/*.testing.ts", "**/*.stories.ts", ...exclude],
    reporter: ["text-summary", "json-summary"],
    thresholds: { lines: 100, branches: 100, functions: 100, statements: 100 }
  }) satisfies NonNullable<NonNullable<ViteUserConfig["test"]>["coverage"]>

export const pureDomainModules: ReadonlyArray<string> = [...new Bun.Glob("src/domains/*/*.ts").scanSync(".")]
  .filter((path) => !path.endsWith(".test.ts"))
  .filter((path) => isPureDomainModule(path.replace(/^src\//, "")))
  .toSorted()

export const pureDomainTests: ReadonlyArray<string> = pureDomainModules.map((path) => path.replace(/\.ts$/, ".test.ts"))
