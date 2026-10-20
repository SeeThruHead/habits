import { BunCrypto } from "@effect/platform-bun"
import { Base64Url } from "effect/encoding"
import { Context, DateTime, Effect, Layer, Option, Ref } from "effect"
import { HttpClient, HttpClientError, HttpClientResponse } from "effect/http"
import type { HttpClientRequest } from "effect/http"
import { TestClock, TestCrypto } from "effect/testing"
import { SqlClient } from "effect/sql"
import { migrations } from "../src/app/migrations.ts"
import { Live, Services } from "../src/app/Routes.ts"
import { Catalogue } from "../src/domains/catalogue/Catalogue.ts"
import { CategoryName } from "../src/domains/catalogue/Category.ts"
import { HabitName, withDefaults } from "../src/domains/catalogue/Habit.ts"
import type { Category } from "../src/domains/catalogue/Category.ts"
import type { HabitOptions } from "../src/domains/catalogue/Habit.ts"
import type { Hue } from "../src/domains/catalogue/Hue.ts"
import { Identity } from "../src/domains/identity/Identity.ts"
import { DisplayName, Password, Subject, Username } from "../src/domains/identity/Account.ts"
import * as Database from "../src/framework/Database.ts"
import { Stores } from "../src/framework/Stores.ts"
import { Actor } from "../src/kernel/Actor.ts"
import { Day } from "../src/kernel/Day.ts"
import { PushEndpoint, PushKey } from "../src/domains/notifications/Push.ts"
import type { UserId } from "../src/kernel/Ids.ts"

export const Crypto = TestCrypto.layer("habits").pipe(Layer.provide(BunCrypto.layer))

const broken = () =>
  new ReadableStream({
    start: (controller) => controller.error(new Error("connection reset"))
  })

const answer = (status: number) => {
  if (status === 201) return null
  if (status === 503) return broken()

  return "BadJwtToken"
}

export class PushService extends Context.Service<
  PushService,
  {
    readonly received: Ref.Ref<ReadonlyArray<HttpClientRequest.HttpClientRequest>>
    readonly status: Ref.Ref<number>
  }
>()("test/PushService") {
  static readonly layer = Layer.effect(
    PushService,
    Effect.gen(function* () {
      return PushService.of({
        received: yield* Ref.make<ReadonlyArray<HttpClientRequest.HttpClientRequest>>([]),
        status: yield* Ref.make(201)
      })
    })
  )

  static readonly client = Layer.effect(
    HttpClient.HttpClient,
    Effect.gen(function* () {
      const service = yield* PushService

      return HttpClient.make(
        Effect.fnUntraced(function* (request) {
          yield* Ref.update(service.received, (all) => [...all, request])
          const status = yield* Ref.get(service.status)
          if (status === 0)
            return yield* new HttpClientError.HttpClientError({
              reason: new HttpClientError.TransportError({ request })
            })

          return HttpClientResponse.fromWeb(request, new Response(answer(status), { status }))
        })
      )
    })
  )
}

const Storage = Live.pipe(Layer.provideMerge(Database.layer({ filename: ":memory:", migrations })))

export const Infrastructure = Layer.mergeAll(
  Storage,
  Crypto,
  PushService.client.pipe(Layer.provideMerge(PushService.layer))
)

export const TestServices = Services.pipe(Layer.provideMerge(Infrastructure))

export const now = DateTime.makeUnsafe("2026-10-18T16:00:00Z")

export const atNow = TestClock.setTime(DateTime.toEpochMillis(now))

export const at = (iso: string) => TestClock.setTime(DateTime.toEpochMillis(DateTime.makeUnsafe(iso)))

export const signedIn = Effect.gen(function* () {
  const identity = yield* Identity
  const userId = yield* identity.provisionUser({
    subject: Subject.make("pocket-id|shane"),
    displayName: DisplayName.make("Shane")
  })

  return Actor.of({ userId })
})

export const credentials = {
  username: Username.make("shane"),
  password: Password.make("correct horse battery"),
  displayName: DisplayName.make("Shane")
}

export const asActor =
  (actor: Actor["Service"]) =>
  <A, E, R>(effect: Effect.Effect<A, E, R>): Effect.Effect<A, E, Exclude<R, Actor>> =>
    Effect.provideService(effect, Actor, actor)

export const givenCategory = Effect.fnUntraced(function* (userId: UserId, name = "Fitness", hue: Hue = "sage") {
  const catalogue = yield* Catalogue

  return yield* catalogue.createCategory(userId, { name: CategoryName.make(name), hue })
})

export const givenHabit = Effect.fnUntraced(function* (
  userId: UserId,
  category: Category,
  name = "Gym",
  options: HabitOptions & { readonly kind?: "do" | "avoid" } = {}
) {
  const catalogue = yield* Catalogue
  const { kind, ...rest } = options

  return yield* catalogue.createHabit(
    userId,
    withDefaults(
      {
        categoryId: category.id,
        name: HabitName.make(name),
        kind: kind ?? "do",
        hue: category.hue,
        trackedSince: Day.make("2026-10-18")
      },
      rest
    )
  )
})

export const rowCount = Effect.fnUntraced(function* (table: string) {
  const sql = yield* SqlClient.SqlClient
  const rows = yield* sql<{ readonly n: number }>`SELECT count(*) AS n FROM ${sql(table)}`

  return rows[0]?.n ?? 0
})

export const breakTable = Effect.fnUntraced(function* (table: string) {
  const sql = yield* SqlClient.SqlClient

  yield* sql`DROP TABLE ${sql(table)}`
})

export const someOrFail = <A>(option: Option.Option<A>) =>
  Option.match(option, { onNone: () => Effect.die("expected Some"), onSome: Effect.succeed })

export const aBrowser = Effect.promise(async () => {
  const subtle = globalThis.crypto.subtle
  const pair = await subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])
  const publicBytes = new Uint8Array(await subtle.exportKey("raw", pair.publicKey))
  const secret = Uint8Array.from({ length: 16 }, (_, index) => index * 7)

  return {
    pair,
    publicBytes,
    secret,
    subscription: {
      endpoint: PushEndpoint.make("https://web.push.apple.com/QGuQyavXutnMH"),
      keys: { p256dh: PushKey.make(Base64Url.encode(publicBytes)), auth: PushKey.make(Base64Url.encode(secret)) }
    }
  }
})

export const browserAt = (endpoint: string) =>
  Effect.map(aBrowser, (browser) => ({ ...browser.subscription, endpoint: PushEndpoint.make(endpoint) }))

const eventCount = Effect.fnUntraced(function* (userId: UserId) {
  const sql = yield* SqlClient.SqlClient
  const rows = yield* sql<{ readonly n: number }>`SELECT count(*) AS n FROM framework_events WHERE store_id = ${userId}`

  return rows[0]?.n ?? 0
})

export const loggedEvents = (userId: UserId, expected: number) =>
  Effect.gen(function* () {
    yield* TestClock.adjust("50 millis")
    yield* Effect.yieldNow
    const found = yield* eventCount(userId)
    if (found < expected) return yield* Effect.fail(found)

    return found
  }).pipe(
    Effect.retry({ times: 40 }),
    Effect.catch((found) => Effect.succeed(found))
  )

export const breakStoreTable = Effect.fnUntraced(function* (userId: UserId, table: string) {
  const stores = yield* Stores
  const store = yield* stores.forUser(userId)

  store.query({ query: `DROP TABLE ${table}`, bindValues: {} })
})
