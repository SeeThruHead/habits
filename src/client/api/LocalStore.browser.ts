import LiveStoreSharedWorker from "@livestore/adapter-web/shared-worker?sharedworker"
import { makePersistedAdapter } from "@livestore/adapter-web"
import { createStore, provideOtel, queryDb } from "@livestore/livestore"
import type { LiveStoreSchema } from "@livestore/livestore"
import { Effect, Layer, Option, Queue, Ref, Schema, Scope, Stream } from "effect"
import { schema as liveSchema } from "../../app/LiveSchema.ts"
import * as StoreCache from "../../framework/StoreCache.ts"
import type { UserId } from "../../kernel/Ids.ts"
import { LocalStore, NotSignedIn } from "./LocalStore.ts"
import LiveStoreWorker from "./livestore.worker.ts?worker"

const schema: LiveStoreSchema = liveSchema

const tables = ["catalogue_categories", "catalogue_habits", "tracking_entries", "dashboards_boards"]

const everything = tables.map((table) =>
  queryDb({ query: `SELECT * FROM ${table}`, schema: Schema.Array(Schema.Unknown) }, { label: table })
)

export const layer: Layer.Layer<LocalStore> = Layer.effect(
  LocalStore,
  Effect.gen(function* () {
    const scope = yield* Effect.scope
    const current = yield* Ref.make(Option.none<UserId>())

    const make = (userId: UserId) =>
      createStore({
        schema,
        storeId: userId,
        disableDevtools: true,
        adapter: makePersistedAdapter({
          storage: { type: "opfs" },
          worker: LiveStoreWorker,
          sharedWorker: LiveStoreSharedWorker
        })
      }).pipe(provideOtel({}), Effect.orDie, Scope.provide(scope))

    const storeFor = yield* StoreCache.make(make)

    const use = (userId: UserId) => Effect.tap(storeFor(userId), () => Ref.set(current, Option.some(userId)))

    const user = Effect.flatMap(Ref.get(current), (found) =>
      Option.match(found, { onNone: () => Effect.fail(new NotSignedIn()), onSome: Effect.succeed })
    )

    const changes = (userId: UserId) =>
      Stream.unwrap(
        Effect.map(storeFor(userId), (store) =>
          Stream.callback<void>((queue) =>
            Effect.acquireRelease(
              Effect.sync(() =>
                everything.map((query) => store.subscribe(query, () => Queue.offerUnsafe(queue, undefined)))
              ),
              (unsubscribes) => Effect.sync(() => unsubscribes.forEach((unsubscribe) => unsubscribe()))
            )
          )
        )
      )

    const online = (userId: UserId) =>
      Stream.unwrap(
        Effect.map(storeFor(userId), (store) =>
          store.networkStatus.changes.pipe(Stream.map((status) => status.isConnected))
        )
      )

    return LocalStore.of({ use, user, changes, online })
  })
)
