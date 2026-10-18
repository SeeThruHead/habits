import { Layer } from "effect";
import { McpProtocol, McpServer } from "effect/ai";
import { HttpRouter, HttpServerResponse } from "effect/http";
import { RpcSerialization, RpcServer } from "effect/rpc";
import { Catalogue } from "../domains/catalogue/Catalogue.ts";
import { Identity } from "../domains/identity/Identity.ts";
import { IdentityRepo } from "../domains/identity/IdentityRepo.ts";
import { Tracking } from "../domains/tracking/Tracking.ts";
import * as Authentication from "../framework/Authentication.ts";
import { Outbox } from "../framework/Outbox.ts";
import { OutboxRepo } from "../framework/OutboxRepo.ts";
import { Api } from "./Api.ts";
import { RpcHandlers, ToolHandlers } from "./Handlers.ts";
import { Tools } from "./Tools.ts";

export const version = "0.1.0";

const Rpc = RpcServer.layerHttp({ group: Api, path: "/rpc", protocol: "http" }).pipe(
  Layer.provide([RpcHandlers, Authentication.rpcLayer, RpcSerialization.layerNdjson]),
);

const Mcp = McpServer.toolkit(Tools).pipe(
  Layer.provideMerge(
    McpServer.layerHttp({
      name: "habits",
      version,
      path: "/mcp",
      protocols: [McpProtocol.v2025_11_25, McpProtocol.v2025_06_18, McpProtocol.v2025_03_26],
    }),
  ),
  Layer.provide(ToolHandlers),
  Layer.provide(Authentication.bearerMiddleware.layer),
);

const Health = HttpRouter.add("GET", "/healthz", HttpServerResponse.text("ok"));

const Domains = Layer.mergeAll(
  Catalogue.layer,
  Tracking.layer,
  Identity.layerNoDeps,
  Identity.actorResolverNoDeps,
).pipe(Layer.provide(IdentityRepo.layer));

const Framework = Outbox.layer([]).pipe(Layer.provide(OutboxRepo.layer));

export const Services = Layer.mergeAll(Domains, Framework);

export const Workers = Outbox.worker.pipe(Layer.provide(Framework));

export const Routes = Layer.mergeAll(Rpc, Mcp, Health).pipe(Layer.provide(Services));

export const App = Layer.mergeAll(HttpRouter.serve(Routes), Workers);
