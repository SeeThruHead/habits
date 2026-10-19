import { Schema } from "effect"
import type { Update } from "foldkit"
import * as Command from "foldkit/command"
import type { Html, HtmlBuilder } from "foldkit/html"
import { defineMessageUnion } from "foldkit/message"
import { PhoneShell } from "../components/layout/PhoneShell.ts"
import { Themed } from "../components/layout/Themed.ts"
import * as Habits from "../pages/habits/HabitsPage.ts"
import * as Progress from "../pages/progress/ProgressPage.ts"
import * as Settings from "../pages/settings/SettingsPage.ts"
import * as Today from "../pages/today/TodayPage.ts"

export const Tab = Schema.Literals(["today", "progress", "habits", "settings"])
export type Tab = typeof Tab.Type

export const Model = Schema.Struct({
  tab: Tab,
  today: Today.Model,
  progress: Progress.Model,
  habits: Habits.Model,
  settings: Settings.Model
})
export type Model = typeof Model.Type

export const Message = defineMessageUnion({
  ChoseTab: { tab: Tab },
  GotToday: { message: Today.Message },
  GotProgress: { message: Progress.Message },
  GotHabits: { message: Habits.Message },
  GotSettings: { message: Settings.Message }
})
export type Message = typeof Message.Type

export const update = (model: Model, message: Message): Update.Return<Model, Message> =>
  Message.match<Update.Return<Model, Message>>(message, {
    ChoseTab: ({ tab }) => ({ model: { ...model, tab } }),
    GotToday: ({ message: child }) => {
      const next = Today.update(model.today, child)

      return {
        model: { ...model, today: next.model },
        commands: Command.mapMessages(next.commands, (lifted) => Message.GotToday({ message: lifted }))
      }
    },
    GotProgress: ({ message: child }) => ({
      model: { ...model, progress: Progress.update(model.progress, child).model }
    }),
    GotHabits: ({ message: child }) => ({ model: { ...model, habits: Habits.update(model.habits, child).model } }),
    GotSettings: ({ message: child }) => ({
      model: { ...model, settings: Settings.update(model.settings, child).model }
    })
  })

const tabs = [
  { value: "today", label: "Today" },
  { value: "progress", label: "Progress" },
  { value: "habits", label: "Habits" },
  { value: "settings", label: "Settings" }
] as const

const page = (h: HtmlBuilder<Message>, model: Model): Html => {
  const look = model.settings.appearance.look
  if (model.tab === "today")
    return h.submodel({
      slotId: "today",
      view: Today.view,
      model: { ...model.today, look },
      toParentMessage: (message) => Message.GotToday({ message })
    })
  if (model.tab === "progress")
    return h.submodel({
      slotId: "progress",
      view: Progress.view,
      model: { ...model.progress, look },
      toParentMessage: (message) => Message.GotProgress({ message })
    })
  if (model.tab === "habits")
    return h.submodel({
      slotId: "habits",
      view: Habits.view,
      model: { ...model.habits, look },
      toParentMessage: (message) => Message.GotHabits({ message })
    })

  return h.submodel({
    slotId: "settings",
    view: Settings.view,
    model: model.settings,
    toParentMessage: (message) => Message.GotSettings({ message })
  })
}

export const view = (model: Model, h: HtmlBuilder<Message>): Html =>
  Themed(h, {
    appearance: model.settings.appearance,
    children: [
      PhoneShell(h, {
        tabs,
        active: model.tab,
        onChoose: (tab) => Message.ChoseTab({ tab }),
        children: [page(h, model)]
      })
    ]
  })
