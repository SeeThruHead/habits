import type { Store } from "@livestore/livestore"
import { Context } from "effect"
import type { Effect } from "effect"
import type { UserId } from "../kernel/Ids.ts"

export class Stores extends Context.Service<
  Stores,
  {
    forUser(userId: UserId): Effect.Effect<Store>
  }
>()("habits/framework/Stores") {}
