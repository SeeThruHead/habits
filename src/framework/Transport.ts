import { Effect, Option } from "effect";
import type { SqlClient } from "effect/sql";
import { Actor } from "../kernel/Actor.ts";
import type * as Action from "./Action.ts";
import type { Handler } from "./Handler.ts";
import type { Outbox } from "./Outbox.ts";

export const tool = <A extends Action.Definition, R>(handler: Handler<A, R>) =>
  Effect.gen(function* () {
    const context = yield* Effect.context<Exclude<R | SqlClient.SqlClient | Outbox, Actor>>();

    return Effect.fn(`Mcp.${handler.action.name}`)(function* (params: Action.Input<A>) {
      const actor = yield* Effect.serviceOption(Actor);
      if (Option.isNone(actor))
        return yield* Effect.die("MCP tool call reached a handler without an authenticated actor");

      return yield* handler
        .run(params)
        .pipe(Effect.provideService(Actor, actor.value), Effect.provideContext(context));
    });
  });
