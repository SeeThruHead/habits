import { Context, DateTime, Effect, Layer, Option, Schema } from "effect"
import { SqlClient, SqlError, SqlSchema } from "effect/sql"
import { Day } from "../../kernel/Day.ts"
import { AuditId, CategoryId, HabitId, UserId } from "../../kernel/Ids.ts"
import { Category, CategoryName } from "./Category.ts"
import { Change } from "./Change.ts"
import { Habit, HabitKind, HabitName, Measure, PerWeek, RestDays, Slot, Target, Unit, Weight } from "./Habit.ts"
import { Hue } from "./Hue.ts"

export class CatalogueRepoError extends Schema.TaggedError<CatalogueRepoError, { readonly brand: unique symbol }>()(
  "CatalogueRepoError",
  { cause: Schema.Defect() }
) {}

const repoError = Effect.mapError((cause: SqlError.SqlError | Schema.SchemaError) => new CatalogueRepoError({ cause }))

const CategoryRow = Schema.Struct({ id: CategoryId, name: CategoryName, hue: Hue })

const HabitRow = Schema.Struct({
  id: HabitId,
  category_id: CategoryId,
  name: HabitName,
  kind: HabitKind,
  measure: Measure,
  target: Target,
  unit: Unit,
  per_week: PerWeek,
  rest_days: RestDays,
  slot: Slot,
  weight: Weight,
  streak: Schema.Int,
  make_up: Schema.Int,
  hue: Hue,
  tracked_since: Day,
  archived_at: Schema.NullOr(Schema.String)
})

const toHabit = (row: typeof HabitRow.Type): Habit => ({
  id: row.id,
  categoryId: row.category_id,
  name: row.name,
  kind: row.kind,
  measure: row.measure,
  target: row.target,
  unit: row.unit,
  perWeek: row.per_week,
  restDays: row.rest_days,
  slot: row.slot,
  weight: row.weight,
  streak: row.streak === 1,
  makeUp: row.make_up === 1,
  hue: row.hue,
  trackedSince: row.tracked_since,
  archived: row.archived_at !== null
})

const iso = DateTime.formatIso

export class CatalogueRepo extends Context.Service<
  CatalogueRepo,
  {
    insertCategory(userId: UserId, category: Category, now: DateTime.Utc): Effect.Effect<void, CatalogueRepoError>
    updateCategory(userId: UserId, category: Category): Effect.Effect<void, CatalogueRepoError>
    findCategory(userId: UserId, id: CategoryId): Effect.Effect<Option.Option<Category>, CatalogueRepoError>
    listCategories(userId: UserId): Effect.Effect<ReadonlyArray<Category>, CatalogueRepoError>
    insertHabit(userId: UserId, habit: Habit, now: DateTime.Utc): Effect.Effect<void, CatalogueRepoError>
    updateHabit(userId: UserId, habit: Habit): Effect.Effect<void, CatalogueRepoError>
    archiveHabit(userId: UserId, id: HabitId, now: DateTime.Utc): Effect.Effect<void, CatalogueRepoError>
    findHabit(userId: UserId, id: HabitId): Effect.Effect<Option.Option<Habit>, CatalogueRepoError>
    listHabits(userId: UserId, includeArchived: boolean): Effect.Effect<ReadonlyArray<Habit>, CatalogueRepoError>
    insertAudit(entry: {
      readonly id: AuditId
      readonly userId: UserId
      readonly subjectId: string
      readonly change: Change
      readonly now: DateTime.Utc
    }): Effect.Effect<void, CatalogueRepoError>
  }
