import { assert, describe, it } from "@effect/vitest";
import { Effect, Layer, Schema } from "effect";
import type { Crypto } from "effect";
import { FetchHttpClient, HttpRouter } from "effect/http";
import { RpcClient, RpcSerialization } from "effect/rpc";
import type { SqlClient } from "effect/sql";
import { signedIn, TestServices } from "../../test/support.ts";
import { CategoryName, Color, HabitName } from "../domains/catalogue/model.ts";
import { Identity } from "../domains/identity/Identity.ts";
import { ApiTokenName } from "../domains/identity/model.ts";
import { sessionCookie } from "../framework/Authentication.ts";
import { Api } from "./Api.ts";
import { Routes } from "./Routes.ts";

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

const server = Effect.acquireRelease(
  Effect.gen(function* () {
    const context = yield* Effect.context<SqlClient.SqlClient | Crypto.Crypto>();

    return HttpRouter.toWebHandler(Routes.pipe(Layer.provide(Layer.succeedContext(context))), {
      disableLogger: true,
    });
  }),
  ({ dispose }) => Effect.promise(dispose),
).pipe(
  Effect.map(
    ({ handler }): Fetch =>
      (input, init) =>
        handler(new Request(new URL(input, "http://habits.test"), init)),
  ),
);

const withHeader =
  (fetch: Fetch, name: string, value: string): Fetch =>
  (input, init) =>
    fetch(input, {
      ...init,
      headers: { ...Object.fromEntries(new Headers(init?.headers).entries()), [name]: value },
    });

const rpcClient = (fetch: Fetch) =>
  RpcClient.make(Api).pipe(
    Effect.provide(
      RpcClient.layerProtocolHttp({ url: "http://habits.test/rpc" }).pipe(
        Layer.provide([FetchHttpClient.layer, RpcSerialization.layerNdjson]),
      ),
    ),
    Effect.provideService(
      FetchHttpClient.Fetch,
      Object.assign(
        (input: URL | RequestInfo, init?: RequestInit) =>
          fetch(input instanceof Request ? input.url : String(input), init),
        {
          preconnect: globalThis.fetch.preconnect,
        },
      ),
    ),
  );

const ToolList = Schema.fromJsonString(
  Schema.Struct({
    result: Schema.Struct({
      tools: Schema.Array(
        Schema.Struct({
          name: Schema.String,
          annotations: Schema.optionalKey(
            Schema.Struct({ readOnlyHint: Schema.optionalKey(Schema.Boolean) }),
          ),
        }),
      ),
    }),
  }),
);

const ToolCall = Schema.fromJsonString(
  Schema.Struct({
    result: Schema.Struct({
      isError: Schema.optionalKey(Schema.Boolean),
      structuredContent: Schema.optionalKey(Schema.Unknown),
    }),
  }),
);

const initialize = {
  id: 1,
  method: "initialize",
  params: {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "test", version: "1.0.0" },
  },
};

const mcp = Effect.fnUntraced(function* (
  fetch: Fetch,
  token: string,
  message: object,
  session?: string,
) {
  const response = yield* Effect.promise(() =>
    fetch("/mcp", {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        "mcp-protocol-version": "2025-06-18",
        ...(session === undefined ? {} : { "mcp-session-id": session }),
      },
      body: JSON.stringify({ jsonrpc: "2.0", ...message }),
    }),
  );
  const text = yield* Effect.promise(() => response.text());
  const json =
    text
      .split("\n")
      .find((line) => line.startsWith("data: "))
      ?.slice("data: ".length) ?? text;

  return {
    status: response.status,
    session: response.headers.get("mcp-session-id") ?? session,
    body: json,
  };
});

describe("Routes", () => {
  it.effect("serves RPC to a signed-in session and rejects calls without one", () =>
    Effect.gen(function* () {
      const actor = yield* signedIn;
      const identity = yield* Identity;
      const session = yield* identity.issueSession(actor.userId);
      const fetch = yield* server;

      const client = yield* rpcClient(withHeader(fetch, "cookie", `${sessionCookie}=${session}`));
      const category = yield* client.CreateCategory({
        name: CategoryName.make("Fitness"),
        color: Color.make("#3a7d44"),
      });
      const habit = yield* client.CreateHabit({
        categoryId: category.id,
        name: HabitName.make("Push-ups"),
        kind: "do",
      });
      const habits = yield* client.ListHabits({});

      assert.deepStrictEqual(
        habits.map((h) => h.id),
        [habit.id],
      );

      const anonymous = yield* rpcClient(fetch);
      const error = yield* anonymous.ListHabits({}).pipe(Effect.flip);

      assert.strictEqual(error._tag, "Unauthenticated");
    }).pipe(Effect.provide(TestServices)),
  );

  it.effect("serves MCP tools to a bearer token and returns 401 without one", () =>
    Effect.gen(function* () {
      const actor = yield* signedIn;
      const identity = yield* Identity;
      const token = yield* identity.issueApiToken(actor.userId, ApiTokenName.make("claude-code"));
      const fetch = yield* server;

      const rejected = yield* mcp(fetch, "not-a-token", initialize);
      assert.strictEqual(rejected.status, 401);

      const opened = yield* mcp(fetch, token, initialize);
      assert.strictEqual(opened.status, 200);
      yield* mcp(
        fetch,
        token,
        { method: "notifications/initialized" },
        opened.session ?? undefined,
      );

      const listed = yield* Schema.decodeEffect(ToolList)(
        (yield* mcp(fetch, token, { id: 2, method: "tools/list" }, opened.session ?? undefined))
          .body,
      );
      const names = listed.result.tools.map((tool) => tool.name);
      assert.deepStrictEqual([...names].sort(), [
        "CreateCategory",
        "CreateHabit",
        "ListHabits",
        "LogHabit",
        "UndoEntry",
      ]);
      assert.isTrue(
        listed.result.tools.find((tool) => tool.name === "ListHabits")?.annotations
          ?.readOnlyHint === true,
      );

      const created = yield* Schema.decodeEffect(ToolCall)(
        (yield* mcp(
          fetch,
          token,
          {
            id: 3,
            method: "tools/call",
            params: { name: "CreateCategory", arguments: { name: "Reading", color: "#224488" } },
          },
          opened.session ?? undefined,
        )).body,
      );
      assert.notStrictEqual(created.result.isError, true);
      assert.strictEqual(
        JSON.stringify(created.result.structuredContent).includes('"name":"Reading"'),
        true,
      );
    }).pipe(Effect.provide(TestServices)),
  );
});
