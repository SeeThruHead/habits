import { Context, DateTime, Effect, Layer, Option, Schema } from "effect"
import { SqlClient, SqlError, SqlSchema } from "effect/sql"
import type { Day } from "../../kernel/Day.ts"
import { PushDeviceId, UserId } from "../../kernel/Ids.ts"
import { PushEndpoint, PushKey, VapidPublicKey } from "./Push.ts"
import type { PushDevice, PushSubscription } from "./Push.ts"
import { SigningKey } from "./WebPush.ts"
import type { VapidKeys } from "./WebPush.ts"

export class NotificationsRepoError extends Schema.TaggedError<
  NotificationsRepoError,
  { readonly brand: unique symbol }
>()("NotificationsRepoError", { cause: Schema.Defect() }) {}

const repoError = Effect.mapError(
  (cause: SqlError.SqlError | Schema.SchemaError) => new NotificationsRepoError({ cause })
)

const DeviceRow = Schema.Struct({ id: PushDeviceId, endpoint: PushEndpoint, p256dh: PushKey, auth: PushKey })

const toDevice = (row: typeof DeviceRow.Type): PushDevice => ({
  id: row.id,
  subscription: { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } }
})

const KeysRow = Schema.Struct({ public_key: VapidPublicKey, signing_key: Schema.fromJsonString(SigningKey) })

export class NotificationsRepo extends Context.Service<
  NotificationsRepo,
  {
    readonly findKeys: Effect.Effect<Option.Option<VapidKeys>, NotificationsRepoError>
    insertKeys(keys: VapidKeys, now: DateTime.Utc): Effect.Effect<void, NotificationsRepoError>
    upsertDevice(entry: {
      readonly id: PushDeviceId
      readonly userId: UserId
      readonly subscription: PushSubscription
      readonly now: DateTime.Utc
    }): Effect.Effect<void, NotificationsRepoError>
    devicesOf(userId: UserId): Effect.Effect<ReadonlyArray<PushDevice>, NotificationsRepoError>
    findDevice(id: PushDeviceId): Effect.Effect<Option.Option<PushDevice>, NotificationsRepoError>
    removeEndpoint(userId: UserId, endpoint: PushEndpoint): Effect.Effect<void, NotificationsRepoError>
    removeDevice(id: PushDeviceId): Effect.Effect<void, NotificationsRepoError>
    markReminderSent(entry: {
      readonly userId: UserId
      readonly slot: string
      readonly day: Day
      readonly now: DateTime.Utc
    }): Effect.Effect<boolean, NotificationsRepoError>
  }
>()("habits/domains/notifications/NotificationsRepo") {
  static readonly layer: Layer.Layer<NotificationsRepo, never, SqlClient.SqlClient> = Layer.effect(
    NotificationsRepo,
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient
      const encodeSigningKey = Schema.encodeEffect(Schema.fromJsonString(SigningKey))

      const keysRow = SqlSchema.findOneOption({
        Request: Schema.Void,
        Result: KeysRow,
        execute: () => sql`SELECT public_key, signing_key FROM notifications_vapid WHERE id = 1`
      })

      const devicesRows = SqlSchema.findAll({
        Request: UserId,
        Result: DeviceRow,
        execute: (userId) =>
          sql`SELECT id, endpoint, p256dh, auth FROM notifications_devices WHERE user_id = ${userId} ORDER BY created_at, id`
      })

      const deviceRow = SqlSchema.findOneOption({
        Request: PushDeviceId,
        Result: DeviceRow,
        execute: (id) => sql`SELECT id, endpoint, p256dh, auth FROM notifications_devices WHERE id = ${id}`
      })

      const findKeys = keysRow(undefined).pipe(
        Effect.map(Option.map((found): VapidKeys => ({ publicKey: found.public_key, signingKey: found.signing_key }))),
        repoError,
        Effect.withSpan("NotificationsRepo.findKeys")
      )

      const insertKeys = Effect.fn("NotificationsRepo.insertKeys")(function* (keys: VapidKeys, now: DateTime.Utc) {
        const signingKey = yield* encodeSigningKey(keys.signingKey)

        yield* sql`
          INSERT INTO notifications_vapid (id, public_key, signing_key, created_at)
          VALUES (1, ${keys.publicKey}, ${signingKey}, ${DateTime.formatIso(now)})
          ON CONFLICT (id) DO NOTHING
        `
      }, repoError)

      const upsertDevice = Effect.fn("NotificationsRepo.upsertDevice")(function* (entry: {
        readonly id: PushDeviceId
        readonly userId: UserId
        readonly subscription: PushSubscription
        readonly now: DateTime.Utc
      }) {
        const { endpoint, keys } = entry.subscription

        yield* sql`
          INSERT INTO notifications_devices (id, user_id, endpoint, p256dh, auth, created_at)
          VALUES (${entry.id}, ${entry.userId}, ${endpoint}, ${keys.p256dh}, ${keys.auth}, ${DateTime.formatIso(entry.now)})
          ON CONFLICT (endpoint) DO UPDATE SET user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth
        `
      }, repoError)

      const devicesOf = Effect.fn("NotificationsRepo.devicesOf")(function* (userId: UserId) {
        return (yield* devicesRows(userId)).map(toDevice)
      }, repoError)

      const findDevice = Effect.fn("NotificationsRepo.findDevice")(function* (id: PushDeviceId) {
        return Option.map(yield* deviceRow(id), toDevice)
      }, repoError)

      const removeEndpoint = Effect.fn("NotificationsRepo.removeEndpoint")(function* (
        userId: UserId,
        endpoint: PushEndpoint
      ) {
        yield* sql`DELETE FROM notifications_devices WHERE user_id = ${userId} AND endpoint = ${endpoint}`
      }, repoError)

      const removeDevice = Effect.fn("NotificationsRepo.removeDevice")(function* (id: PushDeviceId) {
        yield* sql`DELETE FROM notifications_devices WHERE id = ${id}`
      }, repoError)

      const markReminderSent = Effect.fn("NotificationsRepo.markReminderSent")(function* (entry: {
        readonly userId: UserId
        readonly slot: string
        readonly day: Day
        readonly now: DateTime.Utc
      }) {
        const rows = yield* sql<{ readonly day: string }>`
          INSERT INTO notifications_reminders_sent (user_id, slot, day, sent_at)
          VALUES (${entry.userId}, ${entry.slot}, ${entry.day}, ${DateTime.formatIso(entry.now)})
          ON CONFLICT (user_id, slot, day) DO NOTHING
          RETURNING day
        `

        return rows.length > 0
      }, repoError)

      return NotificationsRepo.of({
        findKeys,
        insertKeys,
        upsertDevice,
        devicesOf,
        findDevice,
        removeEndpoint,
        removeDevice,
        markReminderSent
      })
    })
  )
}
