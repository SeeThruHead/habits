import { Context, Effect, Layer, Schema } from "effect"
import { FetchHttpClient, HttpClient, HttpClientRequest } from "effect/http"
import { RpcClient, RpcSerialization } from "effect/rpc"
import type { RpcClientError } from "effect/rpc"
import { Api } from "../../app/Api.ts"

export type Rpcs = RpcClient.FromGroup<typeof Api, RpcClientError.RpcClientError>

export class ApiClient extends Context.Service<ApiClient, Rpcs>()("habits/client/ApiClient") {
  static readonly layer = (origin: string): Layer.Layer<ApiClient> =>
    Layer.effect(ApiClient, RpcClient.make(Api)).pipe(
      Layer.provide(RpcClient.layerProtocolHttp({ url: `${origin}/rpc` })),
      Layer.provide([FetchHttpClient.layer, RpcSerialization.layerNdjson])
    )
}

const Failure = Schema.Struct({ error: Schema.String })

export type Credentials = {
  readonly username: string
  readonly password: string
  readonly displayName?: string
}

export class AuthClient extends Context.Service<
  AuthClient,
  {
    signUp(credentials: Credentials): Effect.Effect<void, string>
    logIn(credentials: Credentials): Effect.Effect<void, string>
    logOut: Effect.Effect<void>
  }
>()("habits/client/AuthClient") {
  static readonly layer = (origin: string): Layer.Layer<AuthClient> =>
    Layer.effect(
      AuthClient,
      Effect.gen(function* () {
        const client = yield* HttpClient.HttpClient

        const post = Effect.fnUntraced(function* (path: string, body: object) {
          const response = yield* HttpClientRequest.post(`${origin}${path}`).pipe(
            HttpClientRequest.bodyJsonUnsafe(body),
            client.execute,
            Effect.mapError(() => "The server can't be reached. Check your connection and try again.")
          )
          if (response.status < 400) return

          const failure = yield* response.json.pipe(
            Effect.flatMap(Schema.decodeUnknownEffect(Failure)),
            Effect.mapError(() => `The server answered ${response.status}`)
          )

          return yield* Effect.fail(failure.error)
        })

        return AuthClient.of({
          signUp: (credentials) => post("/auth/signup", credentials),
          logIn: (credentials) => post("/auth/login", credentials),
          logOut: post("/auth/logout", {}).pipe(Effect.ignore)
        })
      })
    ).pipe(Layer.provide(FetchHttpClient.layer))
}
