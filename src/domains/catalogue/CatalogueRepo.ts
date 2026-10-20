import { Context, DateTime, Effect, Layer, Option, Schema } from "effect"
import { Stores } from "../../framework/Stores.ts"
import { LiveError, commit, read, storeOf } from "../../framework/Live.ts"
import { Day } from "../../kernel/Day.ts"
import { CategoryId, HabitId } from "../../kernel/Ids.ts"
import type { AuditId, UserId } from "../../kernel/Ids.ts"
import { Category, CategoryName } from "./Category.ts"
import type { Change } from "./Change.ts"
import { events } from "./Events.ts"
import type { Habit } from "./Habit.ts"
import {
  changes,
  configOf,
  HabitKind,
  HabitName,
  Measure,
  PerWeek,
  RestDays,
  Slot,
  Target,
  Unit,
  Weight
} from "./Habit.ts"
import { Hue } from "./Hue.ts"

export class CatalogueRepoError extends Schema.TaggedError<CatalogueRepoError, { readonly brand: unique symbol }>()(
  "CatalogueRepoError",
  { cause: Schema.Defect() }
) {}

const repoError = Effect.mapError((cause: LiveError) => new CatalogueRepoError({ cause }))

export const CategoryRow = Schema.Struct({ id: CategoryId, name: CategoryName, hue: Hue })

export const HabitRow = Schema.Struct({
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

export const toHabit = (row: typeof HabitRow.Type): Habit => ({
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

const Categories = Schema.Array(CategoryRow)

const Habits = Schema.Array(HabitRow)

const categoriesWhere = (userId: UserId, where: string, bind: { readonly [key: string]: string }) =>
  Effect.flatMap(storeOf(userId), (store) =>
    read(
      store,
      `SELECT id, name, hue FROM catalogue_categories WHERE archived_at IS NULL ${where} ORDER BY created_at, rowid`,
      bind,
      Categories
    )
  )

const habitsWhere = (userId: UserId, where: string, bind: { readonly [key: string]: string | number }) =>
  Effect.flatMap(storeOf(userId), (store) =>
    read(store, `SELECT * FROM catalogue_habits WHERE 1 = 1 ${where} ORDER BY created_at, rowid`, bind, Habits)
  ).pipe(Effect.map((rows) => rows.map(toHabit)))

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
  static readonly layer: Layer.Layer<CatalogueRepo, never, Stores> = Layer.effect(
    CatalogueRepo,
    Effect.gen(function* () {
      const context = yield* Effect.context<Stores>()

      const insertCategory = Effect.fn("CatalogueRepo.insertCategory")(
        function* (userId: UserId, category: Category, now: DateTime.Utc) {
          const store = yield* storeOf(userId)

          yield* commit(store, events.categoryCreated({ category, createdAt: iso(now) }))
        },
        repoError,
        Effect.provideContext(context)
      )

      const updateCategory = Effect.fn("CatalogueRepo.updateCategory")(
        function* (userId: UserId, category: Category) {
          const store = yield* storeOf(userId)

          yield* commit(store, events.categoryUpdated({ category }))
        },
        repoError,
        Effect.provideContext(context)
      )

      const findCategory = Effect.fn("CatalogueRepo.findCategory")(
        function* (userId: UserId, id: CategoryId) {
          return Option.fromNullishOr((yield* categoriesWhere(userId, "AND id = $id", { id }))[0])
        },
        repoError,
        Effect.provideContext(context)
      )

      const listCategories = Effect.fn("CatalogueRepo.listCategories")(
        function* (userId: UserId) {
          return yield* categoriesWhere(userId, "", {})
        },
        repoError,
        Effect.provideContext(context)
      )

      const insertHabit = Effect.fn("CatalogueRepo.insertHabit")(
        function* (userId: UserId, habit: Habit, now: DateTime.Utc) {
          const store = yield* storeOf(userId)

          yield* commit(store, events.habitCreated({ habit, createdAt: iso(now) }))
        },
        repoError,
        Effect.provideContext(context)
      )

      const findHabit = Effect.fn("CatalogueRepo.findHabit")(
        function* (userId: UserId, id: HabitId) {
          return Option.fromNullishOr((yield* habitsWhere(userId, "AND id = $id AND archived_at IS NULL", { id }))[0])
        },
        repoError,
        Effect.provideContext(context)
      )

      const updateHabit = Effect.fn("CatalogueRepo.updateHabit")(
        function* (userId: UserId, habit: Habit) {
          const store = yield* storeOf(userId)
          const before = (yield* habitsWhere(userId, "AND id = $id", { id: habit.id }))[0]
          if (before === undefined) return
          const patch = changes(configOf(before), configOf(habit))

          yield* commit(store, events.habitUpdated({ habitId: habit.id, patch }))
        },
        repoError,
        Effect.provideContext(context)
      )

      const archiveHabit = Effect.fn("CatalogueRepo.archiveHabit")(
        function* (userId: UserId, id: HabitId, now: DateTime.Utc) {
          const store = yield* storeOf(userId)

          yield* commit(store, events.habitArchived({ habitId: id, archivedAt: iso(now) }))
        },
        repoError,
        Effect.provideContext(context)
      )

      const listHabits = Effect.fn("CatalogueRepo.listHabits")(
        function* (userId: UserId, includeArchived: boolean) {
          return yield* habitsWhere(userId, includeArchived ? "" : "AND archived_at IS NULL", {})
        },
        repoError,
        Effect.provideContext(context)
      )

      const insertAudit = Effect.fn("CatalogueRepo.insertAudit")(function* (_entry: {
        readonly id: AuditId
        readonly userId: UserId
        readonly subjectId: string
        readonly change: Change
        readonly now: DateTime.Utc
      }) {
        yield* Effect.void
      })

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
