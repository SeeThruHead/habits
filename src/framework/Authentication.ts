import { Context, Effect, Layer, Option } from "effect"
import { Cookies, Headers, HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http"
import { Actor } from "../kernel/Actor.ts"
import type { UserId } from "../kernel/Ids.ts"
import { Authenticated, Unauthenticated } from "./Auth.ts"

export const sessionCookie = "habits_session"

export class ActorResolver extends Context.Service<
  ActorResolver,
  {
    readonly fromSession: (token: string) => Effect.Effect<Option.Option<UserId>>
    readonly fromApiToken: (token: string) => Effect.Effect<Option.Option<UserId>>
  }
>()("habits/framework/Authentication/ActorResolver") {}

const bearerToken = (headers: Headers.Headers): Option.Option<string> =>
  Headers.get(headers, "authorization").pipe(
    Option.filter((value) => value.startsWith("Bearer ")),
    Option.map((value) => value.slice("Bearer ".length).trim()),
    Option.filter((token) => token.length > 0)
  )

const sessionToken = (headers: Headers.Headers): Option.Option<string> =>
  Headers.get(headers, "cookie").pipe(
    Option.flatMap((header) => Option.fromNullishOr(Cookies.parseHeader(header)[sessionCookie]))
  )

const resolveBearer = Effect.fn("Authentication.resolveBearer")(function* (
  resolver: ActorResolver["Service"],
  headers: Headers.Headers
) {
  const bearer = bearerToken(headers)
  if (Option.isNone(bearer)) return Option.none<UserId>()

  return yield* resolver.fromApiToken(bearer.value)
})

const resolveAny = Effect.fn("Authentication.resolveAny")(function* (
  resolver: ActorResolver["Service"],
  headers: Headers.Headers
) {
  if (Option.isSome(bearerToken(headers))) return yield* resolveBearer(resolver, headers)

  const session = sessionToken(headers)
  if (Option.isNone(session)) return Option.none<UserId>()

  return yield* resolver.fromSession(session.value)
})

export const rpcLayer = Layer.effect(
  Authenticated,
  Effect.gen(function* () {
    const resolver = yield* ActorResolver

    return Authenticated.of(
      Effect.fnUntraced(function* (effect, { headers }) {
        const userId = yield* resolveAny(resolver, headers)
        if (Option.isNone(userId)) return yield* new Unauthenticated()

        return yield* Effect.provideService(effect, Actor, Actor.of({ userId: userId.value }))
      })
    )
  })
)

const actorMiddleware = (
  resolve: (resolver: ActorResolver["Service"], headers: Headers.Headers) => Effect.Effect<Option.Option<UserId>>
) =>
  HttpRouter.middleware<{ provides: Actor }>()(
    Effect.gen(function* () {
      const resolver = yield* ActorResolver

      return Effect.fnUntraced(function* (httpEffect) {
        const request = yield* HttpServerRequest.HttpServerRequest
        const userId = yield* resolve(resolver, request.headers)
        if (Option.isNone(userId)) return HttpServerResponse.empty({ status: 401 })

        return yield* Effect.provideService(httpEffect, Actor, Actor.of({ userId: userId.value }))
      })
    })
  )

export const bearerMiddleware = actorMiddleware(resolveBearer)

export const sessionMiddleware = actorMiddleware(resolveAny)
