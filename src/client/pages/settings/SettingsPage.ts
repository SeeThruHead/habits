import { Schema } from "effect"
import type { Update } from "foldkit"
import type { Html, HtmlBuilder } from "foldkit/html"
import { defineMessageUnion } from "foldkit/message"
import { defineView } from "foldkit/submodel"
import { Segmented } from "../../components/controls/Segmented.ts"
import { Stepper } from "../../components/controls/Stepper.ts"
import { Toggle } from "../../components/controls/Toggle.ts"
import { Card } from "../../components/layout/Card.ts"
import { Columns } from "../../components/layout/Columns.ts"
import { PageHeader } from "../../components/layout/PageHeader.ts"
import { Screen } from "../../components/layout/Screen.ts"
import { Section } from "../../components/layout/Section.ts"
import { Stack } from "../../components/layout/Stack.ts"
import { PaletteGrid, PaletteOption } from "../../components/settings/PalettePicker.ts"
import { SettingControls, SettingRow, SettingText, SettingValue } from "../../components/settings/SettingRow.ts"
import { Appearance, Look, Mode, Palette, looks, palettes } from "../../theme/themes.ts"

export const ReminderSlot = Schema.Literals(["morning", "afternoon", "evening"])
export type ReminderSlot = typeof ReminderSlot.Type

const Reminder = Schema.Struct({ slot: ReminderSlot, on: Schema.Boolean, minutes: Schema.Finite })
type Reminder = typeof Reminder.Type

const Token = Schema.Struct({ name: Schema.String, lastUsed: Schema.String })

export const Model = Schema.Struct({
  appearance: Appearance,
  cutoffHour: Schema.Finite,
  timeZone: Schema.String,
  away: Schema.Boolean,
  awayShare: Schema.Finite,
  skipsLeft: Schema.Finite,
  reminders: Schema.Array(Reminder),
  healthConnected: Schema.Boolean,
  tokens: Schema.Array(Token)
})
export type Model = typeof Model.Type

export const Message = defineMessageUnion({
  ChoseLook: { look: Look },
  ChosePalette: { palette: Palette },
  ChoseMode: { mode: Mode },
  SteppedCutoff: { by: Schema.Finite },
  ToggledAway: {},
  SteppedAwayShare: { by: Schema.Finite },
  ToggledReminder: { slot: ReminderSlot },
  SteppedReminder: { slot: ReminderSlot, by: Schema.Finite }
})
export type Message = typeof Message.Type

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

const changeReminder = (model: Model, slot: ReminderSlot, change: (reminder: Reminder) => Reminder): Model => ({
  ...model,
  reminders: model.reminders.map((reminder) => (reminder.slot === slot ? change(reminder) : reminder))
})

const withAppearance = (model: Model, change: Partial<Appearance>): Model => ({
  ...model,
  appearance: { ...model.appearance, ...change }
})

export const update = (model: Model, message: Message): Update.Return<Model, Message> =>
  Message.match<Update.Return<Model, Message>>(message, {
    ChoseLook: ({ look }) => ({ model: withAppearance(model, { look }) }),
    ChosePalette: ({ palette }) => ({ model: withAppearance(model, { palette }) }),
    ChoseMode: ({ mode }) => ({ model: withAppearance(model, { mode }) }),
    SteppedCutoff: ({ by }) => ({ model: { ...model, cutoffHour: clamp(model.cutoffHour + by, 0, 6) } }),
    ToggledAway: () => ({ model: { ...model, away: !model.away } }),
    SteppedAwayShare: ({ by }) => ({ model: { ...model, awayShare: clamp(model.awayShare + by, 0, 100) } }),
    ToggledReminder: ({ slot }) => ({
      model: changeReminder(model, slot, (reminder) => ({ ...reminder, on: !reminder.on }))
    }),
    SteppedReminder: ({ slot, by }) => ({
      model: changeReminder(model, slot, (reminder) => ({
        ...reminder,
        minutes: clamp(reminder.minutes + by, 300, 1380)
      }))
    })
  })

const time = (minutes: number): string => {
  const hour = Math.floor(minutes / 60)
  const suffix = hour >= 12 ? "PM" : "AM"

  return `${hour % 12 === 0 ? 12 : hour % 12}:${String(minutes % 60).padStart(2, "0")} ${suffix}`
}

const reminderLabels: { readonly [slot in ReminderSlot]: string } = {
  morning: "Morning",
  afternoon: "Afternoon",
  evening: "Evening"
}

const group = (h: HtmlBuilder<Message>, model: Model, title: string, rows: ReadonlyArray<Html>): Html =>
  Section(h, {
    look: model.appearance.look,
    title,
    spaced: true,
    children: [Card(h, { look: model.appearance.look, children: rows })]
  })

