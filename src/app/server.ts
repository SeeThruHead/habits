import { BunCrypto, BunHttpServer, BunRuntime, BunServices } from "@effect/platform-bun"
import { Config, Effect, Layer } from "effect"
import * as Database from "../framework/Database.ts"
import * as Observability from "../framework/Observability.ts"
import { migrations } from "./migrations.ts"
import { App, version } from "./Routes.ts"

const AppConfig = Config.all({
  port: Config.Port("PORT").pipe(Config.withDefault(3000)),
  dataDir: Config.String("DATA_DIR").pipe(Config.withDefault("/data")),
  clientRoot: Config.option(Config.String("CLIENT_DIR")),
  secureCookies: Config.Boolean("SECURE_COOKIES").pipe(Config.withDefault(false)),
  otlpEndpoint: Config.option(Config.URL("OTEL_EXPORTER_OTLP_ENDPOINT"))
})

const Main = Layer.unwrap(
  Effect.gen(function* () {
    const config = yield* AppConfig

    return App({ cookie: { secure: config.secureCookies }, clientRoot: config.clientRoot }).pipe(
      Layer.provide(Database.layer({ filename: `${config.dataDir}/habits.db`, migrations })),
      Layer.provide(BunCrypto.layer),
      Layer.provide(BunHttpServer.layer({ port: config.port })),
      Layer.provide(BunServices.layer),
      Layer.provide(
        Observability.layer({ endpoint: config.otlpEndpoint, serviceName: "habits", serviceVersion: version })
      )
    )
  })
)

Layer.launch(Main).pipe(BunRuntime.runMain)
