import { Effect, Layer } from "effect"
import { HttpMiddleware, HttpRouter, HttpServerRequest } from "effect/http"

const tracedPrefixes = ["/rpc", "/sync", "/mcp", "/auth/"]

const pathOf = (url: string) => url.replace(/\?.*$/, "")

export const isTraced = (url: string): boolean => tracedPrefixes.some((prefix) => pathOf(url).startsWith(prefix))

export const spanName = (request: Pick<HttpServerRequest.HttpServerRequest, "method" | "url">): string =>
  `${request.method} ${pathOf(request.url)}`

export const untracedRequests = HttpRouter.middleware(
  (httpEffect) =>
    Effect.flatMap(HttpServerRequest.HttpServerRequest, (request) =>
      isTraced(request.url) ? httpEffect : Effect.withTracerEnabled(httpEffect, false)
    ),
  { global: true }
)

export const layer = Layer.mergeAll(
  Layer.succeed(HttpMiddleware.TracerDisabledWhen)((request) => !isTraced(request.url)),
  Layer.succeed(HttpMiddleware.SpanNameGenerator)(spanName)
)
