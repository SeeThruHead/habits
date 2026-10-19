import { Schema } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import { defineMessageUnion } from "foldkit/message"
import { Button } from "../../../components/controls/Button.ts"
import { Chips } from "../../../components/controls/Chips.ts"
import { Field, FieldLine } from "../../../components/controls/Field.ts"
import { Segmented } from "../../../components/controls/Segmented.ts"
import { Stepper } from "../../../components/controls/Stepper.ts"
import { Swatches } from "../../../components/controls/Swatches.ts"
import { TextInput } from "../../../components/controls/TextInput.ts"
import { Toggle } from "../../../components/controls/Toggle.ts"
import { PageHeader } from "../../../components/layout/PageHeader.ts"
import { Stack } from "../../../components/layout/Stack.ts"
import { Hue, hueVar, hues } from "../../../theme/themes.ts"
import type { Look } from "../../../theme/themes.ts"
import { Kind, Measure, Slot, slotLabels } from "../habit.ts"
import type { Category, Habit } from "../habit.ts"

export const Message = defineMessageUnion({
  ChangedName: { name: Schema.String },
  ChangedUnit: { unit: Schema.String },
  ChoseKind: { kind: Kind },
  ChoseMeasure: { measure: Measure },
  ChoseSlot: { slot: Slot },
  ChoseCategory: { id: Schema.String, hue: Hue },
  ChoseHue: { hue: Hue },
  SteppedTarget: { by: Schema.Finite },
  SteppedPerWeek: { by: Schema.Finite },
  SteppedRest: { by: Schema.Finite },
  SteppedWeight: { by: Schema.Finite },
  ToggledStreak: {}
})
export type Message = typeof Message.Type

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

export const update = (habit: Habit, message: Message): Habit =>
  Message.match<Habit>(message, {
    ChangedName: ({ name }) => ({ ...habit, name }),
    ChangedUnit: ({ unit }) => ({ ...habit, unit }),
    ChoseKind: ({ kind }) => ({ ...habit, kind }),
    ChoseMeasure: ({ measure }) => ({ ...habit, measure }),
    ChoseSlot: ({ slot }) => ({ ...habit, slot }),
    ChoseCategory: ({ id, hue }) => ({ ...habit, category: id, hue }),
    ChoseHue: ({ hue }) => ({ ...habit, hue }),
    SteppedTarget: ({ by }) => ({ ...habit, target: clamp(habit.target + by, 1, 100000) }),
    SteppedPerWeek: ({ by }) => ({ ...habit, perWeek: clamp(habit.perWeek + by, 1, 7) }),
    SteppedRest: ({ by }) => ({ ...habit, restDays: clamp(habit.restDays + by, 0, 3) }),
    SteppedWeight: ({ by }) => ({ ...habit, weight: clamp(habit.weight + by, 1, 5) }),
    ToggledStreak: () => ({ ...habit, streak: !habit.streak })
  })

export type HabitEditorProps<M> = {
  readonly look: Look
  readonly habit: Habit
  readonly isNew: boolean
  readonly categories: ReadonlyArray<Category>
  readonly toMessage: (message: Message) => M
  readonly onSave: M
  readonly onCancel: M
  readonly onArchive: M
}

