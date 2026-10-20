import { BrowserCrypto } from "@effect/platform-browser"
import { makeAdapter } from "@livestore/adapter-node"
import { createStore, provideOtel } from "@livestore/livestore"
import type { LiveStoreSchema } from "@livestore/livestore"
import { DateTime, Effect, Layer, Option, Ref, Scope, Stream } from "effect"
import { KeyValueStore } from "effect/persistence"
import { schema as liveSchema } from "../src/app/LiveSchema.ts"
import * as LocalDays from "../src/client/api/LocalDays.ts"
import { LocalLog } from "../src/client/api/LocalLog.ts"
import { LocalStore, NotSignedIn } from "../src/client/api/LocalStore.ts"
import { Catalogue } from "../src/domains/catalogue/Catalogue.ts"
import { events as catalogue } from "../src/domains/catalogue/Events.ts"
import type { Category } from "../src/domains/catalogue/Category.ts"
import type { Habit } from "../src/domains/catalogue/Habit.ts"
import { Dashboards } from "../src/domains/dashboards/Dashboards.ts"
import { Tracking } from "../src/domains/tracking/Tracking.ts"
import * as StoreCache from "../src/framework/StoreCache.ts"
import type { UserId } from "../src/kernel/Ids.ts"

const schema: LiveStoreSchema = liveSchema

const memory: Layer.Layer<LocalStore> = Layer.effect(
  LocalStore,
  Effect.gen(function* () {
    const scope = yield* Effect.scope
    const current = yield* Ref.make(Option.none<UserId>())

    const make = (userId: UserId) =>
      createStore({
        schema,
        storeId: userId,
        disableDevtools: true,
        adapter: makeAdapter({ storage: { type: "in-memory" }, clientId: "phone" })
      }).pipe(provideOtel({}), Effect.orDie, Scope.provide(scope))

    const storeFor = yield* StoreCache.make(make)

    return LocalStore.of({
      use: (userId) => Effect.tap(storeFor(userId), () => Ref.set(current, Option.some(userId))),
      user: Effect.flatMap(Ref.get(current), (found) =>
        Option.match(found, { onNone: () => Effect.fail(new NotSignedIn()), onSome: Effect.succeed })
      ),
      changes: () => Stream.empty,
      online: () => Stream.make(true)
    })
  })
)

const Saved = LocalLog.layer.pipe(Layer.provide([KeyValueStore.layerMemory, BrowserCrypto.layer]))

export const Phone = Layer.mergeAll(Catalogue.layer, Tracking.layer, Dashboards.layer, LocalDays.layer).pipe(
  Layer.provide(LocalStore.stores),
  Layer.provideMerge(memory),
  Layer.provideMerge(Saved),
  Layer.provideMerge(BrowserCrypto.layer)
)

export const seeded = Effect.fnUntraced(function* (
  userId: UserId,
  data: { readonly categories: ReadonlyArray<Category>; readonly habits: ReadonlyArray<Habit> }
) {
  const local = yield* LocalStore
  const store = yield* local.use(userId)
  const at = DateTime.formatIso(DateTime.makeUnsafe("2026-01-01T00:00:00Z"))

  store.commit(
    ...data.categories.map((category) => catalogue.categoryCreated({ category, createdAt: at })),
    ...data.habits.map((habit) => catalogue.habitCreated({ habit, createdAt: at }))
  )
})
