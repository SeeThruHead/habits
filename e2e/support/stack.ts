import { readFileSync } from "node:fs"
import { Schema } from "effect"

export const stackFile = "test-results/e2e-stack.json"

export const Stack = Schema.Struct({ baseUrl: Schema.String, collectorUrl: Schema.String })
export type Stack = typeof Stack.Type

export const decodeStack = Schema.decodeUnknownSync(Schema.fromJsonString(Stack))

export const readStack = (): Stack => decodeStack(readFileSync(stackFile, "utf8"))
