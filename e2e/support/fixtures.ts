import { writeFileSync } from "node:fs"
import { expect } from "@playwright/test"
import { test as base } from "playwright-bdd"
import { readStack } from "./stack.ts"
import { names, render, spansOf, tracesOf } from "./traces.ts"
import type { Trace } from "./traces.ts"

export type Traces = {
  readonly all: () => Promise<ReadonlyArray<Trace>>
  readonly expectTrace: (root: string, includes: ReadonlyArray<string>) => Promise<Trace>
}

export type User = { readonly username: string; readonly password: string }

const batchesAt = async (collectorUrl: string): Promise<ReadonlyArray<unknown>> => {
  const response = await fetch(new URL("batches", collectorUrl))
  const body: unknown = await response.json()

  return Array.isArray(body) ? body : []
}

const contains = (trace: Trace, root: string, includes: ReadonlyArray<string>): boolean => {
  if (trace.root?.name !== root) return false

  return includes.every((name) => names(trace).has(name))
}

const usernameFor = (testId: string, project: string): string =>
  `${project.slice(0, 3)}${testId.replace(/[^a-z0-9]/g, "").slice(-24)}`

const hidePush = () => Reflect.deleteProperty(globalThis, "PushManager")

export const test = base.extend<{ traces: Traces; user: User }>({
  baseURL: async ({}, use) => use(readStack().baseUrl),
  context: async ({ playwright, browserName, baseURL }, use, testInfo) => {
    const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = testInfo.project.use
    const context = await playwright[browserName].launchPersistentContext(testInfo.outputPath("profile"), {
      ...(baseURL === undefined ? {} : { baseURL }),
      ...(viewport === undefined ? {} : { viewport }),
      ...(userAgent === undefined ? {} : { userAgent }),
      ...(deviceScaleFactor === undefined ? {} : { deviceScaleFactor }),
      ...(isMobile === undefined ? {} : { isMobile }),
      ...(hasTouch === undefined ? {} : { hasTouch })
    })
    if (browserName === "webkit") await context.addInitScript(hidePush)
    await use(context)
    await context.close()
  },
  page: async ({ context }, use) => use(context.pages()[0] ?? (await context.newPage())),
  user: async ({}, use, testInfo) =>
    use({ username: usernameFor(testInfo.testId, testInfo.project.name), password: "correct horse battery" }),
  traces: async ({}, use, testInfo) => {
    const { collectorUrl } = readStack()
    const skip = (await batchesAt(collectorUrl)).length
    const all = async () => tracesOf(spansOf((await batchesAt(collectorUrl)).slice(skip)))
    const expectTrace = async (root: string, includes: ReadonlyArray<string>) => {
      const wanted = `a ${root} trace containing ${includes.join(", ")}`
      const find = async () => (await all()).findLast((trace) => contains(trace, root, includes))
      await expect.poll(find, { message: wanted, timeout: 15_000 }).toBeDefined()
      const trace = await find()
      if (trace === undefined) throw new Error(`expected ${wanted}`)

      return trace
    }

    await use({ all, expectTrace })

    const report = (await all()).map(render).join("\n\n")
    writeFileSync(testInfo.outputPath("traces.txt"), report)
    await testInfo.attach("traces", { body: report, contentType: "text/plain" })
  }
})