const measureFields = <M>(h: HtmlBuilder<M>, props: HabitEditorProps<M>): ReadonlyArray<Html> => {
  const { habit, toMessage } = props
  if (habit.kind === "avoid") return []
  const step = habit.measure === "health" ? 1000 : 1

  return [
    Field(h, {
      label: "How you log it",
      children: [
        Segmented(h, {
          look: props.look,
          label: "How you log it",
          options: [
            { value: "check", label: "Tap once" },
            { value: "count", label: "Count" },
            { value: "health", label: "Apple Health" }
          ],
          selected: habit.measure,
          onChoose: (measure) => toMessage(Message.ChoseMeasure({ measure }))
        })
      ]
    }),
    ...(habit.measure === "check"
      ? []
      : [
          Field(h, {
            label: "Daily target",
            children: [
              FieldLine(h, {
                text: habit.unit === "" ? "Amount" : `${habit.unit} a day`,
                control: Stepper(h, {
                  label: "target",
                  value: habit.target.toLocaleString("en-CA"),
                  onLess: toMessage(Message.SteppedTarget({ by: -step })),
                  onMore: toMessage(Message.SteppedTarget({ by: step }))
                })
              }),
              TextInput(h, {
                label: "Unit",
                value: habit.unit,
                placeholder: "Unit, like cups or pages",
                onChange: (unit) => toMessage(Message.ChangedUnit({ unit }))
              })
            ]
          })
        ]),
    Field(h, {
      label: "How often",
      children: [
        FieldLine(h, {
          text: habit.perWeek === 7 ? "Every day" : "Times a week",
          control: Stepper(h, {
            label: "times a week",
            value: String(habit.perWeek),
            onLess: toMessage(Message.SteppedPerWeek({ by: -1 })),
            onMore: toMessage(Message.SteppedPerWeek({ by: 1 }))
          })
        }),
        FieldLine(h, {
          text: "Rest days between",
          control: Stepper(h, {
            label: "rest days",
            value: String(habit.restDays),
            onLess: toMessage(Message.SteppedRest({ by: -1 })),
            onMore: toMessage(Message.SteppedRest({ by: 1 }))
          })
        })
      ]
    }),
    Field(h, {
      label: "Streak",
      children: [
        FieldLine(h, {
          text: "Keep a streak (backfill only 1 day)",
          control: Toggle(h, { label: "Keep a streak", on: habit.streak, onToggle: toMessage(Message.ToggledStreak()) })
        })
      ]
    })
  ]
}

export const HabitEditor = <M>(h: HtmlBuilder<M>, props: HabitEditorProps<M>): Html => {
  const { habit, toMessage } = props

  return Stack(h, {
    gap: 0,
    children: [
      PageHeader(h, {
        look: props.look,
        title: props.isNew ? "New habit" : "Edit habit",
        actions: [Button(h, { label: "Cancel", onPress: props.onCancel, tone: "quiet" })]
      }),
      Field(h, {
        label: "Name",
        children: [
          TextInput(h, {
            label: "Name",
            value: habit.name,
            placeholder: "Read 20 minutes",
            onChange: (name) => toMessage(Message.ChangedName({ name }))
          })
        ]
      }),
      Field(h, {
        label: "Type",
        children: [
          Segmented(h, {
            look: props.look,
            label: "Type",
            options: [
              { value: "do", label: "Build" },
              { value: "avoid", label: "Avoid" }
            ],
            selected: habit.kind,
            onChoose: (kind) => toMessage(Message.ChoseKind({ kind }))
          })
        ]
      }),
      ...measureFields(h, props),
      Field(h, {
        label: "When",
        children: [
          Segmented(h, {
            look: props.look,
            label: "When",
            options: Slot.literals.map((slot) => ({ value: slot, label: slotLabels[slot] })),
            selected: habit.slot,
            onChoose: (slot) => toMessage(Message.ChoseSlot({ slot }))
          })
        ]
      }),
      Field(h, {
        label: "Category",
        children: [
          Chips(h, {
            label: "Category",
            options: props.categories.map((category) => ({
              value: category.id,
              label: category.name,
              color: hueVar(category.hue)
            })),
            selected: habit.category,
            onChoose: (id) =>
              toMessage(
                Message.ChoseCategory({
                  id,
                  hue: props.categories.find((category) => category.id === id)?.hue ?? habit.hue
                })
              )
          })
        ]
      }),
      Field(h, {
        label: "Colour",
        children: [
          Swatches(h, {
            label: "Colour",
            options: hues.map(([hue, label]) => ({ value: hue, label, color: hueVar(hue) })),
            selected: habit.hue,
            onChoose: (hue) => toMessage(Message.ChoseHue({ hue }))
          })
        ]
      }),
      Field(h, {
        label: "Weight in your score",
        children: [
          FieldLine(h, {
            text: habit.weight === 1 ? "Counts once" : `Counts ${habit.weight}×`,
            control: Stepper(h, {
              label: "weight",
              value: String(habit.weight),
              onLess: toMessage(Message.SteppedWeight({ by: -1 })),
              onMore: toMessage(Message.SteppedWeight({ by: 1 }))
            })
          })
        ]
      }),
      Stack(h, {
        direction: "row",
        spread: true,
        children: [
          ...(props.isNew ? [] : [Button(h, { label: "Archive", onPress: props.onArchive, tone: "danger" })]),
          Button(h, { label: props.isNew ? "Add habit" : "Save", onPress: props.onSave })
        ]
      })
    ]
  })
}
