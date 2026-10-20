import type { Html, HtmlBuilder } from "foldkit/html"
import { Button } from "../../../components/controls/Button.ts"
import { Chips } from "../../../components/controls/Chips.ts"
import { Field, FieldError, FieldLine } from "../../../components/controls/Field.ts"
import { Segmented } from "../../../components/controls/Segmented.ts"
import { Stepper } from "../../../components/controls/Stepper.ts"
import { Swatches } from "../../../components/controls/Swatches.ts"
import { TextInput } from "../../../components/controls/TextInput.ts"
import { Toggle } from "../../../components/controls/Toggle.ts"
import { PageHeader } from "../../../components/layout/PageHeader.ts"
import { Stack } from "../../../components/layout/Stack.ts"
import { Slot } from "../../../../domains/catalogue/Habit.ts"
import type { Category } from "../../../../domains/catalogue/Category.ts"
import { hueVar, hues } from "../../../theme/themes.ts"
import type { Look } from "../../../theme/themes.ts"
import { slotLabels } from "../habit.ts"
import { Message } from "./draft.ts"
import type { Draft } from "./draft.ts"

export type HabitEditorProps<M> = {
  readonly look: Look
  readonly draft: Draft
  readonly categories: ReadonlyArray<Category>
  readonly toMessage: (message: Message) => M
  readonly onSave: M
  readonly onCancel: M
  readonly onArchive: M
  readonly onLog: M
  readonly onNewCategory: M
}

const measureFields = <M>(h: HtmlBuilder<M>, props: HabitEditorProps<M>): ReadonlyArray<Html> => {
  const { draft: habit, toMessage } = props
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
        }),
        ...(habit.perWeek === 7
          ? []
          : [
              FieldLine(h, {
                text: "Make up a missed day later in the week",
                control: Toggle(h, {
                  label: "Allow make-ups",
                  on: habit.makeUp,
                  onToggle: toMessage(Message.ToggledMakeUp())
                })
              })
            ])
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
  const { draft: habit, toMessage } = props
  const isNew = habit.habitId === null

  return Stack(h, {
    gap: 0,
    children: [
      PageHeader(h, {
        look: props.look,
        title: isNew ? "New habit" : "Edit habit",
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
          ...(props.categories.length === 0
            ? [
                FieldLine(h, {
                  text: "No categories yet",
                  control: Button(h, { label: "New category", onPress: props.onNewCategory, tone: "quiet" })
                })
              ]
            : []),
          Chips(h, {
            label: "Category",
            options: props.categories.map((category) => ({
              value: category.id,
              label: category.name,
              color: hueVar(category.hue)
            })),
            selected: habit.categoryId ?? undefined,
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
        label: "Tracked since",
        children: [
          TextInput(h, {
            label: "Tracked since",
            type: "date",
            value: habit.trackedSince,
            placeholder: "",
            onChange: (day) => toMessage(Message.ChangedTrackedSince({ day }))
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
      ...(habit.error === null ? [] : [FieldError(h, { text: habit.error })]),
      Stack(h, {
        direction: "row",
        spread: true,
        children: [
          ...(isNew ? [] : [Button(h, { label: "Archive", onPress: props.onArchive, tone: "danger" })]),
          ...(isNew || habit.kind === "avoid"
            ? []
            : [Button(h, { label: "Log it today", onPress: props.onLog, tone: "quiet" })]),
          Button(h, { label: isNew ? "Add habit" : "Save", onPress: props.onSave })
        ]
      })
    ]
  })
}
