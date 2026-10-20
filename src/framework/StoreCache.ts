import type { Store } from "@livestore/livestore"
import { Effect, SynchronizedRef } from "effect"
import type { UserId } from "../kernel/Ids.ts"

export const make = Effect.fnUntraced(function* (open: (userId: UserId) => Effect.Effect<Store>) {
  const stores = yield* SynchronizedRef.make<ReadonlyMap<string, Store>>(new Map())

  return (userId: UserId): Effect.Effect<Store> =>
    SynchronizedRef.modifyEffect(stores, (known) => {
      const found = known.get(userId)
      if (found !== undefined) return Effect.succeed([found, known] as const)

      return Effect.map(open(userId), (store) => [store, new Map([...known, [userId, store]])] as const)
    })
})
