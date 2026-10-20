import { Schema } from "effect"
import { PushDeviceId } from "../../kernel/Ids.ts"

const Base64UrlText = Schema.String.check(Schema.isPattern(/^[A-Za-z0-9_-]+=*$/), Schema.isMaxLength(256))

export const PushEndpoint = Schema.String.check(Schema.isPattern(/^https:\/\/\S+$/), Schema.isMaxLength(2048)).pipe(
  Schema.brand("PushEndpoint")
)

export type PushEndpoint = typeof PushEndpoint.Type

export const PushKey = Base64UrlText.pipe(Schema.brand("PushKey"))

export type PushKey = typeof PushKey.Type

export const VapidPublicKey = Base64UrlText.pipe(Schema.brand("VapidPublicKey"))

export type VapidPublicKey = typeof VapidPublicKey.Type

export const PushSubscription = Schema.Struct({
  endpoint: PushEndpoint,
  keys: Schema.Struct({ p256dh: PushKey, auth: PushKey })
})

export type PushSubscription = typeof PushSubscription.Type

export const PushDevice = Schema.Struct({ id: PushDeviceId, subscription: PushSubscription })

export type PushDevice = typeof PushDevice.Type

export const NoticeTitle = Schema.String.check(Schema.isTrimmed(), Schema.isNonEmpty(), Schema.isMaxLength(80)).pipe(
  Schema.brand("NoticeTitle")
)

export type NoticeTitle = typeof NoticeTitle.Type

export const NoticeBody = Schema.String.check(Schema.isTrimmed(), Schema.isMaxLength(240)).pipe(
  Schema.brand("NoticeBody")
)

export type NoticeBody = typeof NoticeBody.Type

export const Notice = Schema.Struct({ title: NoticeTitle, body: NoticeBody, path: Schema.String })

export type Notice = typeof Notice.Type

export const testNotice = (body: NoticeBody | undefined): Notice => ({
  title: NoticeTitle.make("habits"),
  body: body ?? NoticeBody.make("Notifications are on. Reminders will show up like this."),
  path: "/"
})

export class NoPushDevices extends Schema.TaggedError<NoPushDevices, { readonly brand: unique symbol }>()(
  "NoPushDevices",
  {}
) {
  override get message() {
    return "No device has notifications turned on. Turn them on in Settings on your phone first."
  }
}

export class InvalidPushKeys extends Schema.TaggedError<InvalidPushKeys, { readonly brand: unique symbol }>()(
  "InvalidPushKeys",
  {}
) {
  override get message() {
    return "This browser sent push keys that can't be used. Turn notifications off and on again."
  }
}

export const isGone = (status: number): boolean => status === 404 || status === 410
