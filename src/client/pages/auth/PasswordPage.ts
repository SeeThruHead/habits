import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import { defineView } from "foldkit/submodel"
import { Button } from "../../components/controls/Button.ts"
import { Field, FieldError } from "../../components/controls/Field.ts"
import { PasswordInput } from "../../components/controls/PasswordInput.ts"
import { Segmented } from "../../components/controls/Segmented.ts"
import { TextInput } from "../../components/controls/TextInput.ts"
import { Centered } from "../../components/layout/Centered.ts"
import { Form } from "../../components/layout/Form.ts"
import type { Look } from "../../theme/themes.ts"
import { Message } from "./update.ts"
import type { Model } from "./update.ts"

export type Props = { readonly ui: Model; readonly look: Look }

const signUpFields = (h: HtmlBuilder<Message>, props: Props): ReadonlyArray<Html> =>
  props.ui.mode === "signup"
    ? [
        Field(h, {
          label: "Your name",
          children: [
            TextInput(h, {
              label: "Your name",
              value: props.ui.displayName,
              placeholder: "Shane",
              onChange: (value) => Message.ChangedDisplayName({ value })
            })
          ]
        })
      ]
    : []

export const page = (props: Props, h: HtmlBuilder<Message>): Html =>
  Centered(h, {
    title: "habits",
    children: [
      Form(h, {
        label: props.ui.mode === "signup" ? "Create an account" : "Log in",
        onSubmit: Message.Submitted(),
        children: [
          Field(h, {
            children: [
              Segmented(h, {
                look: props.look,
                label: "Log in or sign up",
                wide: true,
                options: [
                  { value: "login", label: "Log in" },
                  { value: "signup", label: "Sign up" }
                ],
                selected: props.ui.mode,
                onChoose: (mode) => Message.ChoseMode({ mode })
              })
            ]
          }),
          ...signUpFields(h, props),
          Field(h, {
            label: "Username",
            children: [
              TextInput(h, {
                label: "Username",
                value: props.ui.username,
                placeholder: "shane",
                onChange: (value) => Message.ChangedUsername({ value })
              })
            ]
          }),
          Field(h, {
            label: "Password",
            children: [
              PasswordInput(h, {
                label: "Password",
                value: props.ui.password,
                autocomplete: props.ui.mode === "signup" ? "new-password" : "current-password",
                onChange: (value) => Message.ChangedPassword({ value })
              })
            ]
          }),
          ...Option.match(props.ui.error, { onNone: () => [], onSome: (text) => [FieldError(h, { text })] }),
          Button(h, { label: "Continue", onPress: Message.Submitted(), submit: true })
        ]
      })
    ]
  })

export const view = defineView<Props, Message>(page)
