import { Effect, Layer, Option } from "effect"
import { McpProtocol, McpServer } from "effect/ai"
import { FetchHttpClient, HttpRouter, HttpServerResponse, HttpStaticServer } from "effect/http"
import { RpcSerialization, RpcServer } from "effect/rpc"
import { Catalogue } from "../domains/catalogue/Catalogue.ts"
import { Dashboards } from "../domains/dashboards/Dashboards.ts"
import { Identity } from "../domains/identity/Identity.ts"
import { IdentityRepo } from "../domains/identity/IdentityRepo.ts"
import { Passwords } from "../domains/identity/Passwords.ts"
import { Notifications } from "../domains/notifications/Notifications.ts"
import { Tracking } from "../domains/tracking/Tracking.ts"
import * as Authentication from "../framework/Authentication.ts"
import { Oidc } from "../framework/Oidc.ts"
import type { OidcConfig } from "../framework/Oidc.ts"
import { deliverer, Outbox } from "../framework/Outbox.ts"
import { OutboxRepo } from "../framework/OutboxRepo.ts"
import { EventLog } from "../framework/EventLog.ts"
import { EventLogRepo } from "../framework/EventLogRepo.ts"
import * as ServerStores from "../framework/ServerStores.ts"
import { schema } from "./LiveSchema.ts"
import * as SyncRoutes from "./SyncRoutes.ts"
import * as AccountRoutes from "./AccountRoutes.ts"
import * as HttpTracing from "./HttpTracing.ts"
import * as Import from "./Import.ts"
import { Api } from "./Api.ts"
import { RpcHandlers, ToolHandlers } from "./Handlers.ts"
import * as OidcRoutes from "./OidcRoutes.ts"
import * as Reminders from "./Reminders.ts"
import { ReminderSignal } from "./Reminders.ts"
import * as TelemetryRoutes from "./TelemetryRoutes.ts"
import { Tools } from "./Tools.ts"

export const version = "0.1.0"

const Rpc = RpcServer.layerHttp({ group: Api, path: "/rpc", protocol: "http" }).pipe(
  Layer.provide([RpcHandlers, Authentication.rpcLayer, RpcSerialization.layerNdjson])
)

const Mcp = McpServer.toolkit(Tools).pipe(
  Layer.provideMerge(
    McpServer.layerHttp({
      name: "habits",
      version,
      path: "/mcp",
      protocols: [McpProtocol.v2025_11_25, McpProtocol.v2025_06_18, McpProtocol.v2025_03_26]
    })
  ),
  Layer.provide(ToolHandlers),
  Layer.provide(Authentication.bearerMiddleware.layer)
)

const Health = HttpRouter.add("GET", "/healthz", HttpServerResponse.text("ok"))

export const Live = ServerStores.layer(schema).pipe(
  Layer.provideMerge(EventLog.layer),
  Layer.provide(EventLogRepo.layer)
)

const Days = Identity.today.pipe(Layer.provideMerge(Identity.layerNoDeps))

const Domains = Layer.mergeAll(
  ReminderSignal.layer,
  Catalogue.layer,
  Tracking.layer,
  Dashboards.layer,
  Notifications.layer,
  Days,
  Identity.actorResolverNoDeps
).pipe(Layer.provide(IdentityRepo.layer), Layer.provideMerge(Live))

const Framework = Layer.unwrap(
  Effect.gen(function* () {
    const notifications = yield* Notifications
    const reminders = yield* ReminderSignal

    return Outbox.layer([
      deliverer(Notifications.push, notifications.deliver),
      deliverer(Identity.remindersChanged, () => reminders.wake)
    ])
  })
).pipe(Layer.provide(OutboxRepo.layer))

export const ServicesWith = (passwords: Layer.Layer<Passwords>) =>
  Layer.mergeAll(Framework, Import.layer).pipe(Layer.provideMerge(Domains), Layer.provide(passwords))

export const Services = ServicesWith(Passwords.bun)

export type Options = {
  readonly cookie: AccountRoutes.CookiePolicy
  readonly clientRoot: Option.Option<string>
  readonly oidc?: OidcConfig
  readonly collector?: URL
}

const hashedAssets = "public, max-age=31536000, immutable"

const Client = (root: Option.Option<string>) =>
  Option.match(root, {
    onNone: () => Layer.empty,
    onSome: (path) =>
      Layer.mergeAll(
        HttpStaticServer.layer({ root: path, spa: true, cacheControl: "no-cache" }),
        HttpStaticServer.layer({ root: `${path}/assets`, prefix: "/assets", cacheControl: hashedAssets })
      )
  })

const Login = (options: Options) =>
  options.oidc === undefined
    ? AccountRoutes.layer(options.cookie)
    : Layer.mergeAll(
        AccountRoutes.layer(options.cookie, false),
        OidcRoutes.layer(options.cookie, options.oidc.redirectUri).pipe(Layer.provide(Oidc.layer(options.oidc)))
      )

const Telemetry = (options: Options) =>
  TelemetryRoutes.layer(Option.fromNullishOr(options.collector)).pipe(
    Layer.provide(Authentication.sessionMiddleware.layer)
  )

const Endpoints = (options: Options) =>
  Layer.mergeAll(Rpc, SyncRoutes.layer, Mcp, Health, Login(options), Telemetry(options), Client(options.clientRoot))

export const RoutesWith = (options: Options) => Endpoints(options).pipe(Layer.provide(Services))

export const Routes = RoutesWith({ cookie: { secure: false }, clientRoot: Option.none() })

export const App = (options: Options) =>
  Layer.mergeAll(
    HttpRouter.serve(Layer.mergeAll(Endpoints(options), HttpTracing.untracedRequests), { disableLogger: true }),
    Outbox.worker,
    Reminders.worker
  ).pipe(Layer.provide(Services), Layer.provide([HttpTracing.layer, FetchHttpClient.layer]))
