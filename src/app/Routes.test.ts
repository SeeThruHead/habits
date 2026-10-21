import { BunHttpPlatform, BunServices } from "@effect/platform-bun"
import { assert, describe, it } from "@effect/vitest"
import { Context, Effect, Layer, Option, Redacted, Ref, Schema, Stream } from "effect"
import type { Crypto } from "effect"
import { FetchHttpClient, HttpClient, HttpClientResponse, HttpRouter } from "effect/http"
import type { HttpClientRequest } from "effect/http"
import { RpcClient, RpcSerialization } from "effect/rpc"
import type { Rpc, RpcGroup } from "effect/rpc"
import { EventSequenceNumber } from "@livestore/common/schema"
import { Sync } from "../framework/SyncProtocol.ts"
import type { SqlClient } from "effect/sql"
import { atNow, credentials, signedIn, TestServices } from "../../test/support.ts"
import { CategoryName } from "../domains/catalogue/Category.ts"
import { HabitName } from "../domains/catalogue/Habit.ts"
import { Identity } from "../domains/identity/Identity.ts"
import { ApiTokenName } from "../domains/identity/ApiToken.ts"
import { sessionCookie } from "../framework/Authentication.ts"
import { Api } from "./Api.ts"
import { RoutesWith } from "./Routes.ts"

type Fetch = (input: string, init?: RequestInit) => Promise<Response>

const pocketId = {
  issuer: new URL("https://pocketid.test"),
  clientId: "habits",
  clientSecret: Redacted.make("client-secret"),
  redirectUri: new URL("https://habits.test/auth/oidc/callback")
}

type Forwarded = { readonly url: string; readonly contentType: string; readonly body: string }

class Collector extends Context.Service<Collector, Ref.Ref<ReadonlyArray<Forwarded>>>()("test/Collector") {}

const forwardedOf = (request: HttpClientRequest.HttpClientRequest, url: URL): Forwarded =>
  request.body._tag === "Uint8Array"
    ? { url: url.href, contentType: request.body.contentType, body: new TextDecoder().decode(request.body.body) }
    : { url: url.href, contentType: "", body: "" }

const collectorClient = Layer.effect(
  HttpClient.HttpClient,
  Effect.gen(function* () {
    const received = yield* Collector

    return HttpClient.make(
      Effect.fnUntraced(function* (request, url) {
        const forwarded = forwardedOf(request, url)
        yield* Ref.update(received, (all) => [...all, forwarded])
        const status = forwarded.body.includes("collector down") ? 503 : 200

        return HttpClientResponse.fromWeb(request, new Response(null, { status }))
      })
    )
  })
)

const serverWith = (options: { readonly oidc?: typeof pocketId; readonly collector?: URL } = {}) =>
  Effect.acquireRelease(
    Effect.gen(function* () {
      const context = yield* Effect.context<SqlClient.SqlClient | Crypto.Crypto | Collector>()

      return HttpRouter.toWebHandler(
        RoutesWith({
          cookie: { secure: true },
          clientRoot: Option.some("test/fixtures/client"),
          ...options
        }).pipe(
          Layer.provide([BunServices.layer, BunHttpPlatform.layer, collectorClient]),
          Layer.provide(Layer.succeedContext(context))
        ),
        {
          disableLogger: true
        }
      )
    }),
    ({ dispose }) => Effect.promise(dispose)
  ).pipe(
    Effect.map(
      ({ handler }): Fetch =>
        (input, init) =>
          handler(new Request(new URL(input, "http://habits.test"), init))
    )
  )

const TestLayer = Layer.mergeAll(TestServices, Layer.effect(Collector, Ref.make<ReadonlyArray<Forwarded>>([])))

const server = serverWith()

const withHeader =
  (fetch: Fetch, name: string, value: string): Fetch =>
  (input, init) =>
    fetch(input, {
      ...init,
      headers: { ...Object.fromEntries(new Headers(init?.headers).entries()), [name]: value }
    })

const clientFor =
  <Rpcs extends Rpc.Any>(group: RpcGroup.RpcGroup<Rpcs>, path: string) =>
  (fetch: Fetch) =>
    RpcClient.make(group).pipe(
      Effect.provide(
        RpcClient.layerProtocolHttp({ url: `http://habits.test${path}` }).pipe(
          Layer.provide([FetchHttpClient.layer, RpcSerialization.layerNdjson])
        )
      ),
      Effect.provideService(
        FetchHttpClient.Fetch,
        Object.assign(
          (input: URL | RequestInfo, init?: RequestInit) =>
            fetch(input instanceof Request ? input.url : String(input), init),
          {
            preconnect: globalThis.fetch.preconnect
          }
        )
      )
    )

