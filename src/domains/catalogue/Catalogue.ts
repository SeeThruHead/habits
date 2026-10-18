import { Context, DateTime, Effect, Layer, Option } from "effect";
import type { Crypto } from "effect";
import { AuditId, CategoryId, HabitId } from "../../kernel/Ids.ts";
import type { UserId } from "../../kernel/Ids.ts";
import { newId } from "../../kernel/NewId.ts";
import { CatalogueRepo } from "./CatalogueRepo.ts";
import { CategoryNotFound, HabitNotFound } from "./model.ts";
import type {
  Category,
  CategoryName,
  Change,
  Color,
  Habit,
  HabitKind,
  HabitName,
} from "./model.ts";

export class Catalogue extends Context.Service<
  Catalogue,
  {
    createCategory(
      userId: UserId,
      input: { readonly name: CategoryName; readonly color: Color },
    ): Effect.Effect<Category>;
    createHabit(
      userId: UserId,
      input: {
        readonly categoryId: CategoryId;
        readonly name: HabitName;
        readonly kind: HabitKind;
        readonly color: Option.Option<Color>;
      },
    ): Effect.Effect<Habit, CategoryNotFound>;
    requireHabit(userId: UserId, habitId: HabitId): Effect.Effect<Habit, HabitNotFound>;
    listHabits(
      userId: UserId,
      options: { readonly includeArchived: boolean },
    ): Effect.Effect<ReadonlyArray<Habit>>;
  }
>()("habits/domains/catalogue/Catalogue") {
  static readonly layerNoDeps: Layer.Layer<Catalogue, never, CatalogueRepo | Crypto.Crypto> =
    Layer.effect(
      Catalogue,
      Effect.gen(function* () {
        const repo = yield* CatalogueRepo;
        const context = yield* Effect.context<Crypto.Crypto>();

        const audit = Effect.fnUntraced(function* (
          userId: UserId,
          subjectId: string,
          change: Change,
        ) {
          const id = yield* newId(AuditId);
          const now = yield* DateTime.now;

          yield* repo.insertAudit({ id, userId, subjectId, change, now });
        });

        const createCategory = Effect.fn("Catalogue.createCategory")(
          function* (
            userId: UserId,
            input: { readonly name: CategoryName; readonly color: Color },
          ) {
            const category: Category = {
              id: yield* newId(CategoryId),
              name: input.name,
              color: input.color,
            };
            const now = yield* DateTime.now;

            yield* repo.insertCategory(userId, category, now);
            yield* audit(userId, category.id, { _tag: "CategoryCreated", category });

            return category;
          },
          Effect.orDie,
          Effect.provideContext(context),
        );

        const createHabit = Effect.fn("Catalogue.createHabit")(function* (
          userId: UserId,
          input: {
            readonly categoryId: CategoryId;
            readonly name: HabitName;
            readonly kind: HabitKind;
            readonly color: Option.Option<Color>;
          },
        ) {
          const category = yield* repo.findCategory(userId, input.categoryId).pipe(Effect.orDie);
          if (Option.isNone(category))
            return yield* new CategoryNotFound({ categoryId: input.categoryId });

          const habit: Habit = {
            id: yield* newId(HabitId),
            categoryId: input.categoryId,
            name: input.name,
            kind: input.kind,
            color: Option.getOrElse(input.color, () => category.value.color),
          };
          const now = yield* DateTime.now;

          yield* repo.insertHabit(userId, habit, now).pipe(Effect.orDie);
          yield* audit(userId, habit.id, { _tag: "HabitCreated", habit }).pipe(Effect.orDie);

          return habit;
        }, Effect.provideContext(context));

        const requireHabit = Effect.fn("Catalogue.requireHabit")(function* (
          userId: UserId,
          habitId: HabitId,
        ) {
          const habit = yield* repo.findHabit(userId, habitId).pipe(Effect.orDie);
          if (Option.isNone(habit)) return yield* new HabitNotFound({ habitId });

          return habit.value;
        });

        const listHabits = Effect.fn("Catalogue.listHabits")(function* (
          userId: UserId,
          options: { readonly includeArchived: boolean },
        ) {
          return yield* repo.listHabits(userId, options.includeArchived);
        }, Effect.orDie);

        return Catalogue.of({ createCategory, createHabit, requireHabit, listHabits });
      }),
    );

  static readonly layer = this.layerNoDeps.pipe(Layer.provide(CatalogueRepo.layer));
}
