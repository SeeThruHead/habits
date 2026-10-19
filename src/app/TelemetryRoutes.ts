import { Duration, Effect, Option } from "effect"
import { HttpClient, HttpClientRequest, HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http"
import { Actor } from "../kernel/Actor.ts"

export const path = "/otel/v1/traces"

const forward = Effect.fnUntraced(function* (client: HttpClient.HttpClient, collector: URL) {
  yield* Actor
  const request = yield* HttpServerRequest.HttpServerRequest
  const body = yield* request.arrayBuffer

  yield* HttpClientRequest.post(new URL("v1/traces", collector)).pipe(
    HttpClientRequest.bodyUint8Array(new Uint8Array(body), request.headers["content-type"]),
    HttpClient.filterStatusOk(client).execute,
    Effect.timeout(Duration.seconds(5)),
    Effect.withTracerEnabled(false)
  )
})

const handler = (client: HttpClient.HttpClient, collector: Option.Option<URL>) =>
  Option.match(collector, {
    onNone: () => Effect.succeed(HttpServerResponse.empty({ status: 204 })),
    onSome: (url) =>
      forward(client, url).pipe(
        Effect.as(HttpServerResponse.empty({ status: 202 })),
        Effect.catch(() => Effect.succeed(HttpServerResponse.empty({ status: 502 })))
      )
  })

export const layer = (collector: Option.Option<URL>) =>
  HttpRouter.use(
    Effect.fnUntraced(function* (router) {
      const client = yield* HttpClient.HttpClient

      yield* router.add("POST", path, handler(client, collector))
    })
  )