const rpcClient = clientFor(Api, "/rpc")

const syncClient = clientFor(Sync, "/sync")

const ToolList = Schema.fromJsonString(
  Schema.Struct({
    result: Schema.Struct({
      tools: Schema.Array(
        Schema.Struct({
          name: Schema.String,
          annotations: Schema.optionalKey(Schema.Struct({ readOnlyHint: Schema.optionalKey(Schema.Boolean) }))
        })
      )
    })
  })
)

const ToolCall = Schema.fromJsonString(
  Schema.Struct({
    result: Schema.Struct({
      isError: Schema.optionalKey(Schema.Boolean),
      structuredContent: Schema.optionalKey(Schema.Unknown)
    })
  })
)

const initialize = {
  id: 1,
  method: "initialize",
  params: {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "test", version: "1.0.0" }
  }
}

const mcp = Effect.fnUntraced(function* (fetch: Fetch, token: string, message: object, session?: string) {
  const response = yield* Effect.promise(() =>
    fetch("/mcp", {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        "mcp-protocol-version": "2025-06-18",
        ...(session === undefined ? {} : { "mcp-session-id": session })
      },
      body: JSON.stringify({ jsonrpc: "2.0", ...message })
    })
  )
  const text = yield* Effect.promise(() => response.text())
  const json =
    text
      .split("\n")
      .find((line) => line.startsWith("data: "))
      ?.slice("data: ".length) ?? text

  return {
    status: response.status,
    session: response.headers.get("mcp-session-id") ?? session,
    body: json
  }
})

const post = (fetch: Fetch, path: string, body: unknown, cookie?: string) =>
  Effect.promise(() =>
    fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json", ...(cookie === undefined ? {} : { cookie }) },
      body: JSON.stringify(body)
    })
  )

const sessionFrom = (response: Response) => {
  const header = response.headers.get("set-cookie") ?? ""

  return { header, cookie: header.split(";")[0] ?? "" }
}

