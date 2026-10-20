import { assert, describe, it } from "@effect/vitest"
import { Context, Effect, Exit, Layer, Option, Ref, Schema } from "effect"
import type { Tracer } from "effect"
import { SqlClient } from "effect/sql"
import { asActor, atNow, breakTable, Infrastructure, signedIn } from "../../test/support.ts"
import { Catalogue } from "../domains/catalogue/Catalogue.ts"
import { CategoryName } from "../domains/catalogue/Category.ts"
import { Identity } from "../domains/identity/Identity.ts"
import { Actor } from "../kernel/Actor.ts"
import type { UserId } from "../kernel/Ids.ts"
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

class Seen extends Context.Service<Seen, Ref.Ref<Option.Option<Tracer.AnySpan>>>()("test/Seen") {
  static readonly layer = Layer.effect(Seen, Ref.make(Option.none<Tracer.AnySpan>()))
}

const probe = Handler.make(
  Probe,
  Effect.fnUntraced(function* (input) {
    const actor = yield* Actor
    const catalogue = yield* Catalogue
    const outbox = yield* Outbox
    const seen = yield* Seen

    yield* Effect.currentSpan.pipe(
      Effect.flatMap((span) => Ref.set(seen, span.parent)),
      Effect.ignore
    )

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
  Layer.provideMerge(Seen.layer),
  Layer.provideMerge(Infrastructure)
)

const actionSpan = Effect.gen(function* () {
  const span = yield* Ref.get(yield* Seen)
  if (Option.isNone(span) || span.value._tag !== "Span") return yield* Effect.die("the action ran without a span")

  return Object.fromEntries(span.value.attributes)
})

const categories = Effect.fnUntraced(function* (userId: UserId) {
  const catalogue = yield* Catalogue

  return (yield* catalogue.listCategories(userId)).length
})

const count = Effect.fnUntraced(function* (table: "framework_outbox") {
  const sql = yield* SqlClient.SqlClient
  const rows = yield* sql<{ readonly n: number }>`SELECT count(*) AS n FROM ${sql(table)}`

  return rows[0]?.n ?? 0
})

describe("Handler.make", () => {
  it.effect("names the action span and records who ran it, what they sent and that it worked", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn

      yield* probe.run({ name: CategoryName.make("Fitness"), fail: false }).pipe(asActor(actor))
      const attributes = yield* actionSpan

      assert.deepInclude(attributes, {
        action: "Probe",
        "action.kind": "command",
        "user.id": actor.userId,
        "input.name": "Fitness",
        "input.fail": false,
        outcome: "ok"
      })
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("records a refused action as rejected, with the error's tag", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn

      yield* probe.run({ name: CategoryName.make("Fitness"), fail: true }).pipe(asActor(actor), Effect.flip)
      const attributes = yield* actionSpan

      assert.deepInclude(attributes, { outcome: "rejected", "error.tag": "ProbeFailed" })
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("rolls back every write, outbox rows included, when the handler fails", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const error = yield* probe
        .run({ name: CategoryName.make("Fitness"), fail: true })
        .pipe(asActor(actor), Effect.flip)

      assert.strictEqual(error._tag, "ProbeFailed")
      assert.strictEqual(yield* categories(actor.userId), 0)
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

      assert.strictEqual(yield* categories(actor.userId), 1)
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
      assert.strictEqual(yield* categories(actor.userId), 0)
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
