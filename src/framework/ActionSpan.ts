import { Cause, Exit, Option, Schema } from "effect"

export type Value = string | number | boolean

export type Attributes = Readonly<Record<string, Value>>

const isValue = (value: unknown): value is Value =>
  typeof value === "string" || typeof value === "number" || typeof value === "boolean"

const entriesOf = (prefix: string, value: unknown): ReadonlyArray<readonly [string, Value]> => {
  if (isValue(value)) return [[prefix, value]]
  if (Array.isArray(value)) return [[`${prefix}.length`, value.length]]
  if (typeof value !== "object" || value === null) return []

  return Object.entries(value).flatMap(([key, inner]) => entriesOf(`${prefix}.${key}`, inner))
}

export const flatten = (prefix: string, value: unknown): Attributes => Object.fromEntries(entriesOf(prefix, value))

const Tagged = Schema.Struct({ _tag: Schema.String })

const errorOf = (error: unknown): Attributes => {
  const { _tag: tag, ...fields } = Schema.is(Tagged)(error) ? error : { _tag: "UnknownError" }

  return { "error.tag": tag, ...flatten("error", fields) }
}

export const outcomeOf = <A, E>(exit: Exit.Exit<A, E>): Attributes => {
  if (Exit.isSuccess(exit)) return { outcome: "ok" }
  const error = Cause.findErrorOption(exit.cause)
  if (Option.isSome(error)) return { outcome: "rejected", ...errorOf(error.value) }
  if (Cause.hasInterruptsOnly(exit.cause)) return { outcome: "interrupted" }

  return { outcome: "failed", "error.tag": "Defect" }
}

export const attributesOf = <A, E>(options: {
  readonly action: string
  readonly kind: string
  readonly userId: string
  readonly input: unknown
  readonly exit: Exit.Exit<A, E>
}): Attributes => ({
  action: options.action,
  "action.kind": options.kind,
  "user.id": options.userId,
  ...flatten("input", options.input),
  ...outcomeOf(options.exit)
})
