import { Effect } from "effect"
import { SqlClient, SqlError } from "effect/sql"
import { Actor } from "../kernel/Actor.ts"
import type * as Action from "./Action.ts"
import { attributesOf } from "./ActionSpan.ts"
import { afterSuccess } from "./Live.ts"
import { Outbox } from "./Outbox.ts"

export type Handler<A extends Action.Definition, R> = {
  readonly action: A
  readonly run: (
    input: Action.Input<A>
  ) => Effect.Effect<Action.Success<A>, Action.Failure<A>, R | Actor | SqlClient.SqlClient | Outbox>
}

export const transaction = Effect.fnUntraced(function* <A, E, R>(effect: Effect.Effect<A, E, R>) {
  const sql = yield* SqlClient.SqlClient

  return yield* sql.withTransaction(effect).pipe(Effect.catchIf(SqlError.isSqlError, (error) => Effect.die(error)))
})

export const make = <A extends Action.Definition, R>(
  action: A,
  body: (input: Action.Input<A>) => Effect.Effect<Action.Success<A>, Action.Failure<A>, R>
): Handler<A, R> => ({
  action,
  run: Effect.fn(action.name)(
    function* (input: Action.Input<A>) {
      const outbox = yield* Outbox
      const result = yield* afterSuccess(transaction(body(input)))

      yield* action.kind === "command" ? outbox.wake : Effect.void

      return result
    },
    (effect, input) =>
      Effect.onExit(effect, (exit) =>
        Effect.flatMap(Actor, (actor) =>
          Effect.annotateCurrentSpan(
            attributesOf({ action: action.name, kind: action.kind, userId: actor.userId, input, exit })
          )
        )
      )
  )
})
