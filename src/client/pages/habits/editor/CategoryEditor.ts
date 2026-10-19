import type { Html, HtmlBuilder } from "foldkit/html"
import { Button } from "../../../components/controls/Button.ts"
import { Field, FieldError } from "../../../components/controls/Field.ts"
import { Swatches } from "../../../components/controls/Swatches.ts"
import { TextInput } from "../../../components/controls/TextInput.ts"
import { PageHeader } from "../../../components/layout/PageHeader.ts"
import { Stack } from "../../../components/layout/Stack.ts"
import type { Hue } from "../../../../domains/catalogue/model.ts"
import { hueVar, hues } from "../../../theme/themes.ts"
import type { Look } from "../../../theme/themes.ts"

export type CategoryEditorProps<M> = {
  readonly look: Look
  readonly name: string
  readonly hue: Hue
  readonly error: string | null
  readonly onName: (name: string) => M
  readonly onHue: (hue: Hue) => M
  readonly onSave: M
  readonly onCancel: M
}

export const CategoryEditor = <M>(h: HtmlBuilder<M>, props: CategoryEditorProps<M>): Html =>
  Stack(h, {
    gap: 0,
    children: [
      PageHeader(h, {
        look: props.look,
        title: "New category",
        actions: [Button(h, { label: "Cancel", onPress: props.onCancel, tone: "quiet" })]
      }),
      Field(h, {
        label: "Name",
        children: [
          TextInput(h, { label: "Category name", value: props.name, placeholder: "Fitness", onChange: props.onName })
        ]
      }),
      Field(h, {
        label: "Colour",
        children: [
          Swatches(h, {
            label: "Colour",
            options: hues.map(([hue, label]) => ({ value: hue, label, color: hueVar(hue) })),
            selected: props.hue,
            onChoose: props.onHue
          })
        ]
      }),
      ...(props.error === null ? [] : [FieldError(h, { text: props.error })]),
      Stack(h, { direction: "row", children: [Button(h, { label: "Add category", onPress: props.onSave })] })
    ]
  })
