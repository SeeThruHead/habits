import { Context, Effect, Layer } from "effect"
import { FetchHttpClient, HttpClient } from "effect/http"

const entryOf = (html: string): string | undefined => /<script[^>]*\ssrc="([^"]+)"/.exec(html)?.[1]

const loadedEntry = (): string | undefined =>
  document.querySelector('script[type="module"][src]')?.getAttribute("src") ?? undefined

const isStale = (served: string | undefined, loaded: string | undefined): boolean => {
  if (served === undefined) return false
  if (loaded === undefined) return false

  return served !== loaded
}

export class AppVersion extends Context.Service<AppVersion, { readonly reloadIfStale: Effect.Effect<void> }>()(
  "habits/client/AppVersion"
) {
  static readonly layer = (origin: string): Layer.Layer<AppVersion> =>
    Layer.effect(
      AppVersion,
      Effect.gen(function* () {
        const client = yield* HttpClient.HttpClient

        return AppVersion.of({
          reloadIfStale: client.get(`${origin}/`, { headers: { "cache-control": "no-cache" } }).pipe(
            Effect.flatMap((response) => response.text),
            Effect.flatMap((html) =>
              isStale(entryOf(html), loadedEntry()) ? Effect.sync(() => globalThis.location.reload()) : Effect.void
            ),
            Effect.ignore
          )
        })
      })
    ).pipe(Layer.provide(FetchHttpClient.layer))
}