describe("Routes", () => {
  it.effect("signs up, logs out and logs back in with a strict, http-only session cookie", () =>
    Effect.gen(function* () {
      yield* atNow
      const fetch = yield* server

      const signedUp = yield* post(fetch, "/auth/signup", credentials)
      const { header, cookie } = sessionFrom(signedUp)
      assert.strictEqual(signedUp.status, 200)
      assert.match(header, /HttpOnly/i)
      assert.match(header, /SameSite=Strict/i)
      assert.match(header, /Secure/i)

      const client = yield* rpcClient(withHeader(fetch, "cookie", cookie))
      const profile = yield* client.GetProfile({})
      assert.strictEqual(profile.profile.username, "shane")
      assert.lengthOf(yield* client.ListBoards({}), 2)

      const loggedOut = yield* post(fetch, "/auth/logout", {}, cookie)
      assert.strictEqual(loggedOut.status, 200)
      assert.match(loggedOut.headers.get("set-cookie") ?? "", new RegExp(`${sessionCookie}=;`))
      const stale = yield* client.GetProfile({}).pipe(Effect.flip)
      assert.strictEqual(stale._tag, "Unauthenticated")

      const loggedIn = yield* post(fetch, "/auth/login", { username: "shane", password: "correct horse battery" })
      assert.strictEqual(loggedIn.status, 200)
      const again = yield* rpcClient(withHeader(fetch, "cookie", sessionFrom(loggedIn).cookie))
      assert.strictEqual((yield* again.GetProfile({})).profile.displayName, "Shane")
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("explains sign up and log in failures", () =>
    Effect.gen(function* () {
      yield* atNow
      const fetch = yield* server
      yield* post(fetch, "/auth/signup", credentials)

      const taken = yield* post(fetch, "/auth/signup", credentials)
      const invalid = yield* post(fetch, "/auth/signup", { ...credentials, username: "No Spaces" })
      const wrong = yield* post(fetch, "/auth/login", { username: "shane", password: "wrong password" })
      const malformed = yield* post(fetch, "/auth/login", { username: "" })
      const anonymousLogout = yield* post(fetch, "/auth/logout", {})

      assert.strictEqual(taken.status, 409)
      assert.include(yield* Effect.promise(() => taken.text()), "already taken")
      assert.strictEqual(invalid.status, 400)
      assert.strictEqual(wrong.status, 401)
      assert.strictEqual(malformed.status, 401)
      assert.strictEqual(anonymousLogout.status, 200)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("serves RPC to a signed-in session and rejects calls without one", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const identity = yield* Identity
      const session = yield* identity.issueSession(actor.userId)
      const fetch = yield* server

      const client = yield* rpcClient(withHeader(fetch, "cookie", `${sessionCookie}=${session}`))
      const category = yield* client.CreateCategory({ name: CategoryName.make("Fitness"), hue: "sage" })
      const habit = yield* client.CreateHabit({ categoryId: category.id, name: HabitName.make("Push-ups"), kind: "do" })
      yield* client.LogHabit({ habitId: habit.id })
      const catalogue = yield* client.ListHabits({})
      const counts = yield* client.GetCounts({})

      assert.deepStrictEqual(
        catalogue.habits.map((h) => h.id),
        [habit.id]
      )
      assert.lengthOf(counts.counts, 1)

      const anonymous = yield* rpcClient(fetch)
      const error = yield* anonymous.ListHabits({}).pipe(Effect.flip)
      assert.strictEqual(error._tag, "Unauthenticated")

      const bearer = yield* identity.issueApiToken(actor.userId, ApiTokenName.make("script"))
      const scripted = yield* rpcClient(withHeader(fetch, "authorization", `Bearer ${bearer.secret}`))
      assert.lengthOf((yield* scripted.ListHabits({})).habits, 1)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("syncs a signed-in phone's own store over /sync, and nobody else's", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const identity = yield* Identity
      const session = yield* identity.issueSession(actor.userId)
      const fetch = yield* server
      const phone = yield* syncClient(withHeader(fetch, "cookie", `${sessionCookie}=${session}`))
      const stranger = yield* syncClient(fetch)
      const event = {
        name: "v1.Test",
        args: {},
        seqNum: EventSequenceNumber.Global.make(1),
        parentSeqNum: EventSequenceNumber.Global.make(0),
        clientId: "phone",
        sessionId: "session"
      }

      const pushed = yield* phone.Push({ storeId: actor.userId, batch: [event] })
      const pulled = yield* Stream.runCollect(phone.Pull({ storeId: actor.userId, after: 0, live: false }))
      const live = yield* Stream.runCollect(
        phone.Pull({ storeId: actor.userId, after: 0, live: true }).pipe(Stream.take(1))
      )
      const elsewhere = yield* phone.Push({ storeId: "someone-else", batch: [event] }).pipe(Effect.flip)
      const peeking = yield* Stream.runCollect(phone.Pull({ storeId: "someone-else", after: 0, live: false })).pipe(
        Effect.flip
      )
      const anonymous = yield* stranger.Push({ storeId: actor.userId, batch: [event] }).pipe(Effect.flip)

      assert.strictEqual(pushed.head, 1)
      assert.deepStrictEqual(
        live.flatMap((page) => page.batch.map((entry) => entry.seqNum)),
        [1]
      )
      assert.deepStrictEqual(
        pulled.flatMap((page) => page.batch.map((entry) => entry.seqNum)),
        [1]
      )
      assert.strictEqual(elsewhere._tag === "SyncRejected" ? elsewhere.reason : elsewhere._tag, "WrongStore")
      assert.strictEqual(peeking._tag === "SyncRejected" ? peeking.reason : peeking._tag, "WrongStore")
      assert.strictEqual(anonymous._tag, "Unauthenticated")
    }).pipe(Effect.scoped, Effect.provide(TestLayer))
  )

  it.effect("serves MCP tools to a bearer token and returns 401 without one", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const identity = yield* Identity
      const { secret: token } = yield* identity.issueApiToken(actor.userId, ApiTokenName.make("claude-code"))
      const fetch = yield* server

      const rejected = yield* mcp(fetch, "not-a-token", initialize)
      assert.strictEqual(rejected.status, 401)
      const anonymous = yield* Effect.promise(() =>
        fetch("/mcp", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(initialize)
        })
      )
      assert.strictEqual(anonymous.status, 401)

      const opened = yield* mcp(fetch, token, initialize)
      assert.strictEqual(opened.status, 200)
      yield* mcp(fetch, token, { method: "notifications/initialized" }, opened.session ?? undefined)

      const listed = yield* Schema.decodeEffect(ToolList)(
        (yield* mcp(fetch, token, { id: 2, method: "tools/list" }, opened.session ?? undefined)).body
      )
      const names = listed.result.tools.map((tool) => tool.name)
      assert.include(names, "CreateHabit")
      assert.include(names, "LogHabit")
      assert.notInclude(names, "CreateApiToken")
      assert.isTrue(listed.result.tools.find((tool) => tool.name === "ListHabits")?.annotations?.readOnlyHint === true)

      const created = yield* Schema.decodeEffect(ToolCall)(
        (yield* mcp(
          fetch,
          token,
          {
            id: 3,
            method: "tools/call",
            params: { name: "CreateCategory", arguments: { name: "Reading", hue: "clay" } }
          },
          opened.session ?? undefined
        )).body
      )
      assert.notStrictEqual(created.result.isError, true)
      assert.include(JSON.stringify(created.result.structuredContent), '"name":"Reading"')
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("serves the client for any page and reports health", () =>
    Effect.gen(function* () {
      const fetch = yield* server

      const index = yield* Effect.promise(() => fetch("/today", { headers: { accept: "text/html" } }))
      const health = yield* Effect.promise(() => fetch("/healthz"))

      const asset = yield* Effect.promise(() => fetch("/assets/app-3f9a.js"))

      assert.strictEqual(index.status, 200)
      assert.strictEqual(index.headers.get("cache-control"), "no-cache")
      assert.strictEqual(asset.status, 200)
      assert.strictEqual(asset.headers.get("cache-control"), "public, max-age=31536000, immutable")
      assert.include(yield* Effect.promise(() => asset.text()), "built")
      assert.include(yield* Effect.promise(() => index.text()), "<title>habits</title>")
      assert.strictEqual(yield* Effect.promise(() => health.text()), "ok")
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("with Pocket ID configured, password sign up and log in are refused", () =>
    Effect.gen(function* () {
      yield* atNow
      const fetch = yield* serverWith({ oidc: pocketId })

      const signUp = yield* post(fetch, "/auth/signup", credentials)
      const logIn = yield* post(fetch, "/auth/login", { username: "shane", password: "correct horse battery" })

      assert.strictEqual(signUp.status, 403)
      assert.strictEqual(logIn.status, 403)
      assert.include(yield* Effect.promise(() => logIn.text()), "Pocket ID")
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("forwards a signed-in browser's trace upload to the collector, and refuses strangers", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const identity = yield* Identity
      const session = yield* identity.issueSession(actor.userId)
      const fetch = yield* serverWith({ collector: new URL("http://alloy:4318") })
      const upload = (body: string, headers: Record<string, string>) =>
        Effect.promise(() =>
          fetch("/otel/v1/traces", {
            method: "POST",
            headers: { "content-type": "application/json", ...headers },
            body
          })
        )

      const stranger = yield* upload('{"resourceSpans":[]}', {})
      const signedInUpload = yield* upload('{"resourceSpans":["tap"]}', { cookie: `${sessionCookie}=${session}` })
      const collectorDown = yield* upload('{"resourceSpans":["collector down"]}', {
        cookie: `${sessionCookie}=${session}`
      })

      assert.strictEqual(stranger.status, 401)
      assert.strictEqual(signedInUpload.status, 202)
      assert.strictEqual(collectorDown.status, 502)
      assert.deepStrictEqual((yield* Ref.get(yield* Collector))[0], {
        url: "http://alloy:4318/v1/traces",
        contentType: "application/json",
        body: '{"resourceSpans":["tap"]}'
      })
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("accepts and drops trace uploads when no collector is configured", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const identity = yield* Identity
      const session = yield* identity.issueSession(actor.userId)
      const fetch = yield* server

      const response = yield* Effect.promise(() =>
        fetch("/otel/v1/traces", { method: "POST", headers: { cookie: `${sessionCookie}=${session}` }, body: "{}" })
      )

      assert.strictEqual(response.status, 204)
      assert.deepStrictEqual(yield* Ref.get(yield* Collector), [])
    }).pipe(Effect.provide(TestLayer))
  )
})
