import { generateKeyPairSync, sign } from "node:crypto"
import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer, Redacted, Schema } from "effect"
import { TestClock } from "effect/testing"
import * as client from "openid-client"
import { Crypto } from "../../test/support.ts"
import { Oidc } from "./Oidc.ts"

const config = {
  issuer: new URL("https://pocketid.test"),
  clientId: "habits",
  clientSecret: Redacted.make("client-secret"),
  redirectUri: new URL("https://habits.test/auth/oidc/callback")
}

const key = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey
const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url")
const jwt = (claims: object) => {
  const payload = `${encode({ alg: "RS256" })}.${encode(claims)}`
  return `${payload}.${sign("RSA-SHA256", Buffer.from(payload), key).toString("base64url")}`
}

const Code = Schema.fromJsonString(
  Schema.Struct({ nonce: Schema.String, challenge: Schema.String, mode: Schema.String })
)

const fetchProvider: client.CustomFetch = async (url, options) => {
  if (String(url).endsWith("/.well-known/openid-configuration"))
    return Response.json({
      issuer: config.issuer.href,
      authorization_endpoint: "https://pocketid.test/authorize",
      token_endpoint: "https://pocketid.test/token",
      jwks_uri: "https://pocketid.test/jwks",
      response_types_supported: ["code"],
      subject_types_supported: ["public"],
      id_token_signing_alg_values_supported: ["RS256"]
    })
  assert.strictEqual(String(url), "https://pocketid.test/token")
  const form = new URLSearchParams(String(options?.body))
  assert.strictEqual(form.get("client_id"), "habits")
  assert.strictEqual(form.get("client_secret"), "client-secret")
  assert.strictEqual(form.get("redirect_uri"), config.redirectUri.href)
  const code = Schema.decodeSync(Code)(form.get("code") ?? "")
  const challenge = Buffer.from(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(form.get("code_verifier") ?? ""))
  ).toString("base64url")
  assert.strictEqual(challenge, code.challenge)
  if (code.mode === "token-error") return Response.json({ error: "invalid_grant" }, { status: 400 })
  return Response.json({
    access_token: "access-token",
    token_type: "Bearer",
    id_token: jwt({
      iss: config.issuer.href,
      aud: "habits",
      sub: "shane",
      name: code.mode === "invalid-profile" ? "" : "Shane",
      iat: 1,
      exp: 4102444800,
      nonce: code.mode === "wrong-nonce" ? "wrong" : code.nonce
    })
  })
}

const provider = Oidc.layer(config, { [client.customFetch]: fetchProvider }).pipe(Layer.provide(Crypto))
const callback = (attempt: { readonly state: string; readonly url: string }, mode = "valid") => {
  const params = new URL(attempt.url).searchParams
  const code = JSON.stringify({ nonce: params.get("nonce"), challenge: params.get("code_challenge"), mode })
  return new URL(`${config.redirectUri}?${new URLSearchParams({ code, state: attempt.state })}`)
}

describe("Pocket ID protocol", () => {
  it.effect("uses PKCE and nonce, accepts the validated profile, and consumes state exactly once", () =>
    Effect.gen(function* () {
      const oidc = yield* Oidc
      const attempt = yield* oidc.begin
      const url = new URL(attempt.url)
      assert.strictEqual(url.searchParams.get("scope"), "openid profile")
      assert.strictEqual(url.searchParams.get("code_challenge_method"), "S256")
      assert.strictEqual(url.searchParams.get("state"), attempt.state)
      assert.deepStrictEqual(yield* oidc.complete(attempt.state, callback(attempt)), {
        subject: "https://pocketid.test/|shane",
        displayName: "Shane"
      })
      assert.strictEqual((yield* Effect.flip(oidc.complete(attempt.state, callback(attempt))))._tag, "OidcError")
    }).pipe(Effect.provide(provider))
  )

  it.effect.each(["wrong-nonce", "invalid-profile", "token-error"])(
    "rejects %s and consumes the failed attempt",
    (mode) =>
      Effect.gen(function* () {
        const oidc = yield* Oidc
        const attempt = yield* oidc.begin
        assert.strictEqual(
          (yield* Effect.flip(oidc.complete(attempt.state, callback(attempt, mode))))._tag,
          "OidcError"
        )
        assert.strictEqual((yield* Effect.flip(oidc.complete(attempt.state, callback(attempt))))._tag, "OidcError")
      }).pipe(Effect.provide(provider))
  )

  it.effect("rejects callback state that differs from the browser-bound state", () =>
    Effect.gen(function* () {
      const oidc = yield* Oidc
      const attempt = yield* oidc.begin
      const url = callback({ ...attempt, state: "attacker" })
      assert.strictEqual((yield* Effect.flip(oidc.complete(attempt.state, url)))._tag, "OidcError")
    }).pipe(Effect.provide(provider))
  )

  it.effect("expires old attempts and retains only pending unexpired logins", () =>
    Effect.gen(function* () {
      const oidc = yield* Oidc
      const expired = yield* oidc.begin
      yield* TestClock.adjust("10 minutes")
      assert.strictEqual((yield* Effect.flip(oidc.complete(expired.state, callback(expired))))._tag, "OidcError")
      const old = yield* oidc.begin
      const retained = yield* oidc.begin
      yield* TestClock.adjust("10 minutes")
      const fresh = yield* oidc.begin
      assert.strictEqual((yield* Effect.flip(oidc.complete(old.state, callback(old))))._tag, "OidcError")
      assert.strictEqual((yield* Effect.flip(oidc.complete(retained.state, callback(retained))))._tag, "OidcError")
      assert.strictEqual((yield* oidc.complete(fresh.state, callback(fresh))).displayName, "Shane")
    }).pipe(Effect.provide(provider))
  )

  it.effect("reports failed discovery as a safe login error", () =>
    Effect.gen(function* () {
      const oidc = yield* Oidc
      const error = yield* Effect.flip(oidc.begin)
      assert.strictEqual(error.message, "Pocket ID login failed. Please start again.")
    }).pipe(
      Effect.provide(
        Oidc.layer(config, { [client.customFetch]: () => Promise.resolve(Response.json({}, { status: 503 })) }).pipe(
          Layer.provide(Crypto)
        )
      )
    )
  )
})
