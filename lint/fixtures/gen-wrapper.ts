import { Effect } from "effect"
export const wrapped = (n: number) => Effect.gen(function* () {
  return yield* Effect.succeed(n)
})
