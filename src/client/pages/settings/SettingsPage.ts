import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import { defineView } from "foldkit/submodel"
import { Button } from "../../components/controls/Button.ts"
import { FieldError } from "../../components/controls/Field.ts"
import { Segmented } from "../../components/controls/Segmented.ts"
import { Stepper } from "../../components/controls/Stepper.ts"
import { TextInput } from "../../components/controls/TextInput.ts"
import { Toggle } from "../../components/controls/Toggle.ts"
import { Card } from "../../components/layout/Card.ts"
import { Columns } from "../../components/layout/Columns.ts"
import { PageHeader } from "../../components/layout/PageHeader.ts"
import { Screen } from "../../components/layout/Screen.ts"
import { Section } from "../../components/layout/Section.ts"
import { Stack } from "../../components/layout/Stack.ts"
import { PaletteGrid, PaletteOption } from "../../components/settings/PalettePicker.ts"
import { SecretBox } from "../../components/settings/SecretBox.ts"
import { SettingControls, SettingRow, SettingText, SettingValue } from "../../components/settings/SettingRow.ts"
import type { ApiTokenSummary } from "../../../domains/identity/ApiToken.ts"
import type { Preferences, Reminder, ReminderSlot } from "../../../domains/identity/Preferences.ts"
import type { PushState } from "../../api/BrowserPush.ts"
import { looks, palettes } from "../../theme/themes.ts"
import { Message } from "./update.ts"
import type { Model } from "./update.ts"

export type Props = {
  readonly ui: Model
  readonly preferences: Preferences
  readonly tokens: ReadonlyArray<ApiTokenSummary>
  readonly displayName: string
  readonly username: string | null
  readonly origin: string
}

export const clockTime = (minutes: number): string => {
  const hour = Math.floor(minutes / 60)
  const suffix = hour >= 12 ? "PM" : "AM"

  return `${hour % 12 === 0 ? 12 : hour % 12}:${String(minutes % 60).padStart(2, "0")} ${suffix}`
}

const reminderLabels: { readonly [slot in ReminderSlot]: string } = {
  morning: "Morning",
  afternoon: "Afternoon",
  evening: "Evening"
}

const group = (h: HtmlBuilder<Message>, props: Props, title: string, rows: ReadonlyArray<Html>): Html =>
  Section(h, {
    look: props.preferences.appearance.look,
    title,
    spaced: true,
    children: [Card(h, { look: props.preferences.appearance.look, children: rows })]
  })

const appearance = (h: HtmlBuilder<Message>, props: Props): Html => {
  const current = props.preferences.appearance

  return group(h, props, "Appearance", [
    SettingRow(h, {
      first: true,
      children: [
        SettingText(h, { label: "Style" }),
        Segmented(h, {
          look: current.look,
          label: "Style",
          options: looks.map(([value, label]) => ({ value, label })),
          selected: current.look,
          onChoose: (look) => Message.ChoseLook({ look })
        })
      ]
    }),
    SettingRow(h, {
      children: [
        SettingText(h, { label: "Theme" }),
        Segmented(h, {
          look: current.look,
          label: "Theme",
          options: [
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" }
          ],
          selected: current.mode,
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
              preview: { ...current, palette },
              label,
              selected: current.palette === palette,
              onChoose: Message.ChosePalette({ palette })
            })
          )
        })
      ]
    })
  ])
}

const day = (h: HtmlBuilder<Message>, props: Props): Html =>
  group(h, props, "Your day", [
    SettingRow(h, {
      first: true,
      children: [SettingText(h, { label: "Week starts" }), SettingValue(h, { text: "Sunday" })]
    }),
    SettingRow(h, {
      children: [
        SettingText(h, { label: "Day ends at", hint: "Taps before this count for the day before" }),
        Stepper(h, {
          label: "day end",
          value: clockTime(props.preferences.dayCutoffHour * 60),
          onLess: Message.SteppedCutoff({ by: -1 }),
          onMore: Message.SteppedCutoff({ by: 1 })
        })
      ]
    }),
    SettingRow(h, {
      children: [SettingText(h, { label: "Time zone" }), SettingValue(h, { text: props.preferences.timeZone })]
    })
  ])

const away = (h: HtmlBuilder<Message>, props: Props): Html =>
  group(h, props, "Away", [
    SettingRow(h, {
      first: true,
      children: [
        SettingText(h, { label: "I'm away", hint: "Targets drop while you travel" }),
        Toggle(h, { label: "I'm away", on: props.preferences.away, onToggle: Message.ToggledAway() })
      ]
    }),
    SettingRow(h, {
      children: [
        SettingText(h, { label: "Targets while away", hint: "Share of the usual target" }),
        Stepper(h, {
          label: "away share",
          value: `${props.preferences.awayShare}%`,
          onLess: Message.SteppedAwayShare({ by: -10 }),
          onMore: Message.SteppedAwayShare({ by: 10 })
        })
      ]
    })
  ])

const pushHints: { readonly [state in PushState]: string } = {
  checking: "Checking this device…",
  unsupported: "Open habits from your Home Screen icon to get them",
  off: "Off on this device",
  blocked: "Blocked in your phone's Settings",
  on: "On for this device"
}

