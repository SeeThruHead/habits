import type { LiveStoreSchema, Store } from "@livestore/livestore"
import type { LiveStoreEvent } from "@livestore/common/schema"
import { Context, Effect, Option, Ref, Schema } from "effect"
import { Stores } from "./Stores.ts"
import type { UserId } from "../kernel/Ids.ts"

export type Bind = { readonly [key: string]: string | number | null }

export class LiveError extends Schema.TaggedError<LiveError, { readonly brand: unique symbol }>()("LiveError", {
  cause: Schema.Defect()
}) {}

export const storeOf = (userId: UserId) => Effect.flatMap(Stores, (stores) => stores.forUser(userId))

export const read = <S extends Schema.Top>(
  store: Store,
  query: string,
  bindValues: Bind,
  schema: S
): Effect.Effect<S["Type"], LiveError, S["DecodingServices"]> =>
  Effect.try({
    try: () => store.query({ query, bindValues }),
    catch: (cause) => new LiveError({ cause })
  }).pipe(
    Effect.flatMap(Schema.decodeUnknownEffect(schema)),
    Effect.mapError((cause) => (cause instanceof LiveError ? cause : new LiveError({ cause }))),
    Effect.withSpan("LiveStore.query")
  )

export type Event = LiveStoreEvent.Input.ForSchema<LiveStoreSchema.Any>

type Deferred = { readonly store: Store; readonly events: ReadonlyArray<Event> }

const Pending = Context.Reference<Option.Option<Ref.Ref<ReadonlyArray<Deferred>>>>("habits/framework/Live/Pending", {
  defaultValue: () => Option.none()
})

const commitNow = (store: Store, events: ReadonlyArray<Event>): Effect.Effect<void, LiveError> =>
  Effect.try({
    try: () => store.commit(...events),
    catch: (cause) => new LiveError({ cause })
  }).pipe(Effect.withSpan("LiveStore.commit"))

export const commit = (store: Store, ...events: ReadonlyArray<Event>): Effect.Effect<void, LiveError> =>
  Effect.flatMap(
    Pending,
    Option.match({
      onNone: () => commitNow(store, events),
      onSome: (pending) => Ref.update(pending, (all) => [...all, { store, events }])
    })
  )

export const afterSuccess = Effect.fnUntraced(function* <A, E, R>(effect: Effect.Effect<A, E, R>) {
  const pending = yield* Ref.make<ReadonlyArray<Deferred>>([])
  const result = yield* Effect.provideService(effect, Pending, Option.some(pending))
  const deferred = yield* Ref.get(pending)

  yield* Effect.forEach(deferred, (item) => commitNow(item.store, item.events), { discard: true }).pipe(Effect.orDie)

  return result
})

export type Encoded = { readonly name: string; readonly args: unknown }

export const encoded = <T, E>(
  def: { readonly name: string; readonly schema: Schema.Codec<T, E> },
  args: T
): Effect.Effect<Encoded, Schema.SchemaError> =>
  Effect.map(Schema.encodeEffect(def.schema)(args), (encodedArgs) => ({ name: def.name, args: encodedArgs }))
