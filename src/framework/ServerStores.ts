import { makeAdapter } from "@livestore/adapter-node"
import { createStore, provideOtel } from "@livestore/livestore"
import type { LiveStoreSchema } from "@livestore/livestore"
import { Effect, Layer, Scope } from "effect"
import type { UserId } from "../kernel/Ids.ts"
import { EventLog } from "./EventLog.ts"
import * as StoreCache from "./StoreCache.ts"
import { backend } from "./SyncBackend.ts"
import { Stores } from "./Stores.ts"

export const serverClientId = "server"

export const layer = (schema: LiveStoreSchema): Layer.Layer<Stores, never, EventLog> =>
  Layer.effect(
    Stores,
    Effect.gen(function* () {
      const log = yield* EventLog
      const scope = yield* Effect.scope

      const sync = backend(
        Effect.succeed({
          pull: (storeId: string, after: number, live: boolean) => log.pull(storeId, after, live),
          send: (storeId, batch) => Effect.as(log.append(storeId, batch), { backendId: log.backendId })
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

      const forUser = yield* StoreCache.make(make)

      return Stores.of({ forUser })
    })
  )
