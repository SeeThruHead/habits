import { Schema } from "effect"
import type { Update } from "foldkit"
import { defineMessageUnion } from "foldkit/message"
import { CategoryId } from "../../../kernel/Ids.ts"
import { Weeks } from "../../lib/range.ts"

export const Model = Schema.Struct({ weeks: Weeks, expanded: Schema.Array(CategoryId) })
export type Model = typeof Model.Type

export const initial: Model = { weeks: 4, expanded: [] }

export const Message = defineMessageUnion({
  ToggledCategory: { id: CategoryId },
  ChoseWeeks: { weeks: Weeks }
})
export type Message = typeof Message.Type

const toggled = (expanded: ReadonlyArray<CategoryId>, id: CategoryId) =>
  expanded.includes(id) ? expanded.filter((open) => open !== id) : [...expanded, id]

export const update = (model: Model, message: Message): Update.Return<Model, Message> =>
  Message.match<Update.Return<Model, Message>>(message, {
    ToggledCategory: ({ id }) => ({ model: { ...model, expanded: toggled(model.expanded, id) } }),
    ChoseWeeks: ({ weeks }) => ({ model: { ...model, weeks } })
  })
