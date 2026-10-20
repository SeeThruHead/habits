import { makeAdapter } from "@livestore/adapter-node"
import { createStore, provideOtel } from "@livestore/livestore"
import type { LiveStoreSchema, Store } from "@livestore/livestore"
import { Effect, Layer, Scope, SynchronizedRef } from "effect"
import type { UserId } from "../kernel/Ids.ts"
import { EventLog } from "./EventLog.ts"
import { backend } from "./SyncBackend.ts"
import { Stores } from "./Stores.ts"

export const serverClientId = "server"

export const layer = (schema: LiveStoreSchema): Layer.Layer<Stores, never, EventLog> =>
  Layer.effect(
    Stores,
    Effect.gen(function* () {
      const log = yield* EventLog
      const scope = yield* Effect.scope
      const open = yield* SynchronizedRef.make<ReadonlyMap<string, Store>>(new Map())

      const sync = backend(
        Effect.succeed({
          pull: (storeId: string, after: number, live: boolean) => log.pull(storeId, after, live),
          send: (storeId, batch) => log.append(storeId, batch)
        })
      )

      const make = (storeId: UserId) =>
        createStore({
          schema,
          storeId,
          disableDevtools: true,
          adapter: makeAdapter({
            storage: { type: "in-memory" },
            clientId: serverClientId,
            sync: { backend: sync, initialSyncOptions: { _tag: "Blocking", timeout: 10000 } }
          })
        }).pipe(provideOtel({}), Effect.orDie, Scope.provide(scope))

      const forUser = (userId: UserId) =>
        SynchronizedRef.modifyEffect(open, (stores) => {
          const found = stores.get(userId)
          if (found !== undefined) return Effect.succeed([found, stores] as const)

          return Effect.map(make(userId), (store) => [store, new Map([...stores, [userId, store]])] as const)
        })

      return Stores.of({ forUser })
    })
  )
