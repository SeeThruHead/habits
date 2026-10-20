import { assert, describe, it } from "@effect/vitest"
import { DateTime, Effect, Result } from "effect"
import { Base64Url } from "effect/encoding"
import { Crypto, aBrowser, atNow } from "../../../test/support.ts"
import { PushKey } from "./Push.ts"
import * as WebPush from "./WebPush.ts"

const subtle = globalThis.crypto.subtle

const owned = (bytes: Uint8Array): Uint8Array<ArrayBuffer> => new Uint8Array(bytes)

const bytesOf = (text: string) => owned(Result.getOrThrow(Base64Url.decode(text)))

const hkdf = async (salt: Uint8Array<ArrayBuffer>, material: Uint8Array<ArrayBuffer>, info: string, length: number) => {
  const key = await subtle.importKey("raw", material, "HKDF", false, ["deriveBits"])
  const bits = await subtle.deriveBits(
    { name: "HKDF", hash: "SHA-256", salt, info: new TextEncoder().encode(info) },
    key,
    length * 8
  )

  return new Uint8Array(bits)
}

type Browser = Effect.Success<typeof aBrowser>

const decrypt = (browser: Browser, body: Uint8Array<ArrayBuffer>) =>
  Effect.promise(async () => {
    const salt = body.slice(0, 16)
    const size = new DataView(body.buffer).getUint32(16)
    const idLength = body[20] ?? 0
    const serverPublic = body.slice(21, 21 + idLength)
    const sealed = body.slice(21 + idLength)
    const serverKey = await subtle.importKey("raw", serverPublic, { name: "ECDH", namedCurve: "P-256" }, false, [])
    const shared = new Uint8Array(
      await subtle.deriveBits({ name: "ECDH", public: serverKey }, browser.pair.privateKey, 256)
    )
    const info = Uint8Array.from([
      ...new TextEncoder().encode("WebPush: info\0"),
      ...browser.publicBytes,
      ...serverPublic
    ])
    const key = await subtle.importKey("raw", shared, "HKDF", false, ["deriveBits"])
    const material = new Uint8Array(
      await subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: browser.secret, info }, key, 256)
    )
    const contentKey = await hkdf(salt, material, "Content-Encoding: aes128gcm\0", 16)
    const nonce = await hkdf(salt, material, "Content-Encoding: nonce\0", 12)
    const aes = await subtle.importKey("raw", contentKey, "AES-GCM", false, ["decrypt"])
    const plain = new Uint8Array(await subtle.decrypt({ name: "AES-GCM", iv: nonce }, aes, sealed))

    return { size, idLength, last: plain[plain.length - 1], text: new TextDecoder().decode(plain.slice(0, -1)) }
  })

const verify = (keys: WebPush.VapidKeys, token: string) =>
  Effect.promise(async () => {
    const [header = "", claims = "", signature = ""] = token.split(".")
    const key = await subtle.importKey("raw", bytesOf(keys.publicKey), { name: "ECDSA", namedCurve: "P-256" }, false, [
      "verify"
    ])
    const valid = await subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      key,
      bytesOf(signature),
      new TextEncoder().encode(`${header}.${claims}`)
    )

    return {
      valid,
      header: JSON.parse(new TextDecoder().decode(bytesOf(header))),
      claims: JSON.parse(new TextDecoder().decode(bytesOf(claims)))
    }
  })

describe("WebPush", () => {
  it.effect("encrypts a payload only the subscribed browser can read (RFC 8291, aes128gcm)", () =>
    Effect.gen(function* () {
      yield* atNow
      const browser = yield* aBrowser
      const keys = yield* WebPush.generateKeys

      const push = yield* WebPush.request(keys, "https://habits.example", browser.subscription, '{"title":"habits"}')
      const opened = yield* decrypt(browser, push.body)

      assert.strictEqual(push.url, browser.subscription.endpoint)
      assert.strictEqual(push.headers["content-encoding"], "aes128gcm")
      assert.strictEqual(opened.size, 4096)
      assert.strictEqual(opened.idLength, 65)
      assert.strictEqual(opened.last, 2)
      assert.strictEqual(opened.text, '{"title":"habits"}')
    }).pipe(Effect.provide(Crypto))
  )

  it.effect("signs a VAPID token for the push service's origin that expires within a day (RFC 8292)", () =>
    Effect.gen(function* () {
      yield* atNow
      const browser = yield* aBrowser
      const keys = yield* WebPush.generateKeys

      const push = yield* WebPush.request(keys, "https://habits.example", browser.subscription, "{}")
      const [, token = "", publicKey = ""] = /^vapid t=([^,]+), k=(.+)$/.exec(push.headers["authorization"] ?? "") ?? []
      const checked = yield* verify(keys, token)

      assert.strictEqual(publicKey, keys.publicKey)
      assert.strictEqual(bytesOf(keys.publicKey).length, 65)
      assert.isTrue(checked.valid)
      assert.deepStrictEqual(checked.header, { typ: "JWT", alg: "ES256" })
      assert.deepStrictEqual(checked.claims, {
        aud: "https://web.push.apple.com",
        exp: DateTime.toEpochMillis(DateTime.makeUnsafe("2026-10-19T04:00:00Z")) / 1000,
        sub: "https://habits.example"
      })
    }).pipe(Effect.provide(Crypto))
  )

  it.effect("refuses keys a browser could not have made", () =>
    Effect.gen(function* () {
      const browser = yield* aBrowser
      const shortSecret = {
        ...browser.subscription,
        keys: { ...browser.subscription.keys, auth: PushKey.make("AAAA") }
      }
      const badPoint = { ...browser.subscription, keys: { ...browser.subscription.keys, p256dh: PushKey.make("AAAA") } }

      const short = yield* WebPush.checkKeys(shortSecret).pipe(Effect.flip)
      const bad = yield* WebPush.checkKeys(badPoint).pipe(Effect.flip)
      const garbled = yield* WebPush.checkKeys({
        ...browser.subscription,
        keys: { ...browser.subscription.keys, auth: PushKey.make("A") }
      }).pipe(Effect.flip)

      assert.strictEqual(short._tag, "InvalidPushKeys")
      assert.strictEqual(bad._tag, "InvalidPushKeys")
      assert.strictEqual(garbled._tag, "InvalidPushKeys")
      yield* WebPush.checkKeys(browser.subscription)
    })
  )
})
