import type { Meta, StoryObj } from "@storybook/html-vite"
import { looks, palettes } from "../theme/themes.ts"
import { appearanceOf } from "./globals.ts"
import type { Globals } from "./globals.ts"
import { labelled, row } from "./mount.ts"
import * as Programs from "./programs.ts"

const meta: Meta = { title: "Pick a style", parameters: { layout: "fullscreen" } }

export default meta

type Context = { readonly globals: Globals }

export const Palettes: StoryObj = {
  render: (_args, { globals }: Context) =>
    row(
      palettes.flatMap(([palette, label]) => [
        labelled(
          `${label}, light`,
          Programs.today({ ...appearanceOf(globals), palette, mode: "light" }, "small-phone")
        ),
        labelled(`${label}, dark`, Programs.today({ ...appearanceOf(globals), palette, mode: "dark" }, "small-phone"))
      ]),
      true
    )
}

export const Styles: StoryObj = {
  render: (_args, { globals }: Context) =>
    row(looks.map(([look, label]) => labelled(label, Programs.today({ ...appearanceOf(globals), look }))))
}

export const StylesProgress: StoryObj = {
  name: "Styles, progress",
  render: (_args, { globals }: Context) =>
    row(
      looks.map(([look, label]) =>
        labelled(label, Programs.progress({ ...appearanceOf(globals), look }, { weeks: 4, expanded: [] }))
      )
    )
}
