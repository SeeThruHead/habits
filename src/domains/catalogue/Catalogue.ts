import { Context, DateTime, Effect, Layer, Option } from "effect"
import type { Crypto } from "effect"
import { AuditId, CategoryId, HabitId } from "../../kernel/Ids.ts"
import type { UserId } from "../../kernel/Ids.ts"
import type { Day } from "../../kernel/Day.ts"
import { newId } from "../../kernel/NewId.ts"
import { CatalogueRepo } from "./CatalogueRepo.ts"
import { CategoryNotFound } from "./Category.ts"
import { HabitNotFound, applyPatch, covering } from "./Habit.ts"
import type { Category, CategoryFields } from "./Category.ts"
import type { Change } from "./Change.ts"
import type { Habit, HabitConfig, HabitPatch } from "./Habit.ts"

export class Catalogue extends Context.Service<
  Catalogue,
  {
    createCategory(userId: UserId, fields: CategoryFields): Effect.Effect<Category>
    updateCategory(userId: UserId, id: CategoryId, fields: CategoryFields): Effect.Effect<Category, CategoryNotFound>
    listCategories(userId: UserId): Effect.Effect<ReadonlyArray<Category>>
    createHabit(userId: UserId, config: HabitConfig): Effect.Effect<Habit, CategoryNotFound>
    updateHabit(userId: UserId, id: HabitId, patch: HabitPatch): Effect.Effect<Habit, HabitNotFound | CategoryNotFound>
    archiveHabit(userId: UserId, id: HabitId): Effect.Effect<void, HabitNotFound>
    requireHabit(userId: UserId, habitId: HabitId): Effect.Effect<Habit, HabitNotFound>
    listHabits(userId: UserId, options: { readonly includeArchived: boolean }): Effect.Effect<ReadonlyArray<Habit>>
    coverDay(userId: UserId, habit: Habit, day: Day): Effect.Effect<void>
  }
>()("habits/domains/catalogue/Catalogue") {
  static readonly layerNoDeps: Layer.Layer<Catalogue, never, CatalogueRepo | Crypto.Crypto> = Layer.effect(
    Catalogue,
    Effect.gen(function* () {
      const repo = yield* CatalogueRepo
      const context = yield* Effect.context<Crypto.Crypto>()

      const audit = Effect.fnUntraced(
        function* (userId: UserId, subjectId: string, change: Change) {
          const id = yield* newId(AuditId)
          const now = yield* DateTime.now

          yield* repo.insertAudit({ id, userId, subjectId, change, now })
        },
        Effect.orDie,
        Effect.provideContext(context)
      )

      const requireCategory = Effect.fnUntraced(function* (userId: UserId, id: CategoryId) {
        const category = yield* repo.findCategory(userId, id).pipe(Effect.orDie)
        if (Option.isNone(category)) return yield* new CategoryNotFound({ categoryId: id })

        return category.value
      })

      const requireHabit = Effect.fn("Catalogue.requireHabit")(function* (userId: UserId, habitId: HabitId) {
        const habit = yield* repo.findHabit(userId, habitId).pipe(Effect.orDie)
        if (Option.isNone(habit)) return yield* new HabitNotFound({ habitId })

        return habit.value
      })

      const createCategory = Effect.fn("Catalogue.createCategory")(function* (userId: UserId, fields: CategoryFields) {
        const category: Category = { id: yield* newId(CategoryId), ...fields }
        const now = yield* DateTime.now

        yield* repo.insertCategory(userId, category, now).pipe(Effect.orDie)
        yield* audit(userId, category.id, { _tag: "CategoryCreated", category })

        return category
      }, Effect.provideContext(context))

      const updateCategory = Effect.fn("Catalogue.updateCategory")(function* (
        userId: UserId,
        id: CategoryId,
        fields: CategoryFields
      ) {
        yield* requireCategory(userId, id)
        const category: Category = { id, ...fields }

        yield* repo.updateCategory(userId, category).pipe(Effect.orDie)
        yield* audit(userId, id, { _tag: "CategoryUpdated", category })

        return category
      })

      const listCategories = Effect.fn("Catalogue.listCategories")(function* (userId: UserId) {
        return yield* repo.listCategories(userId)
      }, Effect.orDie)

      const createHabit = Effect.fn("Catalogue.createHabit")(function* (userId: UserId, config: HabitConfig) {
        yield* requireCategory(userId, config.categoryId)
        const habit: Habit = { id: yield* newId(HabitId), ...config, archived: false }
        const now = yield* DateTime.now

        yield* repo.insertHabit(userId, habit, now).pipe(Effect.orDie)
        yield* audit(userId, habit.id, { _tag: "HabitCreated", habit })

        return habit
      }, Effect.provideContext(context))

      const updateHabit = Effect.fn("Catalogue.updateHabit")(function* (
        userId: UserId,
        id: HabitId,
        patch: HabitPatch
      ) {
        const habit = applyPatch(yield* requireHabit(userId, id), patch)
        if (patch.categoryId !== undefined) yield* requireCategory(userId, patch.categoryId)

        yield* repo.updateHabit(userId, habit).pipe(Effect.orDie)
        yield* audit(userId, id, { _tag: "HabitUpdated", habit })

        return habit
      })

      const archiveHabit = Effect.fn("Catalogue.archiveHabit")(function* (userId: UserId, id: HabitId) {
        yield* requireHabit(userId, id)
        const now = yield* DateTime.now

        yield* repo.archiveHabit(userId, id, now).pipe(Effect.orDie)
        yield* audit(userId, id, { _tag: "HabitArchived", habitId: id })
      })

      const listHabits = Effect.fn("Catalogue.listHabits")(function* (
        userId: UserId,
        options: { readonly includeArchived: boolean }
      ) {
        return yield* repo.listHabits(userId, options.includeArchived)
      }, Effect.orDie)

      const coverDay = Effect.fn("Catalogue.coverDay")(function* (userId: UserId, habit: Habit, day: Day) {
        const covered = covering(habit, day)
        if (Option.isNone(covered)) return

        yield* repo.updateHabit(userId, covered.value).pipe(Effect.orDie)
        yield* audit(userId, habit.id, { _tag: "HabitUpdated", habit: covered.value })
      })

      return Catalogue.of({
        createCategory,
        updateCategory,
        listCategories,
        createHabit,
        updateHabit,
        archiveHabit,
        requireHabit,
        listHabits,
        coverDay
      })
    })
  )

  static readonly layer = this.layerNoDeps.pipe(Layer.provide(CatalogueRepo.layer))
}
