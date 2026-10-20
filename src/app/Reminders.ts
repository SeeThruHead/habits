import { Context, DateTime, Duration, Effect, Layer, Option, Queue, Ref } from "effect"
import { Identity } from "../domains/identity/Identity.ts"
import * as ReminderTimes from "../domains/identity/ReminderTimes.ts"
import type { Due } from "../domains/identity/ReminderTimes.ts"
import { sendReminder } from "../features/progress/handlers.ts"
import { Actor } from "../kernel/Actor.ts"
import type { UserId } from "../kernel/Ids.ts"

type Next = Due & { readonly userId: UserId }

const soonest = (all: ReadonlyArray<Next>): Option.Option<Next> =>
  Option.fromNullishOr(
    all.toSorted((left, right) => DateTime.toEpochMillis(left.at) - DateTime.toEpochMillis(right.at))[0]
  )

export class ReminderSignal extends Context.Service<
  ReminderSignal,
  {
    readonly wake: Effect.Effect<void>
    waitUntil(at: Option.Option<DateTime.Utc>): Effect.Effect<void>
  }
>()("habits/app/ReminderSignal") {
  static readonly layer = Layer.effect(
    ReminderSignal,
    Effect.gen(function* () {
      const signal = yield* Queue.sliding<void>(1)

      const waitUntil = Effect.fnUntraced(function* (at: Option.Option<DateTime.Utc>) {
        if (Option.isNone(at)) return yield* Queue.take(signal)
        const now = yield* DateTime.now
        const wait = Duration.max(Duration.zero, DateTime.distance(now, at.value))

        yield* Queue.take(signal).pipe(Effect.timeoutOption(wait))
      })

      return ReminderSignal.of({ wake: Queue.offer(signal, undefined).pipe(Effect.asVoid), waitUntil })
    })
  )
}

const nextAfter = Effect.fnUntraced(function* (after: DateTime.Utc) {
  const identity = yield* Identity
  const schedules = yield* identity.schedules.pipe(Effect.withTracerEnabled(false))

  return soonest(
    schedules.flatMap(({ userId, schedule }) =>
      Option.toArray(Option.map(ReminderTimes.next(schedule, after), (due) => ({ ...due, userId })))
    )
  )
})

const send = (due: Next) =>
  sendReminder.run({ slot: due.slot, forDay: due.day, onlyOnce: true }).pipe(
    Effect.provideService(Actor, Actor.of({ userId: due.userId })),
    Effect.catchCause((cause) => Effect.logError("A reminder could not be sent", cause))
  )

export const step = Effect.fnUntraced(function* (cursor: Ref.Ref<DateTime.Utc>) {
  const signal = yield* ReminderSignal
  const next = yield* nextAfter(yield* Ref.get(cursor))
  const now = yield* DateTime.now
  const due = Option.filter(next, (found) => !DateTime.isGreaterThan(found.at, now))
  if (Option.isNone(due)) return yield* signal.waitUntil(Option.map(next, (found) => found.at))

  yield* send(due.value)
  yield* Ref.set(cursor, due.value.at)
})

export const worker = Layer.effectDiscard(
  Effect.gen(function* () {
    const started = yield* DateTime.now
    const cursor = yield* Ref.make(DateTime.subtract(started, ReminderTimes.lateBy))

    yield* step(cursor).pipe(Effect.forever, Effect.forkScoped)
  })
)
