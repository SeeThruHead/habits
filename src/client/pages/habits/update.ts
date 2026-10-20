import { Option, Result, Schema } from "effect"
import type { Update } from "foldkit"
import { defineMessageUnion } from "foldkit/message"
import { CategoryFields, CategoryName } from "../../../domains/catalogue/Category.ts"
import { HabitConfig, HabitPatch, changes, isEmptyPatch } from "../../../domains/catalogue/Habit.ts"
import { Hue } from "../../../domains/catalogue/Hue.ts"
import type { Category } from "../../../domains/catalogue/Category.ts"
import type { Habit } from "../../../domains/catalogue/Habit.ts"
import type { Day } from "../../../kernel/Day.ts"
import { CategoryId, HabitId } from "../../../kernel/Ids.ts"
import * as Editor from "./editor/draft.ts"

const CategoryDraft = Schema.Struct({ name: Schema.String, hue: Hue, error: Schema.NullOr(Schema.String) })
type CategoryDraft = typeof CategoryDraft.Type

export const Model = Schema.Struct({
  draft: Schema.Option(Editor.Draft),
  category: Schema.Option(CategoryDraft)
})
export type Model = typeof Model.Type

export const initial: Model = { draft: Option.none(), category: Option.none() }

export const Message = defineMessageUnion({
  OpenedHabit: { id: HabitId },
  StartedNew: {},
  Cancelled: {},
  Saved: {},
  Archived: {},
  LoggedToday: {},
  GotEditor: { message: Editor.Message },
  StartedCategory: {},
  ChangedCategoryName: { name: Schema.String },
  ChoseCategoryHue: { hue: Hue },
  SavedCategory: {},
  CancelledCategory: {},
  CategoryAdded: { id: CategoryId, hue: Hue }
})
export type Message = typeof Message.Type

export const OutMessage = defineMessageUnion({
  CreateHabit: { config: HabitConfig },
  UpdateHabit: { habitId: HabitId, patch: HabitPatch },
  ArchiveHabit: { habitId: HabitId },
  LogToday: { habitId: HabitId },
  CreateCategory: { fields: CategoryFields }
})
export type OutMessage = typeof OutMessage.Type

export type Return = Update.ReturnWithOutMessage<Model, Message, OutMessage>

export type Context = {
  readonly habits: ReadonlyArray<Habit>
  readonly categories: ReadonlyArray<Category>
  readonly today: Day
}

const opened = (model: Model, context: Context, id: HabitId): Model => ({
  ...model,
  draft: Option.map(Option.fromNullishOr(context.habits.find((habit) => habit.id === id)), Editor.fromHabit)
})

const saving = (draft: Editor.Draft, config: HabitConfig): { readonly outMessage?: OutMessage } => {
  if (draft.habitId === null) return { outMessage: OutMessage.CreateHabit({ config }) }
  const patch = draft.original === null ? config : changes(draft.original, config)
  if (isEmptyPatch(patch)) return {}

  return { outMessage: OutMessage.UpdateHabit({ habitId: draft.habitId, patch }) }
}

const saved = (model: Model): Return =>
  Option.match(model.draft, {
    onNone: () => ({ model }),
    onSome: (draft) =>
      Result.match(Editor.toConfig(draft), {
        onFailure: (error) => ({ model: { ...model, draft: Option.some({ ...draft, error }) } }),
        onSuccess: (config) => ({ model: { ...model, draft: Option.none() }, ...saving(draft, config) })
      })
  })

const archived = (model: Model): Return => {
  const habitId = Option.flatMap(model.draft, (draft) => Option.fromNullishOr(draft.habitId))

  return Option.match(habitId, {
    onNone: () => ({ model: { ...model, draft: Option.none() } }),
    onSome: (id) => ({
      model: { ...model, draft: Option.none() },
      outMessage: OutMessage.ArchiveHabit({ habitId: id })
    })
  })
}

const loggedToday = (model: Model): Return => {
  const habitId = Option.flatMap(model.draft, (draft) => Option.fromNullishOr(draft.habitId))
  const closed = { ...model, draft: Option.none() }

  return Option.match(habitId, {
    onNone: () => ({ model: closed }),
    onSome: (id) => ({ model: closed, outMessage: OutMessage.LogToday({ habitId: id }) })
  })
}

const decodeName = Schema.decodeUnknownOption(CategoryName)

const savedCategory = (model: Model): Return =>
  Option.match(model.category, {
    onNone: () => ({ model }),
    onSome: (draft) =>
      Option.match(decodeName(draft.name.trim()), {
        onNone: () => ({
          model: {
            ...model,
            category: Option.some({ ...draft, error: "Give the category a name up to 80 characters" })
          }
        }),
        onSome: (name) => ({
          model: { ...model, category: Option.none() },
          outMessage: OutMessage.CreateCategory({ fields: { name, hue: draft.hue } })
        })
      })
  })

const editCategory = (model: Model, change: Partial<CategoryDraft>): Model => ({
  ...model,
  category: Option.map(model.category, (draft) => ({ ...draft, ...change, error: null }))
})

export const update = (model: Model, message: Message, context: Context): Return =>
  Message.match<Return>(message, {
    OpenedHabit: ({ id }) => ({ model: opened(model, context, id) }),
    StartedNew: () => ({ model: { ...model, draft: Option.some(Editor.blank(context.categories, context.today)) } }),
    Cancelled: () => ({ model: { ...model, draft: Option.none() } }),
    Saved: () => saved(model),
    Archived: () => archived(model),
    LoggedToday: () => loggedToday(model),
    GotEditor: ({ message: child }) => ({
      model: { ...model, draft: Option.map(model.draft, (draft) => Editor.update(draft, child)) }
    }),
    StartedCategory: () => ({ model: { ...model, category: Option.some({ name: "", hue: "sky", error: null }) } }),
    ChangedCategoryName: ({ name }) => ({ model: editCategory(model, { name }) }),
    ChoseCategoryHue: ({ hue }) => ({ model: editCategory(model, { hue }) }),
    SavedCategory: () => savedCategory(model),
    CancelledCategory: () => ({ model: { ...model, category: Option.none() } }),
    CategoryAdded: ({ id, hue }) => ({
      model: {
        ...model,
        draft: Option.map(model.draft, (draft) =>
          draft.categoryId === null ? { ...draft, categoryId: id, hue } : draft
        )
      }
    })
  })
