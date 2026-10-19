import { assert, describe, it } from "@effect/vitest"
import { Context, Effect, Exit, Layer, Ref, Schema } from "effect"
import { SqlClient } from "effect/sql"
import { asActor, atNow, breakTable, Infrastructure, signedIn } from "../../test/support.ts"
import { Catalogue } from "../domains/catalogue/Catalogue.ts"
import { CategoryName } from "../domains/catalogue/model.ts"
import { Identity } from "../domains/identity/Identity.ts"
import { Actor } from "../kernel/Actor.ts"
import * as Action from "./Action.ts"
import * as Handler from "./Handler.ts"
import { defineTopic, deliverer, Outbox } from "./Outbox.ts"
import { OutboxRepo } from "./OutboxRepo.ts"

class ProbeFailed extends Schema.TaggedError<ProbeFailed, { readonly brand: unique symbol }>()("ProbeFailed", {}) {}

const Greeting = defineTopic("test.greeting", Schema.Struct({ to: Schema.String }))

const Probe = Action.command("Probe", {
  description: "Creates a category, queues a greeting, then fails if asked to.",
  input: { name: CategoryName, fail: Schema.Boolean },
  success: Schema.Void,
  error: ProbeFailed
})

const probe = Handler.make(
  Probe,
  Effect.fnUntraced(function* (input) {
    const actor = yield* Actor
    const catalogue = yield* Catalogue
    const outbox = yield* Outbox

    yield* catalogue.createCategory(actor.userId, {
      name: input.name,
      hue: "sage"
    })
    yield* outbox.enqueue(Greeting, { to: input.name })
    if (input.fail) return yield* new ProbeFailed()
  })
)

class Delivered extends Context.Service<Delivered, Ref.Ref<ReadonlyArray<string>>>()("test/Delivered") {
  static readonly layer = Layer.effect(Delivered, Ref.make<ReadonlyArray<string>>([]))
}

const RecordingOutbox = Layer.unwrap(
  Effect.gen(function* () {
    const delivered = yield* Delivered

    return Outbox.layer([deliverer(Greeting, (payload) => Ref.update(delivered, (all) => [...all, payload.to]))])
  })
).pipe(Layer.provide(OutboxRepo.layer))

const TestLayer = Layer.mergeAll(Catalogue.layer, Identity.layer, RecordingOutbox).pipe(
  Layer.provideMerge(Delivered.layer),
  Layer.provideMerge(Infrastructure)
)

const count = Effect.fnUntraced(function* (table: "catalogue_categories" | "framework_outbox") {
  const sql = yield* SqlClient.SqlClient
  const rows = yield* sql<{ readonly n: number }>`SELECT count(*) AS n FROM ${sql(table)}`

  return rows[0]?.n ?? 0
})

describe("Handler.make", () => {
  it.effect("rolls back every write, outbox rows included, when the handler fails", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const error = yield* probe
        .run({ name: CategoryName.make("Fitness"), fail: true })
        .pipe(asActor(actor), Effect.flip)

      assert.strictEqual(error._tag, "ProbeFailed")
      assert.strictEqual(yield* count("catalogue_categories"), 0)
      assert.strictEqual(yield* count("framework_outbox"), 0)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("commits writes and outbox rows together, and delivers after commit", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const outbox = yield* Outbox
      const delivered = yield* Delivered

      yield* probe.run({ name: CategoryName.make("Fitness"), fail: false }).pipe(asActor(actor))

      assert.strictEqual(yield* count("catalogue_categories"), 1)
      assert.deepStrictEqual(yield* Ref.get(delivered), [])
      assert.strictEqual(yield* outbox.deliverDue, 1)
      assert.deepStrictEqual(yield* Ref.get(delivered), ["Fitness"])
      assert.strictEqual(yield* outbox.deliverDue, 0)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("rolls back the handler's writes when its outbox row can't be stored", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      yield* breakTable("framework_outbox")

      const exit = yield* probe
        .run({ name: CategoryName.make("Fitness"), fail: false })
        .pipe(asActor(actor), Effect.exit)

      assert.isTrue(Exit.hasDies(exit))
      assert.strictEqual(yield* count("catalogue_categories"), 0)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("turns a database fault outside a handler into a defect, not a user error", () =>
    Effect.gen(function* () {
      yield* breakTable("catalogue_categories")
      const sql = yield* SqlClient.SqlClient

      const exit = yield* Handler.transaction(sql`SELECT * FROM catalogue_categories`).pipe(Effect.exit)

      assert.isTrue(Exit.hasDies(exit))
    }).pipe(Effect.provide(TestLayer))
  )
})
