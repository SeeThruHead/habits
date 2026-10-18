import { Effect, Option } from "effect";
import { Catalogue } from "../../domains/catalogue/Catalogue.ts";
import * as Handler from "../../framework/Handler.ts";
import { Actor } from "../../kernel/Actor.ts";
import { CreateCategory, CreateHabit, ListHabits } from "./contract.ts";

export const createCategory = Handler.make(
  CreateCategory,
  Effect.fnUntraced(function* (input) {
    const actor = yield* Actor;
    const catalogue = yield* Catalogue;

    return yield* catalogue.createCategory(actor.userId, input);
  }),
);

export const createHabit = Handler.make(
  CreateHabit,
  Effect.fnUntraced(function* (input) {
    const actor = yield* Actor;
    const catalogue = yield* Catalogue;

    return yield* catalogue.createHabit(actor.userId, {
      ...input,
      color: Option.fromNullishOr(input.color),
    });
  }),
);

export const listHabits = Handler.make(
  ListHabits,
  Effect.fnUntraced(function* (input) {
    const actor = yield* Actor;
    const catalogue = yield* Catalogue;

    return yield* catalogue.listHabits(actor.userId, {
      includeArchived: input.includeArchived ?? false,
    });
  }),
);
