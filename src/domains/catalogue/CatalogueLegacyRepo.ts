import { Cause, Context, Effect, Layer, Schema } from "effect"
import { SqlClient, SqlError, SqlSchema } from "effect/sql"
import { encoded } from "../../framework/Live.ts"
import type { Encoded } from "../../framework/Live.ts"
import { UserId } from "../../kernel/Ids.ts"
import { CatalogueRepoError, CategoryRow, HabitRow, toHabit } from "./CatalogueRepo.ts"
import { events } from "./Events.ts"

const repoError = Effect.mapError(
  (cause: SqlError.SqlError | Schema.SchemaError | Cause.NoSuchElementError) => new CatalogueRepoError({ cause })
)

const CategoryWithTime = Schema.Struct({ ...CategoryRow.fields, created_at: Schema.String })

const HabitWithTime = Schema.Struct({ ...HabitRow.fields, created_at: Schema.String })

export class CatalogueLegacyRepo extends Context.Service<
  CatalogueLegacyRepo,
  { eventsFor(userId: UserId): Effect.Effect<ReadonlyArray<Encoded>, CatalogueRepoError> }
>()("habits/domains/catalogue/CatalogueLegacyRepo") {
  static readonly layer: Layer.Layer<CatalogueLegacyRepo, never, SqlClient.SqlClient> = Layer.effect(
    CatalogueLegacyRepo,
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient

      const categoriesOf = SqlSchema.findAll({
        Request: UserId,
        Result: CategoryWithTime,
        execute: (userId) =>
          sql`SELECT id, name, hue, created_at FROM catalogue_categories WHERE user_id = ${userId} AND archived_at IS NULL ORDER BY created_at, rowid`
      })

      const habitsOf = SqlSchema.findAll({
        Request: UserId,
        Result: HabitWithTime,
        execute: (userId) => sql`SELECT * FROM catalogue_habits WHERE user_id = ${userId} ORDER BY created_at, rowid`
      })

      const habitEvents = (row: typeof HabitWithTime.Type) =>
        Effect.all([
          encoded(events.habitCreated, { habit: { ...toHabit(row), archived: false }, createdAt: row.created_at }),
          ...(row.archived_at === null
            ? []
            : [encoded(events.habitArchived, { habitId: row.id, archivedAt: row.archived_at })])
        ])

      const eventsFor = Effect.fn("CatalogueLegacyRepo.eventsFor")(function* (userId: UserId) {
        const categories = yield* Effect.forEach(yield* categoriesOf(userId), (row) =>
          encoded(events.categoryCreated, {
            category: { id: row.id, name: row.name, hue: row.hue },
            createdAt: row.created_at
          })
        )
        const habits = yield* Effect.forEach(yield* habitsOf(userId), habitEvents)

        return [...categories, ...habits.flat()]
      }, repoError)

      return CatalogueLegacyRepo.of({ eventsFor })
    })
  )
}
