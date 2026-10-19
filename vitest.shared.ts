import type { ViteUserConfig } from "vitest/config"

export const fullCoverage = (include: ReadonlyArray<string>, exclude: ReadonlyArray<string> = []) =>
  ({
    enabled: true,
    provider: "istanbul",
    include: [...include],
    exclude: ["**/*.test.ts", "**/*.stories.ts", ...exclude],
    reporter: ["text-summary", "json-summary"],
    thresholds: { lines: 100, branches: 100, functions: 100, statements: 100 }
  }) satisfies NonNullable<NonNullable<ViteUserConfig["test"]>["coverage"]>
