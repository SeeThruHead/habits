import { Context, Effect, Layer, Option, Result, Schema } from "effect"
import { Base64Url } from "effect/encoding"
import { PushSubscription } from "../../domains/notifications/Push.ts"
import type { PushEndpoint } from "../../domains/notifications/Push.ts"

export const PushState = Schema.Literals(["checking", "unsupported", "off", "blocked", "on"])

export type PushState = typeof PushState.Type

export type Current = { readonly state: PushState; readonly subscription: Option.Option<PushSubscription> }

export type Enabled =
  | { readonly _tag: "Subscribed"; readonly subscription: PushSubscription }
  | { readonly _tag: "Refused"; readonly state: PushState }

const decodeSubscription = Schema.decodeUnknownOption(PushSubscription)

const isSupported = (): boolean => {
  if (!("serviceWorker" in navigator)) return false
  if (!("PushManager" in globalThis)) return false

  return "Notification" in globalThis
}

const registration = Effect.tryPromise(async () => {
  await navigator.serviceWorker.register("/sw.js")

  return navigator.serviceWorker.ready
})

const current = Effect.flatMap(registration, (worker) => Effect.tryPromise(() => worker.pushManager.getSubscription()))

const keyBytes = (key: string): Uint8Array<ArrayBuffer> =>
  new Uint8Array(Result.getOrElse(Base64Url.decode(key), () => new Uint8Array()))

const refused = (): Enabled => ({
  _tag: "Refused",
  state: Notification.permission === "denied" ? "blocked" : "off"
})

const subscribed = (subscription: globalThis.PushSubscription): Enabled =>
  Option.match(decodeSubscription(subscription.toJSON()), {
    onNone: refused,
    onSome: (decoded) => ({ _tag: "Subscribed", subscription: decoded })
  })

export class BrowserPush extends Context.Service<
  BrowserPush,
  {
    readonly current: Effect.Effect<Current>
    enable(key: string): Effect.Effect<Enabled>
    readonly disable: Effect.Effect<Option.Option<PushEndpoint>>
  }
>()("habits/client/BrowserPush") {
  static readonly layer: Layer.Layer<BrowserPush> = Layer.succeed(
    BrowserPush,
    BrowserPush.of({
      current: Effect.gen(function* () {
        if (!("serviceWorker" in navigator))
          return { state: "unsupported", subscription: Option.none() } satisfies Current
        const worker = yield* registration
        if (!isSupported()) return { state: "unsupported", subscription: Option.none() } satisfies Current
        if (Notification.permission === "denied")
          return { state: "blocked", subscription: Option.none() } satisfies Current
        const existing = yield* Effect.tryPromise(() => worker.pushManager.getSubscription())
        const subscription = existing === null ? Option.none() : decodeSubscription(existing.toJSON())

        return { state: Option.isSome(subscription) ? "on" : "off", subscription } satisfies Current
      }).pipe(Effect.orElseSucceed((): Current => ({ state: "unsupported", subscription: Option.none() }))),
      enable: (key) =>
        Effect.gen(function* () {
          if (!isSupported()) return { _tag: "Refused", state: "unsupported" } satisfies Enabled
          const worker = yield* registration
          const existing = yield* Effect.tryPromise(() => worker.pushManager.getSubscription())
          if (existing !== null) return subscribed(existing)
          const created = yield* Effect.tryPromise(() =>
            worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) })
          ).pipe(Effect.option)

          return Option.match(created, { onNone: refused, onSome: subscribed })
        }).pipe(Effect.orElseSucceed((): Enabled => ({ _tag: "Refused", state: "unsupported" }))),
      disable: Effect.gen(function* () {
        if (!isSupported()) return Option.none()
        const existing = yield* current
        if (existing === null) return Option.none()
        const endpoint = Option.map(decodeSubscription(existing.toJSON()), (decoded) => decoded.endpoint)

        yield* Effect.tryPromise(() => existing.unsubscribe())

        return endpoint
      }).pipe(Effect.orElseSucceed(() => Option.none<PushEndpoint>()))
    })
  )
}
