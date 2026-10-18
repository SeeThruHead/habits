import { Effect } from "effect";
import { SqlClient, SqlError } from "effect/sql";
import { Actor } from "../kernel/Actor.ts";
import type * as Action from "./Action.ts";
import { Outbox } from "./Outbox.ts";

export type Handler<A extends Action.Definition, R> = {
  readonly action: A;
  readonly run: (
    input: Action.Input<A>,
  ) => Effect.Effect<
    Action.Success<A>,
    Action.Failure<A>,
    R | Actor | SqlClient.SqlClient | Outbox
  >;
};

export const make = <A extends Action.Definition, R>(
  action: A,
  body: (input: Action.Input<A>) => Effect.Effect<Action.Success<A>, Action.Failure<A>, R>,
): Handler<A, R> => ({
  action,
  run: Effect.fn(action.name)(function* (input: Action.Input<A>) {
    const sql = yield* SqlClient.SqlClient;
    const actor = yield* Actor;
    const outbox = yield* Outbox;

    yield* Effect.annotateCurrentSpan({
      "habits.user_id": actor.userId,
      "habits.action.kind": action.kind,
    });

    const result = yield* sql
      .withTransaction(body(input))
      .pipe(Effect.catchIf(SqlError.isSqlError, (error) => Effect.die(error)));

    yield* action.kind === "command" ? outbox.wake : Effect.void;

    return result;
  }),
});
