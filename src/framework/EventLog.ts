import { Context, DateTime, Effect, Layer, Option, PubSub, Ref, Semaphore, Stream } from "effect"
import { EventLogRepo } from "./EventLogRepo.ts"
import type { Event } from "./EventLogRepo.ts"
import { SyncRejected } from "./SyncProtocol.ts"

export type Page = { readonly batch: ReadonlyArray<Event>; readonly remaining: number; readonly backendId: string }

type Appended = { readonly storeId: string; readonly batch: ReadonlyArray<Event> }

const pageSize = 200

const isChain = (batch: ReadonlyArray<Event>, head: number): boolean =>
  batch.every((event, index) => event.seqNum === head + index + 1 && event.parentSeqNum === head + index)

const rejection = (batch: ReadonlyArray<Event>, head: number): Option.Option<SyncRejected> => {
  const first = batch[0]
  if (first === undefined) return Option.some(new SyncRejected({ reason: "BadBatch", head }))
  if (first.seqNum <= head) return Option.some(new SyncRejected({ reason: "ServerAhead", head }))
  if (first.parentSeqNum > head) return Option.some(new SyncRejected({ reason: "Behind", head }))
  if (!isChain(batch, head)) return Option.some(new SyncRejected({ reason: "BadBatch", head }))

  return Option.none()
}

const lastOf = (batch: ReadonlyArray<Event>, seen: number): number => Math.max(seen, batch.at(-1)?.seqNum ?? seen)

export class EventLog extends Context.Service<
  EventLog,
  {
    readonly backendId: string
    head(storeId: string): Effect.Effect<number>
    append(storeId: string, batch: ReadonlyArray<Event>): Effect.Effect<number, SyncRejected>
    pull(storeId: string, after: number, live: boolean): Stream.Stream<Page, SyncRejected>
  }
>()("habits/framework/EventLog") {
  static readonly layer: Layer.Layer<EventLog, never, EventLogRepo> = Layer.effect(
    EventLog,
    Effect.gen(function* () {
      const repo = yield* EventLogRepo
      const backendId = yield* repo.backendId.pipe(Effect.orDie)
      const writer = yield* Semaphore.make(1)
      const appended = yield* PubSub.unbounded<Appended>()

      const head = (storeId: string) => repo.head(storeId).pipe(Effect.orDie)

      const append = Effect.fn("EventLog.append")(function* (storeId: string, batch: ReadonlyArray<Event>) {
        const current = yield* head(storeId)
        const refused = rejection(batch, current)
        if (Option.isSome(refused)) return yield* refused.value

        yield* repo.append(storeId, batch, yield* DateTime.now).pipe(Effect.orDie)
        yield* PubSub.publish(appended, { storeId, batch })

        return current + batch.length
      }, writer.withPermits(1))

      const history = (storeId: string, after: number): Stream.Stream<Page> =>
        Stream.paginate(
          after,
          Effect.fnUntraced(function* (cursor: number) {
            const batch = yield* repo.after(storeId, cursor, pageSize).pipe(Effect.orDie)
            const last = lastOf(batch, cursor)
            const remaining = yield* repo.count(storeId, last).pipe(Effect.orDie)

            return [[{ batch, remaining, backendId }], remaining > 0 ? Option.some(last) : Option.none()] as const
          })
        )

      const live = (storeId: string, after: number): Stream.Stream<Page> =>
        Stream.unwrap(
          Effect.gen(function* () {
            const subscription = yield* PubSub.subscribe(appended)
            const seen = yield* Ref.make(after)
            const sent = (page: Page) => Ref.update(seen, (last) => lastOf(page.batch, last))
            const unseen = (batch: ReadonlyArray<Event>) =>
              Effect.map(Ref.get(seen), (last): Page => ({
                batch: batch.filter((event) => event.seqNum > last),
                remaining: 0,
                backendId
              }))

            const since = Stream.fromSubscription(subscription).pipe(
              Stream.filter((item) => item.storeId === storeId),
              Stream.mapEffect((item) => unseen(item.batch)),
              Stream.filter((page) => page.batch.length > 0)
            )
            const heartbeat = Stream.tick("5 seconds").pipe(
              Stream.map((): Page => ({ batch: [], remaining: 0, backendId }))
            )

            return Stream.concat(history(storeId, after), Stream.merge(since, heartbeat)).pipe(Stream.tap(sent))
          })
        )

      const reachable = (storeId: string, after: number) =>
        Effect.flatMap(head(storeId), (known) =>
          after > known ? Effect.fail(new SyncRejected({ reason: "Behind", head: known })) : Effect.void
        )

      const pull = (storeId: string, after: number, isLive: boolean): Stream.Stream<Page, SyncRejected> =>
        Stream.unwrap(Effect.as(reachable(storeId, after), isLive ? live(storeId, after) : history(storeId, after)))

      return EventLog.of({ backendId, head, append, pull })
    })
  )
}
