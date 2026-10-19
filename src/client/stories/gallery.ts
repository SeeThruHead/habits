import { Schema } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import { defineMessageUnion } from "foldkit/message"
import type { Appearance } from "../theme/themes.ts"
import { mount } from "./mount.ts"

export const Message = defineMessageUnion({ Pressed: { what: Schema.String } })
export type Message = typeof Message.Type

const Model = Schema.Struct({ pressed: Schema.String })
type Model = typeof Model.Type

export const gallery = (appearance: Appearance, id: string, render: (h: HtmlBuilder<Message>) => Html) =>
  mount<Model, Message>(
    {
      Model,
      model: { pressed: "" },
      update: (model: Model, message: Message) => ({ model: { ...model, pressed: message.what } }),
      view: (_model, h) => render(h)
    },
    appearance,
    "panel",
    `gallery-${id}`
  )

export const press = (what: string) => Message.Pressed({ what })
