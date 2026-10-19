import { Schema } from "effect"
import type { Update } from "foldkit"
import type { Html, HtmlBuilder } from "foldkit/html"
import { defineMessageUnion } from "foldkit/message"
import { DeskShell } from "../components/layout/DeskShell.ts"
import { Narrow } from "../components/layout/Narrow.ts"
import { Themed } from "../components/layout/Themed.ts"
import * as Dashboard from "../pages/dashboard/DashboardPage.ts"
import * as Habits from "../pages/habits/HabitsPage.ts"
import * as Settings from "../pages/settings/SettingsPage.ts"
import * as Command from "foldkit/command"
import * as Today from "../pages/today/TodayPage.ts"

export const Page = Schema.Literals(["today", "board", "habits", "settings"])
export type Page = typeof Page.Type

export const Model = Schema.Struct({
  page: Page,
  today: Today.Model,
  dashboard: Dashboard.Model,
  habits: Habits.Model,
  settings: Settings.Model
})
export type Model = typeof Model.Type

export const Message = defineMessageUnion({
  Navigated: { target: Schema.String },
  GotToday: { message: Today.Message },
  GotDashboard: { message: Dashboard.Message },
  GotHabits: { message: Habits.Message },
  GotSettings: { message: Settings.Message }
})
export type Message = typeof Message.Type

const navigated = (model: Model, target: string): Model => {
  if (target === "today") return { ...model, page: "today" }
  if (target === "habits") return { ...model, page: "habits" }
  if (target === "settings") return { ...model, page: "settings" }

  return { ...model, page: "board", dashboard: { ...model.dashboard, board: target, adding: false } }
}

export const update = (model: Model, message: Message): Update.Return<Model, Message> =>
  Message.match<Update.Return<Model, Message>>(message, {
    Navigated: ({ target }) => ({ model: navigated(model, target) }),
    GotToday: ({ message: child }) => {
      const next = Today.update(model.today, child)

      return {
        model: { ...model, today: next.model },
        commands: Command.mapMessages(next.commands, (lifted) => Message.GotToday({ message: lifted }))
      }
    },
    GotDashboard: ({ message: child }) => ({
      model: { ...model, dashboard: Dashboard.update(model.dashboard, child).model }
    }),
    GotHabits: ({ message: child }) => ({ model: { ...model, habits: Habits.update(model.habits, child).model } }),
    GotSettings: ({ message: child }) => ({
      model: { ...model, settings: Settings.update(model.settings, child).model }
    })
  })

const active = (model: Model): string => (model.page === "board" ? model.dashboard.board : model.page)

const page = (h: HtmlBuilder<Message>, model: Model): Html => {
  const look = model.settings.appearance.look
  if (model.page === "today")
    return Narrow(h, {
      children: [
        h.submodel({
          slotId: "today",
          view: Today.view,
          model: { ...model.today, look },
          toParentMessage: (message) => Message.GotToday({ message })
        })
      ]
    })
  if (model.page === "habits")
    return h.submodel({
      slotId: "habits",
      view: Habits.deskView,
      model: { ...model.habits, look },
      toParentMessage: (message) => Message.GotHabits({ message })
    })
  if (model.page === "settings")
    return h.submodel({
      slotId: "settings",
      view: Settings.deskView,
      model: model.settings,
      toParentMessage: (message) => Message.GotSettings({ message })
    })

  return h.submodel({
    slotId: "board",
    view: Dashboard.view,
    model: { ...model.dashboard, look },
    toParentMessage: (message) => Message.GotDashboard({ message })
  })
}

export const view = (model: Model, h: HtmlBuilder<Message>): Html =>
  Themed(h, {
    appearance: model.settings.appearance,
    children: [
      DeskShell(h, {
        brand: "habits",
        groups: [
          { title: "Do", items: [{ value: "today", label: "Today" }] },
          {
            title: "Dashboards",
            items: model.dashboard.boards.map((board) => ({ value: board.id, label: board.name }))
          },
          {
            title: "Manage",
            items: [
              { value: "habits", label: "Habits" },
              { value: "settings", label: "Settings" }
            ]
          }
        ],
        active: active(model),
        onChoose: (target) => Message.Navigated({ target }),
        children: [page(h, model)]
      })
    ]
  })
