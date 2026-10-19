import { Duration, Layer } from "effect"
import { FetchHttpClient } from "effect/http"
import { OtlpSerialization, OtlpTracer } from "effect/observability"

export const layer = (origin: string) =>
  OtlpTracer.layer({
    url: `${origin}/otel/v1/traces`,
    resource: { serviceName: "habits-web" },
    exportInterval: Duration.seconds(2)
  }).pipe(
    Layer.provide([FetchHttpClient.layer, OtlpSerialization.layerJson]),
    Layer.provide(Layer.succeed(FetchHttpClient.RequestInit, { keepalive: true }))
  )
