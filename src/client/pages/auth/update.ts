import { Option, Schema } from "effect"
import type { Update } from "foldkit"
import { defineMessageUnion } from "foldkit/message"

export const Mode = Schema.Literals(["login", "signup"])
export type Mode = typeof Mode.Type

export const Model = Schema.Struct({
  mode: Mode,
  username: Schema.String,
  password: Schema.String,
  displayName: Schema.String,
  error: Schema.Option(Schema.String),
  busy: Schema.Boolean
})
export type Model = typeof Model.Type

export const initial: Model = {
  mode: "login",
  username: "",
  password: "",
  displayName: "",
  error: Option.none(),
  busy: false
}

export const Message = defineMessageUnion({
  ChoseMode: { mode: Mode },
  ChangedUsername: { value: Schema.String },
  ChangedPassword: { value: Schema.String },
  ChangedDisplayName: { value: Schema.String },
  Submitted: {},
  Failed: { error: Schema.String }
})
export type Message = typeof Message.Type

export const OutMessage = defineMessageUnion({
  Submit: { mode: Mode, username: Schema.String, password: Schema.String, displayName: Schema.String }
})
export type OutMessage = typeof OutMessage.Type

export type Return = Update.ReturnWithOutMessage<Model, Message, OutMessage>

const missing = (model: Model): Option.Option<string> => {
  if (model.username.trim() === "") return Option.some("Enter a username")
  if (model.password === "") return Option.some("Enter a password")
  if (model.mode === "signup" && model.displayName.trim() === "") return Option.some("Enter your name")

  return Option.none()
}

const submitted = (model: Model): Return =>
  Option.match(missing(model), {
    onSome: (error) => ({ model: { ...model, error: Option.some(error) } }),
    onNone: () => ({
      model: { ...model, error: Option.none(), busy: true },
      outMessage: OutMessage.Submit({
        mode: model.mode,
        username: model.username.trim().toLowerCase(),
        password: model.password,
        displayName: model.displayName.trim()
      })
    })
  })

const edit = (model: Model, change: Partial<Model>): Return => ({
  model: { ...model, ...change, error: Option.none() }
})

export const update = (model: Model, message: Message): Return =>
  Message.match<Return>(message, {
    ChoseMode: ({ mode }) => edit(model, { mode }),
    ChangedUsername: ({ value }) => edit(model, { username: value }),
    ChangedPassword: ({ value }) => edit(model, { password: value }),
    ChangedDisplayName: ({ value }) => edit(model, { displayName: value }),
    Submitted: () => (model.busy ? { model } : submitted(model)),
    Failed: ({ error }) => ({ model: { ...model, busy: false, error: Option.some(error) } })
  })
