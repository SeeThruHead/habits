import { makeAdapter } from "@livestore/adapter-node"
import { createStore, provideOtel } from "@livestore/livestore"
import type { LiveStoreSchema } from "@livestore/livestore"
import { Effect, Schema } from "effect"
import { schema as liveSchema } from "../src/app/LiveSchema.ts"

const schema: LiveStoreSchema = liveSchema

export const freshStore = createStore({
  schema,
  storeId: "test",
  disableDevtools: true,
  adapter: makeAdapter({ storage: { type: "in-memory" }, clientId: "test" })
}).pipe(provideOtel({}), Effect.orDie)

export const rows = (store: Effect.Success<typeof freshStore>, query: string) =>
  Schema.decodeUnknownSync(Schema.Array(Schema.Record(Schema.String, Schema.Unknown)))(
    store.query({ query, bindValues: {} })
  )
