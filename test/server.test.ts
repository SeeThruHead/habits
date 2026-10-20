import { BunCrypto, BunHttpServer, BunServices } from "@effect/platform-bun"
import { assert, describe, it } from "@effect/vitest"
import { Deferred, Duration, Effect, Layer, Option, Schedule } from "effect"
import { FetchHttpClient, HttpServer } from "effect/http"
import { RpcClient, RpcSerialization } from "effect/rpc"
import { SqlClient } from "effect/sql"
import { Api } from "../src/app/Api.ts"
import { migrations } from "../src/app/migrations.ts"
import { App, version } from "../src/app/Routes.ts"
import * as Database from "../src/framework/Database.ts"
import * as Observability from "../src/framework/Observability.ts"
import { browserAt } from "./support.ts"

const collector = Effect.acquireRelease(
  Effect.gen(function* () {
    const received = yield* Deferred.make<string>()
    const server = Bun.serve({
      port: 0,
      fetch: async (request) => {
        const path = new URL(request.url).pathname
        await request.text()
        if (path === "/v1/traces") Deferred.doneUnsafe(received, Effect.succeed(path))

        return new Response("{}", { headers: { "content-type": "application/json" } })
      }
    })

    return { url: new URL(`http://127.0.0.1:${server.port}`), received, server }
  }),
  ({ server }) => Effect.promise(() => server.stop(true))
)

const boot = (endpoint: Option.Option<URL>) =>
  App({ cookie: { secure: false }, clientRoot: Option.none() }).pipe(
    Layer.provideMerge(BunHttpServer.layer({ port: 0 })),
    Layer.provideMerge(Database.layer({ filename: ":memory:", migrations })),
    Layer.provide([BunCrypto.layer, BunServices.layer]),
    Layer.provide(Observability.layer({ endpoint, serviceName: "habits-test", serviceVersion: version }))
  )

const baseUrl = Effect.map(HttpServer.HttpServer, (server) => HttpServer.formatAddress(server.address))

describe("server", () => {
  it.live("boots on a real port, migrates, signs a user up and flushes traces to the collector on shutdown", () =>
    Effect.gen(function* () {
      const otlp = yield* collector

      const results = yield* Effect.scoped(
        Effect.gen(function* () {
          const context = yield* Layer.build(boot(Option.some(otlp.url)))
          const url = yield* baseUrl.pipe(Effect.provideContext(context))
          const health = yield* Effect.promise(() => fetch(`${url}/healthz`).then((response) => response.text()))
          const signUp = yield* Effect.promise(() =>
            fetch(`${url}/auth/signup`, {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ username: "shane", password: "correct horse battery", displayName: "Shane" })
            })
          )

          return { health, status: signUp.status }
        })
      )

      assert.deepStrictEqual(results, { health: "ok", status: 200 })
      assert.strictEqual(yield* Deferred.await(otlp.received).pipe(Effect.timeout("5 seconds")), "/v1/traces")
    }).pipe(Effect.scoped)
  )

  it.live("runs without a telemetry collector", () =>
    Effect.gen(function* () {
      const context = yield* Layer.build(boot(Option.none()))
      const url = yield* baseUrl.pipe(Effect.provideContext(context))

      assert.strictEqual(yield* Effect.promise(() => fetch(`${url}/healthz`).then((r) => r.text())), "ok")
    }).pipe(Effect.scoped)
  )

  it.live("delivers a command's notification right after it commits, not on the next sweep", () =>
    Effect.gen(function* () {
      const context = yield* Layer.build(boot(Option.none()))
      const url = yield* baseUrl.pipe(Effect.provideContext(context))
      const signUp = yield* Effect.promise(() =>
        fetch(`${url}/auth/signup`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ username: "shane", password: "correct horse battery", displayName: "Shane" })
        })
      )
      const cookie = (signUp.headers.get("set-cookie") ?? "").split(";")[0] ?? ""
      const client = yield* RpcClient.make(Api).pipe(
        Effect.provide(
          RpcClient.layerProtocolHttp({ url: `${url}/rpc` }).pipe(
            Layer.provide([FetchHttpClient.layer, RpcSerialization.layerNdjson]),
            Layer.provide(Layer.succeed(FetchHttpClient.RequestInit, { headers: { cookie } }))
          )
        )
      )

      yield* client.EnablePush(yield* browserAt("https://127.0.0.1:9/push"))
      yield* client.SendTestNotification({})
      const attempted = yield* Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient
        const rows = yield* sql<{ readonly attempts: number }>`SELECT attempts FROM framework_outbox`

        return rows.every((row) => row.attempts > 0)
      }).pipe(
        Effect.provideContext(context),
        Effect.repeat({ until: (done) => done, schedule: Schedule.spaced(Duration.millis(50)), times: 40 })
      )

      assert.isTrue(attempted)
    }).pipe(Effect.scoped)
  )
})