>()("habits/domains/catalogue/CatalogueRepo") {
  static readonly layer: Layer.Layer<CatalogueRepo, never, SqlClient.SqlClient> = Layer.effect(
    CatalogueRepo,
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient

      const categoryById = SqlSchema.findOneOption({
        Request: Schema.Struct({ userId: UserId, id: CategoryId }),
        Result: CategoryRow,
        execute: ({ userId, id }) =>
          sql`SELECT id, name, hue FROM catalogue_categories WHERE user_id = ${userId} AND id = ${id} AND archived_at IS NULL`
      })

      const categoriesOf = SqlSchema.findAll({
        Request: UserId,
        Result: CategoryRow,
        execute: (userId) =>
          sql`SELECT id, name, hue FROM catalogue_categories WHERE user_id = ${userId} AND archived_at IS NULL ORDER BY created_at, rowid`
      })

      const habitById = SqlSchema.findOneOption({
        Request: Schema.Struct({ userId: UserId, id: HabitId }),
        Result: HabitRow,
        execute: ({ userId, id }) =>
          sql`SELECT * FROM catalogue_habits WHERE user_id = ${userId} AND id = ${id} AND archived_at IS NULL`
      })

      const habitsOf = SqlSchema.findAll({
        Request: Schema.Struct({ userId: UserId, includeArchived: Schema.Boolean }),
        Result: HabitRow,
        execute: ({ userId, includeArchived }) =>
          sql`SELECT * FROM catalogue_habits WHERE user_id = ${userId} AND (${includeArchived ? 1 : 0} = 1 OR archived_at IS NULL) ORDER BY created_at, rowid`
      })

      const insertCategory = Effect.fn("CatalogueRepo.insertCategory")(function* (
        userId: UserId,
        category: Category,
        now: DateTime.Utc
      ) {
        yield* sql`
          INSERT INTO catalogue_categories (id, user_id, name, hue, created_at)
          VALUES (${category.id}, ${userId}, ${category.name}, ${category.hue}, ${iso(now)})
        `
      }, repoError)

      const updateCategory = Effect.fn("CatalogueRepo.updateCategory")(function* (userId: UserId, category: Category) {
        yield* sql`
          UPDATE catalogue_categories SET name = ${category.name}, hue = ${category.hue}
          WHERE user_id = ${userId} AND id = ${category.id}
        `
      }, repoError)

      const findCategory = Effect.fn("CatalogueRepo.findCategory")(function* (userId: UserId, id: CategoryId) {
        return yield* categoryById({ userId, id })
      }, repoError)

      const listCategories = Effect.fn("CatalogueRepo.listCategories")(function* (userId: UserId) {
        return yield* categoriesOf(userId)
      }, repoError)

      const insertHabit = Effect.fn("CatalogueRepo.insertHabit")(function* (
        userId: UserId,
        habit: Habit,
        now: DateTime.Utc
      ) {
        yield* sql`
          INSERT INTO catalogue_habits
            (id, user_id, category_id, name, kind, measure, target, unit, per_week, rest_days, slot, weight, streak, make_up, hue, tracked_since, created_at)
          VALUES
            (${habit.id}, ${userId}, ${habit.categoryId}, ${habit.name}, ${habit.kind}, ${habit.measure}, ${habit.target},
             ${habit.unit}, ${habit.perWeek}, ${habit.restDays}, ${habit.slot}, ${habit.weight}, ${habit.streak ? 1 : 0},
             ${habit.makeUp ? 1 : 0}, ${habit.hue}, ${habit.trackedSince}, ${iso(now)})
        `
      }, repoError)

      const updateHabit = Effect.fn("CatalogueRepo.updateHabit")(function* (userId: UserId, habit: Habit) {
        yield* sql`
          UPDATE catalogue_habits SET
            category_id = ${habit.categoryId}, name = ${habit.name}, kind = ${habit.kind}, measure = ${habit.measure},
            target = ${habit.target}, unit = ${habit.unit}, per_week = ${habit.perWeek}, rest_days = ${habit.restDays},
            slot = ${habit.slot}, weight = ${habit.weight}, streak = ${habit.streak ? 1 : 0}, hue = ${habit.hue},
            make_up = ${habit.makeUp ? 1 : 0}, tracked_since = ${habit.trackedSince}
          WHERE user_id = ${userId} AND id = ${habit.id}
        `
      }, repoError)

      const archiveHabit = Effect.fn("CatalogueRepo.archiveHabit")(function* (
        userId: UserId,
        id: HabitId,
        now: DateTime.Utc
      ) {
        yield* sql`UPDATE catalogue_habits SET archived_at = ${iso(now)} WHERE user_id = ${userId} AND id = ${id} AND archived_at IS NULL`
      }, repoError)

      const findHabit = Effect.fn("CatalogueRepo.findHabit")(function* (userId: UserId, id: HabitId) {
        return Option.map(yield* habitById({ userId, id }), toHabit)
      }, repoError)

      const listHabits = Effect.fn("CatalogueRepo.listHabits")(function* (userId: UserId, includeArchived: boolean) {
        return (yield* habitsOf({ userId, includeArchived })).map(toHabit)
      }, repoError)

      const insertAudit = Effect.fn("CatalogueRepo.insertAudit")(function* (entry: {
        readonly id: AuditId
        readonly userId: UserId
        readonly subjectId: string
        readonly change: Change
        readonly now: DateTime.Utc
      }) {
        const change = yield* Schema.encodeEffect(Schema.fromJsonString(Change))(entry.change)

        yield* sql`
          INSERT INTO catalogue_audit (id, user_id, subject_id, change, recorded_at)
          VALUES (${entry.id}, ${entry.userId}, ${entry.subjectId}, ${change}, ${iso(entry.now)})
        `
      }, repoError)

      return CatalogueRepo.of({
        insertCategory,
        updateCategory,
        findCategory,
        listCategories,
        insertHabit,
        updateHabit,
        archiveHabit,
        findHabit,
        listHabits,
        insertAudit
      })
    })
  )
}