const pushControls = (h: HtmlBuilder<Message>, state: PushState): ReadonlyArray<Html> => {
  if (state === "off") return [Button(h, { label: "Turn on", onPress: Message.PressedEnablePush() })]
  if (state === "blocked")
    return [Button(h, { label: "Try again", onPress: Message.PressedEnablePush(), tone: "quiet" })]
  if (state === "on") return [Button(h, { label: "Turn off", onPress: Message.PressedDisablePush(), tone: "quiet" })]

  return []
}

const notifications = (h: HtmlBuilder<Message>, props: Props): Html =>
  group(h, props, "Notifications", [
    SettingRow(h, {
      first: true,
      children: [
        SettingText(h, { label: "This device", hint: pushHints[props.ui.push] }),
        ...pushControls(h, props.ui.push)
      ]
    }),
    ...(props.ui.push === "on"
      ? [
          SettingRow(h, {
            children: [
              SettingText(h, { label: "Test notification", hint: "Goes to every device that has them on" }),
              Button(h, { label: "Send a test", onPress: Message.PressedTestPush(), tone: "quiet" })
            ]
          })
        ]
      : []),
    ...Option.match(props.ui.pushNote, {
      onNone: () => [],
      onSome: (text) => [SettingRow(h, { children: [SettingText(h, { label: text })] })]
    })
  ])

const reminderRow = (h: HtmlBuilder<Message>, reminder: Reminder, first: boolean): Html =>
  SettingRow(h, {
    first,
    children: [
      SettingText(h, { label: reminderLabels[reminder.slot], hint: reminder.on ? clockTime(reminder.minute) : "Off" }),
      SettingControls(h, {
        children: [
          ...(reminder.on
            ? [
                Stepper(h, {
                  label: `${reminder.slot} time`,
                  value: clockTime(reminder.minute),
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

const reminders = (h: HtmlBuilder<Message>, props: Props): Html =>
  group(
    h,
    props,
    "Reminders",
    props.preferences.reminders.map((reminder, index) => reminderRow(h, reminder, index === 0))
  )

const secretLines = (props: Props, secret: string) => [
  secret,
  `claude mcp add --transport http habits ${props.origin}/mcp --header "Authorization: Bearer ${secret}"`
]

const agents = (h: HtmlBuilder<Message>, props: Props): Html =>
  group(h, props, "Agents", [
    ...props.tokens.map((token, index) =>
      SettingRow(h, {
        first: index === 0,
        children: [
          SettingText(h, { label: token.name, hint: "Can read and change your habits over MCP" }),
          Button(h, { label: "Revoke", onPress: Message.RevokedToken({ id: token.id }), tone: "danger" })
        ]
      })
    ),
    SettingRow(h, {
      first: props.tokens.length === 0,
      stacked: true,
      children: [
        SettingText(h, { label: "Connect an agent", hint: "Claude Code, Codex or Claude Desktop" }),
        Stack(h, {
          direction: "row",
          children: [
            TextInput(h, {
              label: "Token name",
              value: props.ui.tokenName,
              placeholder: "Claude Code",
              onChange: (name) => Message.ChangedTokenName({ name })
            }),
            Button(h, { label: "Create token", onPress: Message.CreatedToken() })
          ]
        }),
        ...Option.match(props.ui.error, { onNone: () => [], onSome: (text) => [FieldError(h, { text })] }),
        ...Option.match(props.ui.secret, {
          onNone: () => [],
          onSome: (secret) => [
            SecretBox(h, { label: "Copy this now. It won't be shown again.", lines: secretLines(props, secret) }),
            Button(h, { label: "Done", onPress: Message.DismissedSecret(), tone: "quiet" })
          ]
        })
      ]
    })
  ])

const account = (h: HtmlBuilder<Message>, props: Props): Html =>
  group(h, props, "Account", [
    SettingRow(h, {
      first: true,
      children: [
        SettingText(h, {
          label: props.displayName,
          hint: props.username === null ? "Signed in" : `Signed in as ${props.username}`
        }),
        Button(h, { label: "Log out", onPress: Message.PressedLogOut(), tone: "quiet" })
      ]
    })
  ])

export const page = (props: Props, h: HtmlBuilder<Message>): Html =>
  Screen(h, {
    children: [
      PageHeader(h, { look: props.preferences.appearance.look, title: "Settings" }),
      appearance(h, props),
      day(h, props),
      away(h, props),
      notifications(h, props),
      reminders(h, props),
      agents(h, props),
      account(h, props)
    ]
  })

export const deskPage = (props: Props, h: HtmlBuilder<Message>): Html =>
  Stack(h, {
    gap: 0,
    children: [
      PageHeader(h, { look: props.preferences.appearance.look, title: "Settings" }),
      Columns(h, {
        template: "repeat(2, minmax(0, 1fr))",
        gap: 28,
        children: [
          Stack(h, { gap: 0, children: [appearance(h, props), agents(h, props)] }),
          Stack(h, {
            gap: 0,
            children: [day(h, props), away(h, props), notifications(h, props), reminders(h, props), account(h, props)]
          })
        ]
      })
    ]
  })

export const view = defineView<Props, Message>(page)

export const deskView = defineView<Props, Message>(deskPage)
