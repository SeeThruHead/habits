import { Option, Result, Schema } from "effect"
import { defineMessageUnion } from "foldkit/message"
import { HabitConfig, HabitKind, Measure, Slot } from "../../../../domains/catalogue/Habit.ts"
import { Hue } from "../../../../domains/catalogue/Hue.ts"
import type { Category } from "../../../../domains/catalogue/Category.ts"
import type { Habit } from "../../../../domains/catalogue/Habit.ts"
import { Day } from "../../../../kernel/Day.ts"
import { CategoryId, HabitId } from "../../../../kernel/Ids.ts"

export const Draft = Schema.Struct({
  habitId: Schema.NullOr(HabitId),
  name: Schema.String,
  unit: Schema.String,
  categoryId: Schema.NullOr(CategoryId),
  kind: HabitKind,
  measure: Measure,
  target: Schema.Int,
  perWeek: Schema.Int,
  restDays: Schema.Int,
  slot: Slot,
  weight: Schema.Int,
  streak: Schema.Boolean,
  makeUp: Schema.Boolean,
  hue: Hue,
  trackedSince: Day,
  error: Schema.NullOr(Schema.String)
})
export type Draft = typeof Draft.Type

export const blank = (categories: ReadonlyArray<Category>, today: Day): Draft => ({
  habitId: null,
  name: "",
  unit: "",
  categoryId: categories[0]?.id ?? null,
  kind: "do",
  measure: "check",
  target: 1,
  perWeek: 7,
  restDays: 0,
  slot: "anytime",
  weight: 1,
  streak: false,
  makeUp: true,
  hue: categories[0]?.hue ?? "sage",
  trackedSince: today,
  error: null
})

export const fromHabit = (habit: Habit): Draft => ({
  habitId: habit.id,
  name: habit.name,
  unit: habit.unit,
  categoryId: habit.categoryId,
  kind: habit.kind,
  measure: habit.measure,
  target: habit.target,
  perWeek: habit.perWeek,
  restDays: habit.restDays,
  slot: habit.slot,
  weight: habit.weight,
  streak: habit.streak,
  makeUp: habit.makeUp,
  hue: habit.hue,
  trackedSince: habit.trackedSince,
  error: null
})

const decodeConfig = Schema.decodeUnknownOption(HabitConfig)

const decodeDay = Schema.decodeUnknownOption(Day)

export const toConfig = (draft: Draft): Result.Result<HabitConfig, string> => {
  if (draft.name.trim() === "") return Result.fail("Give the habit a name")
  if (draft.categoryId === null) return Result.fail("Choose a category, or add one first")

  return Option.match(
    decodeConfig({
      categoryId: draft.categoryId,
      name: draft.name.trim(),
      kind: draft.kind,
      measure: draft.measure,
      target: draft.measure === "check" ? 1 : draft.target,
      unit: draft.measure === "check" ? "" : draft.unit.trim(),
      perWeek: draft.perWeek,
      restDays: draft.restDays,
      slot: draft.slot,
      weight: draft.weight,
      streak: draft.streak,
      makeUp: draft.makeUp,
      hue: draft.hue,
      trackedSince: draft.trackedSince
    }),
    {
      onNone: () => Result.fail("Names are up to 80 characters and units up to 24"),
      onSome: Result.succeed
    }
  )
}

export const Message = defineMessageUnion({
  ChangedName: { name: Schema.String },
  ChangedUnit: { unit: Schema.String },
  ChoseKind: { kind: HabitKind },
  ChoseMeasure: { measure: Measure },
  ChoseSlot: { slot: Slot },
  ChoseCategory: { id: CategoryId, hue: Hue },
  ChoseHue: { hue: Hue },
  SteppedTarget: { by: Schema.Int },
  SteppedPerWeek: { by: Schema.Int },
  SteppedRest: { by: Schema.Int },
  SteppedWeight: { by: Schema.Int },
  ToggledStreak: {},
  ToggledMakeUp: {},
  ChangedTrackedSince: { day: Schema.String }
})
export type Message = typeof Message.Type

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

const edit = (draft: Draft, change: Partial<Draft>): Draft => ({ ...draft, ...change, error: null })

export const update = (draft: Draft, message: Message): Draft =>
  Message.match<Draft>(message, {
    ChangedName: ({ name }) => edit(draft, { name }),
    ChangedUnit: ({ unit }) => edit(draft, { unit }),
    ChoseKind: ({ kind }) => edit(draft, draft.habitId === null ? { kind, streak: kind === "avoid" } : { kind }),
    ChoseMeasure: ({ measure }) => edit(draft, { measure }),
    ChoseSlot: ({ slot }) => edit(draft, { slot }),
    ChoseCategory: ({ id, hue }) => edit(draft, { categoryId: id, hue }),
    ChoseHue: ({ hue }) => edit(draft, { hue }),
    SteppedTarget: ({ by }) => edit(draft, { target: clamp(draft.target + by, 1, 100000) }),
    SteppedPerWeek: ({ by }) => edit(draft, { perWeek: clamp(draft.perWeek + by, 1, 7) }),
    SteppedRest: ({ by }) => edit(draft, { restDays: clamp(draft.restDays + by, 0, 3) }),
    SteppedWeight: ({ by }) => edit(draft, { weight: clamp(draft.weight + by, 1, 5) }),
    ToggledStreak: () => edit(draft, { streak: !draft.streak }),
    ToggledMakeUp: () => edit(draft, { makeUp: !draft.makeUp }),
    ChangedTrackedSince: ({ day }) =>
      Option.match(decodeDay(day), { onNone: () => draft, onSome: (trackedSince) => edit(draft, { trackedSince }) })
  })
