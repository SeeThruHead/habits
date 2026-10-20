import { EventSequenceNumber } from "@livestore/common/schema"
import { Effect, Layer } from "effect"
import { CatalogueLegacyRepo } from "../domains/catalogue/CatalogueLegacyRepo.ts"
import { DashboardsLegacyRepo } from "../domains/dashboards/DashboardsLegacyRepo.ts"
import { Identity } from "../domains/identity/Identity.ts"
import { TrackingLegacyRepo } from "../domains/tracking/TrackingLegacyRepo.ts"
import { EventLog } from "../framework/EventLog.ts"
import type { Encoded } from "../framework/Live.ts"
import type { UserId } from "../kernel/Ids.ts"

export const importedBy = "import"

const numbered = (all: ReadonlyArray<Encoded>) =>
  all.map((event, index) => ({
    name: event.name,
    args: event.args,
    seqNum: EventSequenceNumber.Global.make(index + 1),
    parentSeqNum: EventSequenceNumber.Global.make(index),
    clientId: importedBy,
    sessionId: importedBy
  }))

const user = Effect.fn("Import.user")(function* (userId: UserId) {
  const log = yield* EventLog
  if ((yield* log.head(userId)) > 0) return 0
  const catalogue = yield* (yield* CatalogueLegacyRepo).eventsFor(userId)
  const boards = yield* (yield* DashboardsLegacyRepo).eventsFor(userId)
  const entries = yield* (yield* TrackingLegacyRepo).eventsFor(userId)
  const all = [...catalogue, ...boards, ...entries]
  if (all.length === 0) return 0

  return yield* log.append(userId, numbered(all))
})

export const run = Effect.gen(function* () {
  const identity = yield* Identity
  const users = yield* identity.schedules

  return yield* Effect.forEach(users, ({ userId }) => user(userId).pipe(Effect.orDie))
}).pipe(Effect.withSpan("Import.run"))

export const Legacy = Layer.mergeAll(CatalogueLegacyRepo.layer, DashboardsLegacyRepo.layer, TrackingLegacyRepo.layer)

export const layer = Layer.effectDiscard(run).pipe(Layer.provide(Legacy))
