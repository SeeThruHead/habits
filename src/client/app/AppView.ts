import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import { Centered } from "../components/layout/Centered.ts"
import { DeskShell } from "../components/layout/DeskShell.ts"
import { EmptyState } from "../components/layout/EmptyState.ts"
import { Narrow } from "../components/layout/Narrow.ts"
import { Notice } from "../components/layout/Notice.ts"
import { PhoneShell } from "../components/layout/PhoneShell.ts"
import { Themed } from "../components/layout/Themed.ts"
import * as AuthPage from "../pages/auth/AuthPage.ts"
import * as DashboardPage from "../pages/dashboard/DashboardPage.ts"
import * as DashboardProps from "../pages/dashboard/props.ts"
import * as HabitsPage from "../pages/habits/HabitsPage.ts"
import * as HabitsProps from "../pages/habits/props.ts"
import * as ProgressPage from "../pages/progress/ProgressPage.ts"
import * as ProgressProps from "../pages/progress/props.ts"
import * as SettingsPage from "../pages/settings/SettingsPage.ts"
import * as SettingsProps from "../pages/settings/props.ts"
import * as TodayPage from "../pages/today/TodayPage.ts"
import * as TodayProps from "../pages/today/props.ts"
import * as Today from "../pages/today/update.ts"
import { defaultAppearance } from "../theme/themes.ts"
import { Message } from "./messages.ts"
import { isWide } from "./model.ts"
import { deskItems, deskPageOf, phoneTabs } from "./pages.ts"
import type { Model, Page, Ready } from "./model.ts"
import { currentBoard } from "./update.ts"

const today = (h: HtmlBuilder<Message>, session: Ready): Html =>
  h.submodel({
    slotId: "today",
    view: TodayPage.view,
    model: TodayProps.propsFrom(session.data, session.ui.today),
    toParentMessage: (message) => Message.GotToday({ message })
  })

const progress = (h: HtmlBuilder<Message>, session: Ready): Html =>
  h.submodel({
    slotId: "progress",
    view: ProgressPage.view,
    model: ProgressProps.propsFrom(session.data, session.ui.progress),
    toParentMessage: (message) => Message.GotProgress({ message })
  })

const habits = (h: HtmlBuilder<Message>, session: Ready, wide: boolean): Html =>
  h.submodel({
    slotId: wide ? "habits-desk" : "habits",
    view: wide ? HabitsPage.deskView : HabitsPage.view,
    model: HabitsProps.propsFrom(session.data, session.ui.habits),
    toParentMessage: (message) => Message.GotHabits({ message })
  })

const settings = (h: HtmlBuilder<Message>, model: Model, session: Ready, wide: boolean): Html =>
  h.submodel({
    slotId: wide ? "settings-desk" : "settings",
    view: wide ? SettingsPage.deskView : SettingsPage.view,
    model: SettingsProps.propsFrom(session.data, session.ui.settings, model.origin),
    toParentMessage: (message) => Message.GotSettings({ message })
  })

const board = (h: HtmlBuilder<Message>, session: Ready): Html =>
  Option.match(currentBoard(session), {
    onNone: () => EmptyState(h, { title: "No dashboards", text: "Dashboards appear here once you add one." }),
    onSome: (current) =>
      h.submodel({
        slotId: `board-${current.id}`,
        view: DashboardPage.view,
        model: DashboardProps.propsFrom(session.data, session.ui.dashboard, current),
        toParentMessage: (message) => Message.GotDashboard({ message })
      })
  })

const phonePage = (h: HtmlBuilder<Message>, model: Model, session: Ready): Html => {
  if (session.page === "habits") return habits(h, session, false)
  if (session.page === "settings") return settings(h, model, session, false)
  if (session.page === "progress" || session.page === "board") return progress(h, session)

  return today(h, session)
}

const deskPage = (h: HtmlBuilder<Message>, model: Model, session: Ready): Html => {
  if (session.page === "today") return Narrow(h, { children: [today(h, session)] })
  if (session.page === "habits") return habits(h, session, true)
  if (session.page === "settings") return settings(h, model, session, true)

  return board(h, session)
}

const phone = (h: HtmlBuilder<Message>, model: Model, session: Ready): Html =>
  PhoneShell(h, {
    tabs: phoneTabs,
    active: session.page === "board" ? "progress" : session.page,
    onChoose: (page: Page) => Message.Navigated({ page, board: null }),
    ...(Today.isPressing(session.ui.today)
      ? { onScroll: Message.GotToday({ message: Today.Message.ScrolledPage() }) }
      : {}),
    children: [phonePage(h, model, session)]
  })

const navTarget = (value: string): { readonly page: Page; readonly board: string | null } => {
  const page = deskPageOf(value)

  return page === undefined ? { page: "board", board: value } : { page, board: null }
}

const desk = (h: HtmlBuilder<Message>, model: Model, session: Ready): Html => {
  const active =
    session.page === "board"
      ? Option.match(currentBoard(session), { onNone: () => "", onSome: (current) => current.id })
      : session.page

  return DeskShell(h, {
    brand: "habits",
    groups: [
      { title: "Do", items: deskItems("Do") },
      { title: "Dashboards", items: session.data.boards.map((item) => ({ value: item.id, label: item.name })) },
      { title: "Manage", items: deskItems("Manage") }
    ],
    active,
    onChoose: (value: string) => {
      const target = navTarget(value)
      const boardId = session.data.boards.find((item) => item.id === target.board)?.id ?? null

      return Message.Navigated({ page: target.page, board: boardId })
    },
    children: [deskPage(h, model, session)]
  })
}

const offlineNote = "You're offline. Taps are saved on this phone and sent when you're back online."

const notice = (h: HtmlBuilder<Message>, model: Model): ReadonlyArray<Html> => [
  ...(model.offline ? [Notice(h, { text: offlineNote, onDismiss: Message.DismissedOffline() })] : []),
  ...Option.match(model.notice, {
    onNone: () => [],
    onSome: (text) => [Notice(h, { text, onDismiss: Message.DismissedNotice() })]
  })
]

const body = (h: HtmlBuilder<Message>, model: Model): Html => {
  const session = model.session
  if (session._tag === "Loading") return Centered(h, { title: "habits", children: [] })
  if (session._tag === "SignedOut")
    return h.submodel({
      slotId: "auth",
      view: AuthPage.view,
      model: { ui: session.auth, look: defaultAppearance.look },
      toParentMessage: (message) => Message.GotAuth({ message })
    })

  return isWide(model) ? desk(h, model, session) : phone(h, model, session)
}

const appearanceOf = (model: Model) =>
  model.session._tag === "Ready" ? model.session.data.profile.profile.preferences.appearance : defaultAppearance

export const view = (model: Model, h: HtmlBuilder<Message>): Html =>
  Themed(h, { appearance: appearanceOf(model), children: [body(h, model), ...notice(h, model)] })
