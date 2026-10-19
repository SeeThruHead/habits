import { Layer } from "effect"
import { HttpMiddleware } from "effect/http"
import type { HttpServerRequest } from "effect/http"

const tracedPrefixes = ["/rpc", "/mcp", "/auth/"]

const pathOf = (url: string) => url.replace(/\?.*$/, "")

export const isTraced = (url: string): boolean => tracedPrefixes.some((prefix) => pathOf(url).startsWith(prefix))

export const spanName = (request: Pick<HttpServerRequest.HttpServerRequest, "method" | "url">): string =>
  `${request.method} ${pathOf(request.url)}`

export const layer = Layer.mergeAll(
  Layer.succeed(HttpMiddleware.TracerDisabledWhen)((request) => !isTraced(request.url)),
  Layer.succeed(HttpMiddleware.SpanNameGenerator)(spanName)
)
