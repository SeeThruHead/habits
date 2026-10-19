import { BunCrypto } from "@effect/platform-bun"
import { DateTime, Effect, Layer, Option } from "effect"
import { TestClock, TestCrypto } from "effect/testing"
import { SqlClient } from "effect/sql"
import { migrations } from "../src/app/migrations.ts"
import { Services } from "../src/app/Routes.ts"
import { Catalogue } from "../src/domains/catalogue/Catalogue.ts"
import { CategoryName } from "../src/domains/catalogue/Category.ts"
import { HabitName, withDefaults } from "../src/domains/catalogue/Habit.ts"
import type { Category } from "../src/domains/catalogue/Category.ts"
import type { HabitOptions } from "../src/domains/catalogue/Habit.ts"
import type { Hue } from "../src/domains/catalogue/Hue.ts"
import { Identity } from "../src/domains/identity/Identity.ts"
import { DisplayName, Password, Subject, Username } from "../src/domains/identity/Account.ts"
import * as Database from "../src/framework/Database.ts"
import { Actor } from "../src/kernel/Actor.ts"
import { Day } from "../src/kernel/Day.ts"
import type { UserId } from "../src/kernel/Ids.ts"

export const Crypto = TestCrypto.layer("habits").pipe(Layer.provide(BunCrypto.layer))

export const Infrastructure = Layer.mergeAll(Database.layer({ filename: ":memory:", migrations }), Crypto)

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
