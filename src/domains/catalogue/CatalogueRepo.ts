import { Context, DateTime, Effect, Layer, Option, Schema } from "effect";
import { SqlClient, SqlError, SqlSchema } from "effect/sql";
import { AuditId, CategoryId, HabitId, UserId } from "../../kernel/Ids.ts";
import { Category, Change, Habit } from "./model.ts";

export class CatalogueRepoError extends Schema.TaggedError<
  CatalogueRepoError,
  { readonly brand: unique symbol }
>()("CatalogueRepoError", { cause: Schema.Defect() }) {}

const repoError = Effect.mapError(
  (cause: SqlError.SqlError | Schema.SchemaError) => new CatalogueRepoError({ cause }),
);

const HabitRow = Schema.Struct({
  id: Schema.String,
  category_id: Schema.String,
  name: Schema.String,
  kind: Schema.String,
  color: Schema.String,
});

const toHabit = (row: typeof HabitRow.Type) =>
  Schema.decodeUnknownEffect(Habit)({
    id: row.id,
    categoryId: row.category_id,
    name: row.name,
    kind: row.kind,
    color: row.color,
  });

export class CatalogueRepo extends Context.Service<
  CatalogueRepo,
  {
    insertCategory(
      userId: UserId,
      category: Category,
      now: DateTime.Utc,
    ): Effect.Effect<void, CatalogueRepoError>;
    findCategory(
      userId: UserId,
      id: CategoryId,
    ): Effect.Effect<Option.Option<Category>, CatalogueRepoError>;
    insertHabit(
      userId: UserId,
      habit: Habit,
      now: DateTime.Utc,
    ): Effect.Effect<void, CatalogueRepoError>;
    findHabit(userId: UserId, id: HabitId): Effect.Effect<Option.Option<Habit>, CatalogueRepoError>;
    listHabits(
      userId: UserId,
      includeArchived: boolean,
    ): Effect.Effect<ReadonlyArray<Habit>, CatalogueRepoError>;
    insertAudit(entry: {
      readonly id: AuditId;
      readonly userId: UserId;
      readonly subjectId: string;
      readonly change: Change;
      readonly now: DateTime.Utc;
    }): Effect.Effect<void, CatalogueRepoError>;
  }
>()("habits/domains/catalogue/CatalogueRepo") {
  static readonly layer: Layer.Layer<CatalogueRepo, never, SqlClient.SqlClient> = Layer.effect(
    CatalogueRepo,
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;

      const categoryById = SqlSchema.findOneOption({
        Request: Schema.Struct({ userId: UserId, id: CategoryId }),
        Result: Category,
        execute: ({ userId, id }) =>
          sql`SELECT id, name, color FROM catalogue_categories WHERE user_id = ${userId} AND id = ${id} AND archived_at IS NULL`,
      });

      const habitById = SqlSchema.findOneOption({
        Request: Schema.Struct({ userId: UserId, id: HabitId }),
        Result: HabitRow,
        execute: ({ userId, id }) =>
          sql`SELECT * FROM catalogue_habits WHERE user_id = ${userId} AND id = ${id} AND archived_at IS NULL`,
      });

      const habitsOf = SqlSchema.findAll({
        Request: Schema.Struct({ userId: UserId, includeArchived: Schema.Boolean }),
        Result: HabitRow,
        execute: ({ userId, includeArchived }) =>
          sql`SELECT * FROM catalogue_habits WHERE user_id = ${userId} AND (${includeArchived ? 1 : 0} = 1 OR archived_at IS NULL) ORDER BY created_at`,
      });

      const insertCategory = Effect.fn("CatalogueRepo.insertCategory")(function* (
        userId: UserId,
        category: Category,
        now: DateTime.Utc,
      ) {
        yield* sql`
          INSERT INTO catalogue_categories (id, user_id, name, color, created_at)
          VALUES (${category.id}, ${userId}, ${category.name}, ${category.color}, ${DateTime.formatIso(now)})
        `;
      }, repoError);

      const findCategory = Effect.fn("CatalogueRepo.findCategory")(function* (
        userId: UserId,
        id: CategoryId,
      ) {
        return yield* categoryById({ userId, id });
      }, repoError);

      const insertHabit = Effect.fn("CatalogueRepo.insertHabit")(function* (
        userId: UserId,
        habit: Habit,
        now: DateTime.Utc,
      ) {
        yield* sql`
          INSERT INTO catalogue_habits (id, user_id, category_id, name, kind, color, created_at)
          VALUES (${habit.id}, ${userId}, ${habit.categoryId}, ${habit.name}, ${habit.kind}, ${habit.color}, ${DateTime.formatIso(now)})
        `;
      }, repoError);

      const findHabit = Effect.fn("CatalogueRepo.findHabit")(function* (
        userId: UserId,
        id: HabitId,
      ) {
        const row = yield* habitById({ userId, id });
        if (Option.isNone(row)) return Option.none<Habit>();

        return Option.some(yield* toHabit(row.value));
      }, repoError);

      const listHabits = Effect.fn("CatalogueRepo.listHabits")(function* (
        userId: UserId,
        includeArchived: boolean,
      ) {
        const rows = yield* habitsOf({ userId, includeArchived });

        return yield* Effect.forEach(rows, toHabit);
      }, repoError);

      const insertAudit = Effect.fn("CatalogueRepo.insertAudit")(function* (entry: {
        readonly id: AuditId;
        readonly userId: UserId;
        readonly subjectId: string;
        readonly change: Change;
        readonly now: DateTime.Utc;
      }) {
        const change = yield* Schema.encodeEffect(Schema.fromJsonString(Change))(entry.change);

        yield* sql`
          INSERT INTO catalogue_audit (id, user_id, subject_id, change, recorded_at)
          VALUES (${entry.id}, ${entry.userId}, ${entry.subjectId}, ${change}, ${DateTime.formatIso(entry.now)})
        `;
      }, repoError);

      return CatalogueRepo.of({
        insertCategory,
        findCategory,
        insertHabit,
        findHabit,
        listHabits,
        insertAudit,
      });
    }),
  );
}
