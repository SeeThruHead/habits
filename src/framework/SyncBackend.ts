import { BackendIdMismatchError, IsOfflineError, ServerAheadError, SyncBackend } from "@livestore/common"
import { EventSequenceNumber } from "@livestore/common/schema"
import type { LiveStoreEvent } from "@livestore/common/schema"
import { Effect, Option, Ref, Schedule, Stream, SubscriptionRef } from "effect"
import type { Scope } from "effect"
import type { HttpClient } from "effect/http"
import { KeyValueStore } from "effect/persistence"
import type { SyncRejected } from "./SyncProtocol.ts"

type Event = LiveStoreEvent.Global.Encoded

type Page = { readonly batch: ReadonlyArray<Event>; readonly remaining: number; readonly backendId: string }

export type Transport = {
  pull(storeId: string, after: number, live: boolean): Stream.Stream<Page, IsOfflineError | SyncRejected>
  send(
    storeId: string,
    batch: ReadonlyArray<Event>
  ): Effect.Effect<{ readonly backendId: string }, SyncRejected | IsOfflineError>
}

export const offline = (cause: unknown) => new IsOfflineError({ cause })

export const behind = "ahead of the server"

const backendKey = "habits.backendId"

const toItem = (page: Page) => ({
  batch: page.batch.map((eventEncoded) => ({ eventEncoded, metadata: Option.none() })),
  pageInfo: page.remaining > 0 ? SyncBackend.pageInfoMoreKnown(page.remaining) : SyncBackend.pageInfoNoMore
})

const refused =
  (batch: ReadonlyArray<Event>, known: Option.Option<string>) =>
  (rejection: SyncRejected): Effect.Effect<never, ServerAheadError | BackendIdMismatchError> => {
    if (rejection.reason === "Behind") return Effect.fail(mismatch(known, behind))
    if (rejection.reason !== "ServerAhead") return Effect.die(rejection)

    return Effect.fail(
      new ServerAheadError({
        minimumExpectedNum: EventSequenceNumber.Global.make(rejection.head + 1),
        providedNum: EventSequenceNumber.Global.make(batch[0]?.seqNum ?? 0)
      })
    )
  }

const mismatch = (known: Option.Option<string>, received: string) =>
  new BackendIdMismatchError({ expected: Option.getOrElse(known, () => ""), received })

const retryEvery = Schedule.spaced("2 seconds")

export const backend = (
  connect: Effect.Effect<Transport, never, Scope.Scope | HttpClient.HttpClient>
): SyncBackend.SyncBackendConstructor =>
  Effect.fnUntraced(function* ({ storeId }) {
    const transport = yield* connect
    const kv = yield* KeyValueStore.KeyValueStore
    const stored = yield* kv.get(backendKey).pipe(Effect.orDie)
    const known = yield* Ref.make(Option.fromNullishOr(stored))
    const connected = yield* SubscriptionRef.make(false)
    const pulling = yield* Ref.make(false)
    const sending = yield* Ref.make(true)
    const settle = Effect.flatMap(Effect.all([Ref.get(pulling), Ref.get(sending)]), ([pull, send]) =>
      SubscriptionRef.set(connected, pull && send)
    )
    const pulled = (up: boolean) => Effect.andThen(Ref.set(pulling, up), settle)
    const sent = (up: boolean) => Effect.andThen(Ref.set(sending, up), settle)

    const same = (received: string): Effect.Effect<void, BackendIdMismatchError> =>
      Effect.flatMap(Ref.get(known), (expected) => {
        if (Option.isNone(expected))
          return Effect.andThen(Ref.set(known, Option.some(received)), Effect.ignore(kv.set(backendKey, received)))
        if (expected.value === received) return Effect.void

        return Effect.fail(mismatch(expected, received))
      })

    const failedPull = (
      error: IsOfflineError | SyncRejected
    ): Stream.Stream<never, IsOfflineError | BackendIdMismatchError> => {
      if (error._tag === "IsOfflineError") return Stream.fail(error)
      if (error.reason === "Behind")
        return Stream.unwrap(Effect.map(Ref.get(known), (id) => Stream.fail(mismatch(id, behind))))

      return Stream.die(error)
    }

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
        const pages = transport.pull(storeId, after, live).pipe(
          Stream.catch(failedPull),
          Stream.tap((page) => same(page.backendId))
        )
        const endless = live ? Stream.concat(pages, Stream.fail(offline("the live pull ended"))) : pages

        return endless.pipe(
          Stream.tap(() => pulled(true)),
          Stream.tapError(() => pulled(false)),
          Stream.map(toItem)
        )
      },
      push: (batch) =>
        Effect.flatMap(Ref.get(known), (id) =>
          send(batch).pipe(
            Effect.flatMap((response) => same(response.backendId)),
            Effect.catchTag("SyncRejected", refused(batch, id))
          )
        ),
      metadata: { name: "habits", description: "Events kept in the habits SQLite file" },
      supports: { pullPageInfoKnown: true, pullLive: true }
    })
  })
