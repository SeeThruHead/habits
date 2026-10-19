import { Schema } from "effect"

export const Hue = Schema.Literals(["sage", "clay", "sky", "plum", "sand", "rose"])

export type Hue = typeof Hue.Type
