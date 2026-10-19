import { BunCrypto, BunHttpServer, BunRuntime, BunServices } from "@effect/platform-bun"
import { Config, Effect, Layer, Option } from "effect"
import * as Database from "../framework/Database.ts"
import * as Observability from "../framework/Observability.ts"
import { migrations } from "./migrations.ts"
import { App, version } from "./Routes.ts"

const OidcConfig = Config.all({
  issuer: Config.URL("OIDC_ISSUER"),
  clientId: Config.NonEmptyString("OIDC_CLIENT_ID"),
  clientSecret: Config.Redacted("OIDC_CLIENT_SECRET"),
  redirectUri: Config.URL("OIDC_REDIRECT_URI")
})

const AppConfig = Config.all({
  port: Config.Port("PORT").pipe(Config.withDefault(3000)),
  dataDir: Config.String("DATA_DIR").pipe(Config.withDefault("/data")),
  clientRoot: Config.option(Config.String("CLIENT_DIR")),
  secureCookies: Config.Boolean("SECURE_COOKIES").pipe(Config.withDefault(false)),
  oidcEnabled: Config.Boolean("OIDC_ENABLED").pipe(Config.withDefault(false)),
  otlpEndpoint: Config.option(Config.URL("OTEL_EXPORTER_OTLP_ENDPOINT")),
  serviceName: Config.NonEmptyString("OTEL_SERVICE_NAME").pipe(Config.withDefault("habits"))
})

const Main = Layer.unwrap(
  Effect.gen(function* () {
    const config = yield* AppConfig
    const oidc = yield* config.oidcEnabled ? Effect.asSome(OidcConfig) : Effect.succeedNone

    return App({
      cookie: { secure: config.secureCookies },
      clientRoot: config.clientRoot,
      ...(Option.isSome(config.otlpEndpoint) ? { collector: config.otlpEndpoint.value } : {}),
      ...(Option.isSome(oidc) ? { oidc: oidc.value } : {})
    }).pipe(
      Layer.provide(Database.layer({ filename: `${config.dataDir}/habits.db`, migrations })),
      Layer.provide(BunCrypto.layer),
      Layer.provide(BunHttpServer.layer({ port: config.port })),
      Layer.provide(BunServices.layer),
      Layer.provide(
        Observability.layer({ endpoint: config.otlpEndpoint, serviceName: config.serviceName, serviceVersion: version })
      )
    )
  })
)

Layer.launch(Main).pipe(BunRuntime.runMain)