const appearance = (h: HtmlBuilder<Message>, model: Model): Html => {
  const look = model.appearance.look

  return group(h, model, "Appearance", [
    SettingRow(h, {
      first: true,
      children: [
        SettingText(h, { label: "Style" }),
        Segmented(h, {
          look,
          label: "Style",
          options: looks.map(([value, label]) => ({ value, label })),
          selected: look,
          onChoose: (choice) => Message.ChoseLook({ look: choice })
        })
      ]
    }),
    SettingRow(h, {
      children: [
        SettingText(h, { label: "Theme" }),
        Segmented(h, {
          look,
          label: "Theme",
          options: [
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" }
          ],
          selected: model.appearance.mode,
          onChoose: (mode) => Message.ChoseMode({ mode })
        })
      ]
    }),
    SettingRow(h, {
      stacked: true,
      children: [
        SettingText(h, { label: "Palette" }),
        PaletteGrid(h, {
          children: palettes.map(([palette, label]) =>
            PaletteOption(h, {
              preview: { ...model.appearance, palette },
              label,
              selected: model.appearance.palette === palette,
              onChoose: Message.ChosePalette({ palette })
            })
          )
        })
      ]
    })
  ])
}

const day = (h: HtmlBuilder<Message>, model: Model): Html =>
  group(h, model, "Your day", [
    SettingRow(h, {
      first: true,
      children: [SettingText(h, { label: "Week starts" }), SettingValue(h, { text: "Sunday" })]
    }),
    SettingRow(h, {
      children: [
        SettingText(h, { label: "Day ends at", hint: "Taps before this count for the day before" }),
        Stepper(h, {
          label: "day end",
          value: time(model.cutoffHour * 60),
          onLess: Message.SteppedCutoff({ by: -1 }),
          onMore: Message.SteppedCutoff({ by: 1 })
        })
      ]
    }),
    SettingRow(h, { children: [SettingText(h, { label: "Time zone" }), SettingValue(h, { text: model.timeZone })] })
  ])

const away = (h: HtmlBuilder<Message>, model: Model): Html =>
  group(h, model, "Away and skips", [
    SettingRow(h, {
      first: true,
      children: [
        SettingText(h, { label: "I'm away", hint: "Targets drop while you travel" }),
        Toggle(h, { label: "I'm away", on: model.away, onToggle: Message.ToggledAway() })
      ]
    }),
    SettingRow(h, {
      children: [
        SettingText(h, { label: "Targets while away", hint: "Share of the usual target" }),
        Stepper(h, {
          label: "away share",
          value: `${model.awayShare}%`,
          onLess: Message.SteppedAwayShare({ by: -10 }),
          onMore: Message.SteppedAwayShare({ by: 10 })
        })
      ]
    }),
    SettingRow(h, {
      children: [
        SettingText(h, { label: "Skip tokens", hint: "Earn one back for every 10 days you finish everything" }),
        SettingValue(h, { text: `${model.skipsLeft} left` })
      ]
    })
  ])

const reminderRow = (h: HtmlBuilder<Message>, reminder: Reminder, first: boolean): Html =>
  SettingRow(h, {
    first,
    children: [
      SettingText(h, { label: reminderLabels[reminder.slot], hint: reminder.on ? time(reminder.minutes) : "Off" }),
      SettingControls(h, {
        children: [
          ...(reminder.on
            ? [
                Stepper(h, {
                  label: `${reminder.slot} time`,
                  value: time(reminder.minutes),
                  onLess: Message.SteppedReminder({ slot: reminder.slot, by: -30 }),
                  onMore: Message.SteppedReminder({ slot: reminder.slot, by: 30 })
                })
              ]
            : []),
          Toggle(h, {
            label: `${reminderLabels[reminder.slot]} reminder`,
            on: reminder.on,
            onToggle: Message.ToggledReminder({ slot: reminder.slot })
          })
        ]
      })
    ]
  })

const reminders = (h: HtmlBuilder<Message>, model: Model): Html =>
  group(
    h,
    model,
    "Reminders",
    model.reminders.map((reminder, index) => reminderRow(h, reminder, index === 0))
  )

const connections = (h: HtmlBuilder<Message>, model: Model): Html =>
  group(h, model, "Connections", [
    SettingRow(h, {
      first: true,
      children: [
        SettingText(h, { label: "Apple Health", hint: "Steps arrive through the iOS Shortcut" }),
        SettingValue(h, { text: model.healthConnected ? "Connected" : "Set up", good: model.healthConnected })
      ]
    }),
    ...model.tokens.map((token) =>
      SettingRow(h, {
        children: [
          SettingText(h, { label: token.name, hint: `Agent access, last used ${token.lastUsed}` }),
          SettingValue(h, { text: "Revoke" })
        ]
      })
    )
  ])

export const page = (model: Model, h: HtmlBuilder<Message>): Html =>
  Screen(h, {
    children: [
      PageHeader(h, { look: model.appearance.look, title: "Settings" }),
      appearance(h, model),
      day(h, model),
      away(h, model),
      reminders(h, model),
      connections(h, model)
    ]
  })

export const deskPage = (model: Model, h: HtmlBuilder<Message>): Html =>
  Stack(h, {
    gap: 0,
    children: [
      PageHeader(h, { look: model.appearance.look, title: "Settings" }),
      Columns(h, {
        template: "repeat(2, minmax(0, 1fr))",
        gap: 28,
        children: [
          Stack(h, { gap: 0, children: [appearance(h, model), connections(h, model)] }),
          Stack(h, { gap: 0, children: [day(h, model), away(h, model), reminders(h, model)] })
        ]
      })
    ]
  })

export const view = defineView<Model, Message>(page)

export const deskView = defineView<Model, Message>(deskPage)
