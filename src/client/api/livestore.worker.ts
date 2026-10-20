import { makeWorker } from "@livestore/adapter-web/worker"
import { schema } from "../../app/LiveSchema.ts"
import { rpcSync } from "./SyncTransport.ts"

makeWorker({
  schema,
  sync: {
    backend: rpcSync(`${globalThis.location.origin}/sync`),
    initialSyncOptions: { _tag: "Blocking", timeout: 3000 }
  }
})
