import { Schema } from "effect";
import { Tool } from "effect/ai";
import { Rpc } from "effect/rpc";
import { Authenticated } from "./Auth.ts";

export type Kind = "command" | "query";

type NonEmptyFields<Fields extends Schema.Struct.Fields> = [keyof Fields] extends [never]
  ? never
  : Fields;

const define = <
  const Name extends string,
  const Fields extends Schema.Struct.Fields,
  Success extends Schema.Top,
  Error extends Schema.Top,
>(
  kind: Kind,
  name: Name,
  options: {
    readonly description: string;
    readonly input: NonEmptyFields<Fields>;
    readonly success: Success;
    readonly error: Error;
  },
) => {
  const input = Schema.Struct(options.input);

  return {
    name,
    kind,
    description: options.description,
    input,
    success: options.success,
    error: options.error,
    rpc: Rpc.make(name, {
      payload: input,
      success: options.success,
      error: options.error,
    }).middleware(Authenticated),
    tool: Tool.make(name, {
      description: options.description,
      parameters: input,
      success: options.success,
      failure: options.error,
      failureMode: "return",
    })
      .annotate(Tool.Readonly, kind === "query")
      .annotate(Tool.Idempotent, kind === "query")
      .annotate(Tool.OpenWorld, false),
  } as const;
};

export const command = <
  const Name extends string,
  const Fields extends Schema.Struct.Fields,
  Success extends Schema.Top,
  Error extends Schema.Top,
>(
  name: Name,
  options: {
    readonly description: string;
    readonly input: NonEmptyFields<Fields>;
    readonly success: Success;
    readonly error: Error;
  },
) => define("command", name, options);

export const query = <
  const Name extends string,
  const Fields extends Schema.Struct.Fields,
  Success extends Schema.Top,
  Error extends Schema.Top,
>(
  name: Name,
  options: {
    readonly description: string;
    readonly input: NonEmptyFields<Fields>;
    readonly success: Success;
    readonly error: Error;
  },
) => define("query", name, options);

export type Definition = {
  readonly name: string;
  readonly kind: Kind;
  readonly description: string;
  readonly input: Schema.Struct<Schema.Struct.Fields>;
  readonly success: Schema.Top;
  readonly error: Schema.Top;
};

export type Input<A extends Definition> = A["input"]["Type"];
export type Success<A extends Definition> = A["success"]["Type"];
export type Failure<A extends Definition> = A["error"]["Type"];
