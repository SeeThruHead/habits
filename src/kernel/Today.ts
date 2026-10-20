import { Context } from "effect"
import type { Effect } from "effect"
import type { Day } from "./Day.ts"
import type { UserId } from "./Ids.ts"

export class Today extends Context.Service<
  Today,
  {
    of(userId: UserId): Effect.Effect<Day>
  }
>()("habits/kernel/Today") {}
