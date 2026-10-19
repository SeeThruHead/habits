import { BunCrypto, BunHttpServer, BunRuntime, BunServices } from "@effect/platform-bun"
import { Console, Context, Effect, FileSystem, Layer, Option, Ref } from "effect"
import { HttpRouter, HttpServer, HttpServerRequest, HttpServerResponse } from "effect/http"
import { migrations } from "../src/app/migrations.ts"
import { App, version } from "../src/app/Routes.ts"
import * as Database from "../src/framework/Database.ts"
import * as Observability from "../src/framework/Observability.ts"

const ignored = HttpServerResponse.jsonUnsafe({})

const Collector = (batches: Ref.Ref<ReadonlyArray<unknown>>) =>
  HttpRouter.serve(
    Layer.mergeAll(
      HttpRouter.add(
        "POST",
        "/v1/traces",
        Effect.gen(function* () {
          const request = yield* HttpServerRequest.HttpServerRequest
          const batch = yield* request.json

          yield* Ref.update(batches, (received) => [...received, batch])

          return ignored
        })
      ),
      HttpRouter.add("POST", "/v1/logs", Effect.succeed(ignored)),
      HttpRouter.add("POST", "/v1/metrics", Effect.succeed(ignored)),
      HttpRouter.add(
        "GET",
        "/batches",
        Effect.map(Ref.get(batches), (received) => HttpServerResponse.jsonUnsafe(received))
      )
    ),
    { disableLogger: true }
  ).pipe(Layer.provideMerge(BunHttpServer.layer({ port: 0, hostname: "127.0.0.1" })))

const addressOf = (context: Context.Context<HttpServer.HttpServer>) =>
  HttpServer.formatAddress(Context.get(context, HttpServer.HttpServer).address)

const Stack = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem
  const dataDir = yield* fs.makeTempDirectoryScoped({ prefix: "habits-e2e-" })
  const batches = yield* Ref.make<ReadonlyArray<unknown>>([])
  const collectorUrl = new URL(addressOf(yield* Layer.build(Collector(batches))))

  const app = yield* Layer.build(
    App({ cookie: { secure: false }, clientRoot: Option.some("dist/client"), collector: collectorUrl }).pipe(
      Layer.provideMerge(BunHttpServer.layer({ port: 0, hostname: "127.0.0.1" })),
      Layer.provide(Database.layer({ filename: `${dataDir}/habits.db`, migrations })),
      Layer.provide(BunCrypto.layer),
      Layer.provide(
        Observability.layer({
          endpoint: Option.some(collectorUrl),
          serviceName: "habits",
          serviceVersion: version,
          tracerExportInterval: "200 millis"
        })
      )
    )
  )

  yield* Console.log(JSON.stringify({ baseUrl: addressOf(app), collectorUrl: collectorUrl.href }))

  return yield* Effect.never
})

BunRuntime.runMain(Stack.pipe(Effect.scoped, Effect.provide(BunServices.layer)))
