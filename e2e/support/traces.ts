import { Schema } from "effect"

const Value = Schema.Struct({
  stringValue: Schema.optionalKey(Schema.String),
  intValue: Schema.optionalKey(Schema.Union([Schema.String, Schema.Number])),
  boolValue: Schema.optionalKey(Schema.Boolean),
  doubleValue: Schema.optionalKey(Schema.Number)
})

const Attribute = Schema.Struct({ key: Schema.String, value: Value })

const OtlpSpan = Schema.Struct({
  traceId: Schema.String,
  spanId: Schema.String,
  parentSpanId: Schema.optionalKey(Schema.String),
  name: Schema.String,
  startTimeUnixNano: Schema.String,
  attributes: Schema.optionalKey(Schema.Array(Attribute)),
  status: Schema.optionalKey(Schema.Struct({ code: Schema.optionalKey(Schema.Number) }))
})

const Batch = Schema.Struct({
  resourceSpans: Schema.Array(
    Schema.Struct({
      resource: Schema.Struct({ attributes: Schema.Array(Attribute) }),
      scopeSpans: Schema.Array(Schema.Struct({ spans: Schema.Array(OtlpSpan) }))
    })
  )
})

const decodeBatches = Schema.decodeUnknownSync(Schema.Array(Batch))

export type Span = {
  readonly traceId: string
  readonly spanId: string
  readonly parentSpanId: string | undefined
  readonly name: string
  readonly service: string
  readonly start: bigint
  readonly failed: boolean
  readonly attributes: Readonly<Record<string, string>>
}

const textOf = (value: typeof Value.Type): string =>
  String(value.stringValue ?? value.intValue ?? value.boolValue ?? value.doubleValue ?? "")

const attributesOf = (attributes: ReadonlyArray<typeof Attribute.Type>): Readonly<Record<string, string>> =>
  Object.fromEntries(attributes.map((attribute) => [attribute.key, textOf(attribute.value)]))

const parentOf = (id: string | undefined): string | undefined => (id === undefined || id === "" ? undefined : id)

export const spansOf = (raw: unknown): ReadonlyArray<Span> =>
  decodeBatches(raw).flatMap((batch) =>
    batch.resourceSpans.flatMap((resource) => {
      const service = attributesOf(resource.resource.attributes)["service.name"] ?? "unknown"

      return resource.scopeSpans.flatMap((scope) =>
        scope.spans.map((span) => ({
          traceId: span.traceId,
          spanId: span.spanId,
          parentSpanId: parentOf(span.parentSpanId),
          name: span.name,
          service,
          start: BigInt(span.startTimeUnixNano),
          failed: span.status?.code === 2,
          attributes: attributesOf(span.attributes ?? [])
        }))
      )
    })
  )

export type Trace = { readonly traceId: string; readonly root: Span | undefined; readonly spans: ReadonlyArray<Span> }

const byStart = (a: Span, b: Span) => Math.sign(Number(a.start - b.start))

export const tracesOf = (spans: ReadonlyArray<Span>): ReadonlyArray<Trace> => {
  const ids = [...new Set(spans.map((span) => span.traceId))]

  return ids.map((traceId) => {
    const members = spans.filter((span) => span.traceId === traceId).toSorted(byStart)
    const known = new Set(members.map((span) => span.spanId))

    return {
      traceId,
      root: members.find((span) => span.parentSpanId === undefined || !known.has(span.parentSpanId)),
      spans: members
    }
  })
}

const shown = ["action", "outcome", "error.tag", "user.id"]

const labelOf = (span: Span): string => {
  const details = shown.flatMap((key) => (span.attributes[key] === undefined ? [] : [`${key}=${span.attributes[key]}`]))

  return [`${span.service}: ${span.name}`, ...(span.failed ? ["FAILED"] : []), ...details].join(" ")
}

const linesUnder = (trace: Trace, span: Span, depth: number): ReadonlyArray<string> => [
  `${"  ".repeat(depth)}${labelOf(span)}`,
  ...trace.spans
    .filter((child) => child.parentSpanId === span.spanId)
    .flatMap((child) => linesUnder(trace, child, depth + 1))
]

export const render = (trace: Trace): string =>
  trace.root === undefined ? `trace ${trace.traceId}: no root` : linesUnder(trace, trace.root, 0).join("\n")

export const names = (trace: Trace): ReadonlySet<string> => new Set(trace.spans.map((span) => span.name))
