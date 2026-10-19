import { Layer, Option } from "effect"
import { FetchHttpClient } from "effect/http"
import { Otlp, OtlpSerialization } from "effect/observability"

export const layer = (options: {
  readonly endpoint: Option.Option<URL>
  readonly serviceName: string
  readonly serviceVersion: string
}): Layer.Layer<never> =>
  Option.match(options.endpoint, {
    onNone: () => Layer.empty,
    onSome: (endpoint) =>
      Otlp.layer({
        baseUrl: endpoint.href.replace(/\/$/, ""),
        resource: { serviceName: options.serviceName, serviceVersion: options.serviceVersion },
        loggerMergeWithExisting: false
      }).pipe(Layer.provide([OtlpSerialization.layerJson, FetchHttpClient.layer]))
  })
