import { Crypto, DateTime, Effect, Result, Schema } from "effect"
import { Base64Url } from "effect/encoding"
import { InvalidPushKeys, VapidPublicKey } from "./Push.ts"
import type { PushSubscription } from "./Push.ts"

export const SigningKey = Schema.Struct({
  kty: Schema.Literal("EC"),
  crv: Schema.Literal("P-256"),
  x: Schema.String,
  y: Schema.String,
  d: Schema.String
})

export type SigningKey = typeof SigningKey.Type

export type VapidKeys = { readonly publicKey: VapidPublicKey; readonly signingKey: SigningKey }

export type PushRequest = {
  readonly url: string
  readonly headers: Readonly<Record<string, string>>
  readonly body: Uint8Array<ArrayBuffer>
}

const subtle = globalThis.crypto.subtle

const ecdsa = { name: "ECDSA", namedCurve: "P-256" } as const

const ecdh = { name: "ECDH", namedCurve: "P-256" } as const

const recordSize = 4096

const lifetime = 12 * 60 * 60

const text = new TextEncoder()

const owned = (bytes: Uint8Array): Uint8Array<ArrayBuffer> => new Uint8Array(bytes)

const concat = (...parts: ReadonlyArray<Uint8Array>): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(parts.flatMap((part) => Array.from(part)))

const utf8 = (value: string): Uint8Array<ArrayBuffer> => owned(text.encode(value))

const decoded = (value: string): Effect.Effect<Uint8Array<ArrayBuffer>, InvalidPushKeys> =>
  Result.match(Base64Url.decode(value), {
    onFailure: () => Effect.fail(new InvalidPushKeys({})),
    onSuccess: (bytes) => Effect.succeed(owned(bytes))
  })

const attempt = <A>(run: () => Promise<A>): Effect.Effect<A, InvalidPushKeys> =>
  Effect.tryPromise({ try: run, catch: () => new InvalidPushKeys({}) })

const hkdf = Effect.fnUntraced(function* (
  salt: Uint8Array<ArrayBuffer>,
  material: Uint8Array<ArrayBuffer>,
  info: Uint8Array<ArrayBuffer>,
  length: number
) {
  const key = yield* Effect.promise(() => subtle.importKey("raw", material, "HKDF", false, ["deriveBits"]))
  const bits = yield* Effect.promise(() =>
    subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, length * 8)
  )

  return new Uint8Array(bits)
})

const uint32 = (value: number): Uint8Array<ArrayBuffer> =>
  Uint8Array.from([value >>> 24, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff])

export const generateKeys: Effect.Effect<VapidKeys> = Effect.gen(function* () {
  const pair = yield* Effect.promise(() => subtle.generateKey(ecdsa, true, ["sign", "verify"]))
  const raw = yield* Effect.promise(() => subtle.exportKey("raw", pair.publicKey))
  const jwk = yield* Effect.promise(() => subtle.exportKey("jwk", pair.privateKey))
  const signingKey = yield* Schema.decodeUnknownEffect(SigningKey)(jwk).pipe(Effect.orDie)

  return { publicKey: VapidPublicKey.make(Base64Url.encode(new Uint8Array(raw))), signingKey }
})

const browserKeys = Effect.fnUntraced(function* (subscription: PushSubscription) {
  const publicBytes = yield* decoded(subscription.keys.p256dh)
  const secret = yield* decoded(subscription.keys.auth)
  const publicKey = yield* attempt(() => subtle.importKey("raw", publicBytes, ecdh, false, []))
  if (secret.length !== 16) return yield* new InvalidPushKeys({})

  return { publicBytes, publicKey, secret }
})

export const checkKeys = (subscription: PushSubscription): Effect.Effect<void, InvalidPushKeys> =>
  Effect.asVoid(browserKeys(subscription))

export const encrypt = Effect.fnUntraced(function* (subscription: PushSubscription, plaintext: Uint8Array) {
  const crypto = yield* Crypto.Crypto
  const browser = yield* browserKeys(subscription)
  const local = yield* Effect.promise(() => subtle.generateKey(ecdh, true, ["deriveBits"]))
  const localPublic = new Uint8Array(yield* Effect.promise(() => subtle.exportKey("raw", local.publicKey)))
  const shared = new Uint8Array(
    yield* Effect.promise(() => subtle.deriveBits({ name: "ECDH", public: browser.publicKey }, local.privateKey, 256))
  )
  const salt = owned(yield* crypto.randomBytes(16).pipe(Effect.orDie))
  const keyInfo = concat(utf8("WebPush: info\0"), browser.publicBytes, localPublic)
  const material = yield* hkdf(browser.secret, shared, keyInfo, 32)
  const contentKey = yield* hkdf(salt, material, utf8("Content-Encoding: aes128gcm\0"), 16)
  const nonce = yield* hkdf(salt, material, utf8("Content-Encoding: nonce\0"), 12)
  const aes = yield* Effect.promise(() => subtle.importKey("raw", contentKey, "AES-GCM", false, ["encrypt"]))
  const sealed = yield* Effect.promise(() =>
    subtle.encrypt({ name: "AES-GCM", iv: nonce }, aes, concat(plaintext, Uint8Array.of(2)))
  )

  return concat(salt, uint32(recordSize), Uint8Array.of(localPublic.length), localPublic, new Uint8Array(sealed))
})

export const authorization = Effect.fnUntraced(function* (keys: VapidKeys, subject: string, endpoint: string) {
  const now = yield* DateTime.now
  const claims = {
    aud: new URL(endpoint).origin,
    exp: Math.floor(DateTime.toEpochMillis(now) / 1000) + lifetime,
    sub: subject
  }
  const unsigned = `${Base64Url.encode(JSON.stringify({ typ: "JWT", alg: "ES256" }))}.${Base64Url.encode(JSON.stringify(claims))}`
  const key = yield* Effect.promise(() => subtle.importKey("jwk", keys.signingKey, ecdsa, false, ["sign"]))
  const signature = yield* Effect.promise(() => subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, utf8(unsigned)))

  return `vapid t=${unsigned}.${Base64Url.encode(new Uint8Array(signature))}, k=${keys.publicKey}`
})

export const request = Effect.fnUntraced(function* (
  keys: VapidKeys,
  subject: string,
  subscription: PushSubscription,
  payload: string
) {
  const body = yield* encrypt(subscription, utf8(payload))
  const auth = yield* authorization(keys, subject, subscription.endpoint)
  const push: PushRequest = {
    url: subscription.endpoint,
    headers: {
      authorization: auth,
      "content-encoding": "aes128gcm",
      "content-type": "application/octet-stream",
      ttl: "86400",
      urgency: "high"
    },
    body
  }

  return push
})
