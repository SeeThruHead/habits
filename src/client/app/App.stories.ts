import type { Meta, StoryObj } from "@storybook/html-vite"
import { appearanceOf } from "../stories/globals.ts"
import type { Globals } from "../stories/globals.ts"
import * as Programs from "../stories/programs.ts"

const meta: Meta = { title: "App" }

export default meta

type Context = { readonly globals: Globals }

export const Phone: StoryObj = {
  parameters: { layout: "centered" },
  render: (_args, { globals }: Context) => Programs.phoneApp(appearanceOf(globals))
}

export const Desktop: StoryObj = {
  parameters: { layout: "fullscreen" },
  render: (_args, { globals }: Context) => Programs.deskApp(appearanceOf(globals))
}

export const DesktopByTimeOfDay: StoryObj = {
  name: "Desktop, by time of day",
  parameters: { layout: "fullscreen" },
  render: (_args, { globals }: Context) => Programs.deskApp(appearanceOf(globals), "time")
}

export const DesktopByGroup: StoryObj = {
  name: "Desktop, by group",
  parameters: { layout: "fullscreen" },
  render: (_args, { globals }: Context) => Programs.deskApp(appearanceOf(globals), "groups")
}
