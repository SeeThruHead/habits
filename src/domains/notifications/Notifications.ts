import { Config, Context, DateTime, Effect, Layer, Option, Schema } from "effect"
import type { Crypto } from "effect"
import { HttpClient, HttpClientRequest } from "effect/http"
import { DeliveryFailed, defineTopic } from "../../framework/Outbox.ts"
import { PushDeviceId } from "../../kernel/Ids.ts"
import type { Day } from "../../kernel/Day.ts"
import type { UserId } from "../../kernel/Ids.ts"
import { newId } from "../../kernel/NewId.ts"
import { NotificationsRepo } from "./NotificationsRepo.ts"
import { Notice, NoticeBody, NoticeTitle, isGone } from "./Push.ts"
import type { InvalidPushKeys, PushDevice, PushEndpoint, PushSubscription, VapidPublicKey } from "./Push.ts"
import * as WebPush from "./WebPush.ts"

export const PushPayload = Schema.Struct({ deviceId: PushDeviceId, notice: Notice })

export type PushPayload = typeof PushPayload.Type

const NoticeJson = Schema.fromJsonString(Notice)

const failed = (message: string) => new DeliveryFailed({ message })

export class Notifications extends Context.Service<
  Notifications,
  {
    readonly publicKey: VapidPublicKey
    enable(userId: UserId, subscription: PushSubscription): Effect.Effect<void, InvalidPushKeys>
    disable(userId: UserId, endpoint: PushEndpoint): Effect.Effect<void>
    devices(userId: UserId): Effect.Effect<ReadonlyArray<PushDevice>>
    deliver(payload: PushPayload): Effect.Effect<void, DeliveryFailed>
    markReminderSent(userId: UserId, slot: string, day: Day): Effect.Effect<boolean>
  }
>()("habits/domains/notifications/Notifications") {
  static readonly push = defineTopic("notifications.push", PushPayload)

  static readonly notice = (title: string, body: string): Notice => ({
    title: NoticeTitle.make(title.trim().slice(0, 80) || "habits"),
    body: NoticeBody.make(body.trim().slice(0, 240).trim()),
    path: "/"
  })

  static readonly layerNoDeps: Layer.Layer<
    Notifications,
    never,
    NotificationsRepo | Crypto.Crypto | HttpClient.HttpClient
  > = Layer.effect(
    Notifications,
    Effect.gen(function* () {
      const repo = yield* NotificationsRepo
      const client = yield* HttpClient.HttpClient
      const context = yield* Effect.context<Crypto.Crypto>()
      const subject = yield* Config.String("PUSH_SUBJECT").pipe(
        Config.withDefault("https://habits.sthloc.vip"),
        Effect.orDie
      )

      const keys = yield* Effect.gen(function* () {
        const stored = yield* repo.findKeys
        if (Option.isSome(stored)) return stored.value

        yield* repo.insertKeys(yield* WebPush.generateKeys, yield* DateTime.now)

        return yield* repo.findKeys.pipe(Effect.flatMap(Effect.fromOption))
      }).pipe(Effect.orDie)

      const enable = Effect.fn("Notifications.enable")(function* (userId: UserId, subscription: PushSubscription) {
        yield* WebPush.checkKeys(subscription)
        const id = yield* newId(PushDeviceId)
        const now = yield* DateTime.now

        yield* repo.upsertDevice({ id, userId, subscription, now }).pipe(Effect.orDie)
      }, Effect.provideContext(context))

      const disable = Effect.fn("Notifications.disable")(function* (userId: UserId, endpoint: PushEndpoint) {
        yield* repo.removeEndpoint(userId, endpoint)
      }, Effect.orDie)

      const devices = Effect.fn("Notifications.devices")(function* (userId: UserId) {
        return yield* repo.devicesOf(userId)
      }, Effect.orDie)

      const send = Effect.fn("Notifications.send")(function* (device: PushDevice, payload: PushPayload) {
        const body = yield* Schema.encodeEffect(NoticeJson)(payload.notice).pipe(Effect.orDie)
        const push = yield* WebPush.request(keys, subject, device.subscription, body).pipe(Effect.orDie)
        const response = yield* HttpClientRequest.post(push.url).pipe(
          HttpClientRequest.setHeaders(push.headers),
          HttpClientRequest.bodyUint8Array(push.body, "application/octet-stream"),
          client.execute,
          Effect.mapError((error) => failed(`push service unreachable: ${error.message}`))
        )
        if (isGone(response.status)) return yield* repo.removeDevice(device.id).pipe(Effect.orDie)
        if (response.status < 300) return
        const reason = yield* response.text.pipe(Effect.orElseSucceed(() => ""))

        return yield* failed(`push service answered ${response.status} ${reason}`.trim())
      }, Effect.provideContext(context))

      const deliver = Effect.fn("Notifications.deliver")(function* (payload: PushPayload) {
        const device = yield* repo.findDevice(payload.deviceId).pipe(Effect.orDie)
        if (Option.isNone(device)) return

        yield* send(device.value, payload)
      })

      const markReminderSent = Effect.fn("Notifications.markReminderSent")(function* (
        userId: UserId,
        slot: string,
        day: Day
      ) {
        const now = yield* DateTime.now

        return yield* repo.markReminderSent({ userId, slot, day, now })
      }, Effect.orDie)

      return Notifications.of({ publicKey: keys.publicKey, enable, disable, devices, deliver, markReminderSent })
    })
  )

  static readonly layer = this.layerNoDeps.pipe(Layer.provide(NotificationsRepo.layer))
}
