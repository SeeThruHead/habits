import { Option, Schema } from "effect"
import { Board } from "../../domains/dashboards/Board.ts"
import { ProfileView } from "../../features/account/contract.ts"
import { Catalogue } from "../../features/habits/contract.ts"
import { Counts } from "../../features/log/contract.ts"
import { BoardId } from "../../kernel/Ids.ts"
import * as Auth from "../pages/auth/update.ts"
import * as Dashboard from "../pages/dashboard/update.ts"
import * as Habits from "../pages/habits/update.ts"
import * as Progress from "../pages/progress/update.ts"
import * as Settings from "../pages/settings/update.ts"
import * as Today from "../pages/today/update.ts"

export const wideAt = 960

export const Page = Schema.Literals(["today", "progress", "habits", "settings", "board"])
export type Page = typeof Page.Type

export const Data = Schema.Struct({
  profile: ProfileView,
  catalogue: Catalogue,
  counts: Counts,
  boards: Schema.Array(Board)
})
export type Data = typeof Data.Type

export const Ui = Schema.Struct({
  today: Today.Model,
  progress: Progress.Model,
  habits: Habits.Model,
  settings: Settings.Model,
  dashboard: Dashboard.Model
})
export type Ui = typeof Ui.Type

export const initialUi: Ui = {
  today: Today.initial,
  progress: Progress.initial,
  habits: Habits.initial,
  settings: Settings.initial,
  dashboard: Dashboard.initial
}

export const Session = Schema.Union([
  Schema.TaggedStruct("Loading", {}),
  Schema.TaggedStruct("SignedOut", { auth: Auth.Model }),
  Schema.TaggedStruct("Ready", { data: Data, page: Page, board: Schema.Option(BoardId), ui: Ui })
])
export type Session = typeof Session.Type

export type Ready = Extract<Session, { readonly _tag: "Ready" }>

export const Model = Schema.Struct({
  width: Schema.Finite,
  origin: Schema.String,
  session: Session,
  notice: Schema.Option(Schema.String),
  offline: Schema.Boolean
})
export type Model = typeof Model.Type

export const isWide = (model: Model): boolean => model.width >= wideAt

export const initial = (width: number, origin: string): Model => ({
  width,
  origin,
  session: { _tag: "Loading" },
  notice: Option.none(),
  offline: false
})

export const ready = (data: Data, wide: boolean): Ready => ({
  _tag: "Ready",
  data,
  page: wide ? "board" : "today",
  board: Option.fromNullishOr(data.boards[0]?.id),
  ui: initialUi
})
