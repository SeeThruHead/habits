import { assert, describe, it } from "@effect/vitest"
import { Effect, Exit, Ref } from "effect"
import { SqlClient } from "effect/sql"
import {
  PushService,
  TestServices,
  aBrowser,
  asActor,
  breakTable,
  atNow,
  browserAt,
  rowCount,
  signedIn
} from "../../../test/support.ts"
import { Notifications } from "../../domains/notifications/Notifications.ts"
import { NoticeBody, PushKey, testNotice } from "../../domains/notifications/Push.ts"
import { Outbox } from "../../framework/Outbox.ts"
import { PushDeviceId } from "../../kernel/Ids.ts"
import { disablePush, enablePush, getPushKey, sendTestNotification } from "./handlers.ts"

const lastErrors = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient
  const rows = yield* sql<{
    readonly last_error: string
  }>`SELECT last_error FROM framework_outbox WHERE last_error IS NOT NULL`

  return rows.map((row) => row.last_error)
})

const sentTo = Effect.gen(function* () {
  const service = yield* PushService

  return (yield* Ref.get(service.received)).map((request) => request.url)
})

describe("notifications handlers", () => {
  it.effect("a test notification goes to every device that turned notifications on, once each", () =>
    Effect.gen(function* () {
      yield* atNow
      const run = asActor(yield* signedIn)
      const outbox = yield* Outbox
      const phone = yield* browserAt("https://web.push.apple.com/phone")
      const laptop = yield* browserAt("https://fcm.googleapis.com/fcm/send/laptop")

      yield* enablePush.run(phone).pipe(run)
      yield* enablePush.run(phone).pipe(run)
      yield* enablePush.run(laptop).pipe(run)
      const sent = yield* sendTestNotification.run({ body: NoticeBody.make("Hello") }).pipe(run)
      const delivered = yield* outbox.deliverDue
      const service = yield* PushService
      const [first] = yield* Ref.get(service.received)

      assert.deepStrictEqual(sent, { devices: 2 })
      assert.strictEqual(delivered, 2)
      assert.deepStrictEqual(yield* sentTo, [phone.endpoint, laptop.endpoint])
      assert.strictEqual(first?.headers["content-encoding"], "aes128gcm")
      assert.match(first?.headers["authorization"] ?? "", /^vapid t=[\w-]+\.[\w-]+\.[\w-]+, k=[\w-]+$/)
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("browsers get the key to subscribe with, the same after a restart, and learn whether they are known", () =>
    Effect.gen(function* () {
      yield* atNow
      const run = asActor(yield* signedIn)
      const phone = yield* browserAt("https://web.push.apple.com/phone")

      const fresh = yield* getPushKey.run({ endpoint: phone.endpoint }).pipe(run)
      yield* enablePush.run(phone).pipe(run)
      const known = yield* getPushKey.run({ endpoint: phone.endpoint }).pipe(run)
      const anonymous = yield* getPushKey.run({}).pipe(run)
      const restarted = yield* Effect.provide(
        Effect.gen(function* () {
          return yield* Notifications
        }),
        Notifications.layer
      )

      assert.isFalse(fresh.known)
      assert.isTrue(known.known)
      assert.isFalse(anonymous.known)
      assert.strictEqual(fresh.key, restarted.publicKey)
      assert.strictEqual(yield* rowCount("notifications_vapid"), 1)
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("with no device turned on, or after turning the only one off, there is nobody to send to", () =>
    Effect.gen(function* () {
      yield* atNow
      const run = asActor(yield* signedIn)
      const phone = yield* browserAt("https://web.push.apple.com/phone")

      const before = yield* sendTestNotification.run({}).pipe(run, Effect.flip)
      yield* enablePush.run(phone).pipe(run)
      yield* disablePush.run({ endpoint: phone.endpoint }).pipe(run)
      const after = yield* sendTestNotification.run({}).pipe(run, Effect.flip)

      assert.strictEqual(before._tag, "NoPushDevices")
      assert.strictEqual(after._tag, "NoPushDevices")
      assert.match(after.message, /Settings/)
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("keys a browser could not have made are refused", () =>
    Effect.gen(function* () {
      yield* atNow
      const run = asActor(yield* signedIn)
      const browser = yield* aBrowser

      const refused = yield* enablePush
        .run({ ...browser.subscription, keys: { ...browser.subscription.keys, p256dh: PushKey.make("AAAA") } })
        .pipe(run, Effect.flip)

      assert.strictEqual(refused._tag, "InvalidPushKeys")
      assert.match(refused.message, /off and on again/)
      assert.strictEqual(yield* rowCount("notifications_devices"), 0)
    }).pipe(Effect.provide(TestServices))
  )

  it.effect(
    "a failing or unreachable push service is retried later with its reason kept, and a forgotten device is dropped",
    () =>
      Effect.gen(function* () {
        yield* atNow
        const run = asActor(yield* signedIn)
        const outbox = yield* Outbox
        const service = yield* PushService
        const phone = yield* browserAt("https://web.push.apple.com/phone")
        yield* enablePush.run(phone).pipe(run)
        const attemptWith = Effect.fnUntraced(function* (status: number) {
          yield* Ref.set(service.status, status)
          yield* sendTestNotification.run({}).pipe(run)
          yield* outbox.deliverDue
        })

        yield* attemptWith(400)
        yield* attemptWith(503)
        yield* attemptWith(0)
        const errors = yield* lastErrors
        yield* attemptWith(410)
        const gone = yield* sendTestNotification.run({}).pipe(run, Effect.flip)

        assert.lengthOf(errors, 3)
        assert.match(errors[0] ?? "", /answered 400 BadJwtToken/)
        assert.match(errors[1] ?? "", /answered 503/)
        assert.match(errors[2] ?? "", /unreachable/)
        assert.strictEqual(gone._tag, "NoPushDevices")
      }).pipe(Effect.provide(TestServices))
  )

  it.effect("a push for a device that was turned off before delivery is dropped", () =>
    Effect.gen(function* () {
      yield* atNow
      const notifications = yield* Notifications

      yield* notifications.deliver({
        deviceId: PushDeviceId.make("01900000-0000-7000-8000-000000000001"),
        notice: testNotice(undefined)
      })

      assert.deepStrictEqual(yield* sentTo, [])
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("a broken devices table is a defect, not a refusal", () =>
    Effect.gen(function* () {
      yield* atNow
      const run = asActor(yield* signedIn)
      yield* breakTable("notifications_devices")

      const exit = yield* sendTestNotification.run({}).pipe(run, Effect.exit)

      assert.isTrue(Exit.hasDies(exit))
    }).pipe(Effect.provide(TestServices))
  )

  it("a notice is trimmed to fit, and is never left without a title", () => {
    assert.strictEqual(Notifications.notice("  ", "x").title, "habits")
    assert.lengthOf(Notifications.notice("Still to do today", "a".repeat(300)).body, 240)
  })
})
