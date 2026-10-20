import type { IsOfflineError } from "@livestore/common"
import { Effect, Layer, Stream, Tracer } from "effect"
import { RpcClient, RpcSerialization } from "effect/rpc"
import type { RpcClientError } from "effect/rpc"
import type { Unauthenticated } from "../../framework/Auth.ts"
import { backend, offline } from "../../framework/SyncBackend.ts"
import { Sync } from "../../framework/SyncProtocol.ts"
import type { SyncRejected } from "../../framework/SyncProtocol.ts"

type Failure = RpcClientError.RpcClientError | Unauthenticated | SyncRejected

const unreachable = (error: Failure): IsOfflineError | SyncRejected =>
  error._tag === "SyncRejected" ? error : offline(error)

export const rpcSync = (url: string) =>
  backend(
    Effect.gen(function* () {
      const client = yield* RpcClient.make(Sync).pipe(
        Effect.provide(RpcClient.layerProtocolHttp({ url }).pipe(Layer.provide(RpcSerialization.layerNdjson)))
      )

      return {
        pull: (storeId: string, after: number, live: boolean) =>
          client
            .Pull({ storeId, after, live })
            .pipe(Stream.mapError(unreachable), Stream.provideService(Tracer.DisablePropagation, true)),
        send: (storeId: string, batch: Parameters<typeof client.Push>[0]["batch"]) =>
          client
            .Push({ storeId, batch })
            .pipe(Effect.mapError(unreachable), Effect.provideService(Tracer.DisablePropagation, true))
      }
    })
  )
