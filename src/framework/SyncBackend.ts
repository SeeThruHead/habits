import { IsOfflineError, ServerAheadError, SyncBackend } from "@livestore/common"
import { EventSequenceNumber } from "@livestore/common/schema"
import type { LiveStoreEvent } from "@livestore/common/schema"
import { Effect, Option, Ref, Schedule, Stream, SubscriptionRef } from "effect"
import type { Scope } from "effect"
import type { HttpClient } from "effect/http"
import type { SyncRejected } from "./SyncProtocol.ts"

type Event = LiveStoreEvent.Global.Encoded

type Page = { readonly batch: ReadonlyArray<Event>; readonly remaining: number }

export type Transport = {
  pull(storeId: string, after: number, live: boolean): Stream.Stream<Page, IsOfflineError | SyncRejected>
  send(storeId: string, batch: ReadonlyArray<Event>): Effect.Effect<unknown, SyncRejected | IsOfflineError>
}

export const offline = (cause: unknown) => new IsOfflineError({ cause })

const toItem = (page: Page) => ({
  batch: page.batch.map((eventEncoded) => ({ eventEncoded, metadata: Option.none() })),
  pageInfo: page.remaining > 0 ? SyncBackend.pageInfoMoreKnown(page.remaining) : SyncBackend.pageInfoNoMore
})

const refused =
  (batch: ReadonlyArray<Event>) =>
  (rejection: SyncRejected | IsOfflineError): Effect.Effect<never, IsOfflineError | ServerAheadError> => {
    if (rejection._tag === "IsOfflineError") return Effect.fail(rejection)
    if (rejection.reason !== "ServerAhead") return Effect.die(rejection)

    return Effect.fail(
      new ServerAheadError({
        minimumExpectedNum: EventSequenceNumber.Global.make(rejection.head + 1),
        providedNum: EventSequenceNumber.Global.make(batch[0]?.seqNum ?? 0)
      })
    )
  }

const failedPull = (error: IsOfflineError | SyncRejected): Stream.Stream<never, IsOfflineError> =>
  error._tag === "IsOfflineError" ? Stream.fail(error) : Stream.die(error)

const retryEvery = Schedule.spaced("2 seconds")

export const backend = (
  connect: Effect.Effect<Transport, never, Scope.Scope | HttpClient.HttpClient>
): SyncBackend.SyncBackendConstructor =>
  Effect.fnUntraced(function* ({ storeId }) {
    const transport = yield* connect
    const connected = yield* SubscriptionRef.make(false)
    const pulling = yield* Ref.make(false)
    const sending = yield* Ref.make(true)
    const settle = Effect.flatMap(Effect.all([Ref.get(pulling), Ref.get(sending)]), ([pull, send]) =>
      SubscriptionRef.set(connected, pull && send)
    )
    const pulled = (up: boolean) => Effect.andThen(Ref.set(pulling, up), settle)
    const sent = (up: boolean) => Effect.andThen(Ref.set(sending, up), settle)

    const send = (batch: ReadonlyArray<Event>) =>
      transport.send(storeId, batch).pipe(
        Effect.tapError((error) => (error._tag === "IsOfflineError" ? sent(false) : Effect.void)),
        Effect.retry({ while: (error) => error._tag === "IsOfflineError", schedule: retryEvery }),
        Effect.tap(() => sent(true))
      )

    return SyncBackend.of({
      isConnected: connected,
      connect: Effect.void,
      ping: Effect.void,
      pull: (cursor, options) => {
        const live = options?.live === true
        const after = Option.match(cursor, { onNone: () => 0, onSome: (at) => at.eventSequenceNumber })
        const pages = transport.pull(storeId, after, live).pipe(Stream.catch(failedPull))
        const endless = live ? Stream.concat(pages, Stream.fail(offline("the live pull ended"))) : pages

        return endless.pipe(
          Stream.tap(() => pulled(true)),
          Stream.tapError(() => pulled(false)),
          Stream.map(toItem)
        )
      },
      push: (batch) => send(batch).pipe(Effect.asVoid, Effect.catch(refused(batch))),
      metadata: { name: "habits", description: "Events kept in the habits SQLite file" },
      supports: { pullPageInfoKnown: true, pullLive: true }
    })
  })
