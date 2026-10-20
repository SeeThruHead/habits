import { assert, describe, it } from "@effect/vitest"
import { Predicate } from "effect"
import * as Account from "../features/account/contract.ts"
import * as Dashboards from "../features/dashboards/contract.ts"
import * as Habits from "../features/habits/contract.ts"
import * as Log from "../features/log/contract.ts"
import * as Notifications from "../features/notifications/contract.ts"
import * as Progress from "../features/progress/contract.ts"
import { Api } from "./Api.ts"
import { Tools } from "./Tools.ts"

const isAction = (value: unknown): value is { readonly name: string } =>
  Predicate.hasProperty(value, "rpc") && Predicate.hasProperty(value, "tool") && Predicate.hasProperty(value, "name")

const actions = [Account, Dashboards, Habits, Log, Notifications, Progress]
  .flatMap((contract) => Object.values(contract).filter(isAction))
  .map((action) => action.name)
  .toSorted()

const browserOnly = new Set([
  "CreateApiToken",
  "RevokeApiToken",
  "GetPushKey",
  "EnablePush",
  "DisablePush",
  "SyncEntries"
])

describe("actions", () => {
  it("every action in a contract is served over RPC", () => {
    assert.deepStrictEqual([...Api.requests.keys()].toSorted(), actions)
  })

  it("every action is an MCP tool too, except the few only a browser can use", () => {
    assert.deepStrictEqual(
      Object.keys(Tools.tools).toSorted(),
      actions.filter((name) => !browserOnly.has(name))
    )
  })
})
