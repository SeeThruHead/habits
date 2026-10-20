import type { Meta, StoryObj } from "@storybook/html-vite"
import { weekLabels } from "../lib/derive.ts"
import * as Sample from "../sample/sample.ts"
import { gallery, press } from "../stories/gallery.ts"
import type { Message as GalleryMessage } from "../stories/gallery.ts"
import { appearanceOf } from "../stories/globals.ts"
import type { Globals } from "../stories/globals.ts"
import type { HtmlBuilder } from "foldkit/html"
import { hueVar } from "../theme/themes.ts"
import type { Look } from "../theme/themes.ts"
import { colors } from "../theme/tokens.stylex.ts"
import { Button } from "./controls/Button.ts"
import { Chips } from "./controls/Chips.ts"
import { Segmented } from "./controls/Segmented.ts"
import { Stepper } from "./controls/Stepper.ts"
import { Swatches } from "./controls/Swatches.ts"
import { TextInput } from "./controls/TextInput.ts"
import { Toggle } from "./controls/Toggle.ts"
import { BarChart, TrendChart } from "./data/Charts.ts"
import { HeatmapAxis, HeatmapLane } from "./data/Heatmap.ts"
import { Dot, Item, Label, List, Value } from "./data/Item.ts"
import { Meter, Pips } from "./data/Meter.ts"
import { ProgressRing } from "./data/ProgressRing.ts"
import { CheckMark, ProgressMark, SlipMark } from "./habits/Marks.ts"
import { RowName, RowNote, RowText, RowValue, TapList, TapRow } from "./habits/TapRow.ts"
import { Card } from "./layout/Card.ts"
import { Columns } from "./layout/Columns.ts"
import { Section } from "./layout/Section.ts"
import { Stack } from "./layout/Stack.ts"

const meta: Meta = { title: "Components", parameters: { layout: "fullscreen" } }

export default meta

type Context = { readonly globals: Globals }

export const Controls: StoryObj = {
  render: (_args, { globals }: Context) => {
    const appearance = appearanceOf(globals)

    return gallery(appearance, "controls", (h) =>
      Stack(h, {
        gap: 20,
        children: [
          Stack(h, {
            direction: "row",
            children: [
              Button(h, { label: "Save", onPress: press("save") }),
              Button(h, { label: "Cancel", onPress: press("cancel"), tone: "quiet" }),
              Button(h, { label: "Archive", onPress: press("archive"), tone: "danger" })
            ]
          }),
          Segmented(h, {
            look: appearance.look,
            label: "Range",
            options: [
              { value: "4", label: "4w" },
              { value: "12", label: "12w" },
              { value: "26", label: "26w" }
            ],
            selected: "12",
            onChoose: press
          }),
          Stack(h, {
            direction: "row",
            children: [
              Toggle(h, { label: "On", on: true, onToggle: press("toggle") }),
              Toggle(h, { label: "Off", on: false, onToggle: press("toggle") }),
              Stepper(h, { label: "times a week", value: "3", onLess: press("less"), onMore: press("more") })
            ]
          }),
          Swatches(h, {
            label: "Colour",
            options: (["sage", "clay", "sky", "plum", "sand", "rose"] as const).map((hue) => ({
              value: hue,
              label: hue,
              color: hueVar(hue)
            })),
            selected: "sky",
            onChoose: press
          }),
          Chips(h, {
            label: "Category",
            options: [
              { value: "fitness", label: "Fitness", color: hueVar("sage") },
              { value: "health", label: "Health", color: hueVar("sky") },
              { value: "reading", label: "Reading", color: hueVar("clay") }
            ],
            selected: "health",
            onChoose: press
          }),
          TextInput(h, { label: "Name", value: "Read 20 minutes", placeholder: "Habit name", onChange: press })
        ]
      })
    )
  }
}

const markFor = <M>(h: HtmlBuilder<M>, look: Look, mark: "open" | "done" | "progress" | "slip") => {
  if (mark === "slip") return SlipMark(h, { look, slips: 1 })
  if (mark === "progress") return ProgressMark(h, { look, share: 0.375, count: "3" })

  return CheckMark(h, { look, done: mark === "done" })
}

export const HabitRows: StoryObj = {
  name: "Habit rows",
  render: (_args, { globals }: Context) => {
    const appearance = appearanceOf(globals)
    const look = appearance.look
    const row =
      (
        id: string,
        name: string,
        note: string,
        value: string,
        mark: "open" | "done" | "progress" | "slip",
        holding = false
      ) =>
      (h: HtmlBuilder<GalleryMessage>) =>
        TapRow(h, {
          id,
          look,
          hue: hueVar("sky"),
          label: name,
          done: mark === "done",
          first: id === "open",
          holding,
          onPress: () => press(`press ${id}`),
          onRelease: press(`release ${id}`),
          onTap: press(`tap ${id}`),
          onMove: () => press(`move ${id}`),
          onLeave: press(`leave ${id}`),
          onKey: press,
          children: [
            markFor(h, look, mark),
            RowText(h, {
              children: [RowName(h, { text: name }), ...(note === "" ? [] : [RowNote(h, { text: note })])]
            }),
            ...(value === "" ? [] : [RowValue(h, { text: value })])
          ]
        })

    return gallery(appearance, "rows", (h) =>
      Columns(h, {
        template: "390px",
        children: [
          Section(h, {
            look,
            title: "States",
            children: [
              TapList(h, {
                look,
                children: [
                  row("open", "Stretch", "", "", "open")(h),
                  row("done", "Meditate", "12-day streak", "", "done")(h),
                  row("count", "Water", "", "3 of 8 cups", "progress")(h),
                  row("slip", "Doomscrolling", "", "1 slip", "slip")(h),
                  row("holding", "Read 20 minutes", "Holding to undo", "", "done", true)(h)
                ]
              })
            ]
          })
        ]
      })
    )
  }
}

export const DataDisplay: StoryObj = {
  name: "Data display",
  render: (_args, { globals }: Context) => {
    const appearance = appearanceOf(globals)
    const values = Array.from({ length: 183 }, (_, day) => ((day * 7) % 10) / 10)

    return gallery(appearance, "data", (h) =>
      Columns(h, {
        template: "repeat(2, minmax(0, 420px))",
        children: [
          Card(h, {
            look: appearance.look,
            padded: true,
            children: [
              Stack(h, {
                children: [
                  HeatmapLane(h, { look: appearance.look, hue: hueVar("sky"), values, weeks: 4, elapsedInWeek: 1 }),
                  HeatmapLane(h, { look: appearance.look, hue: hueVar("sky"), values, weeks: 26, elapsedInWeek: 1 }),
                  HeatmapAxis(h, { look: appearance.look, weekLabels: weekLabels(Sample.today, 26), weeks: 26 }),
                  TrendChart(h, {
                    hue: colors.accent,
                    values: [0.4, 0.55, 0.5, 0.62, 0.7, 0.66, 0.78, 0.81],
                    height: 90
                  }),
                  BarChart(h, {
                    hue: colors.sage,
                    values: Array.from({ length: 21 }, (_, day) => 6000 + ((day * 1373) % 7000)),
                    max: 16000,
                    height: 90,
                    goal: 10000
                  })
                ]
              })
            ]
          }),
          Card(h, {
            look: appearance.look,
            padded: true,
            children: [
              Stack(h, {
                children: [
                  ProgressRing(h, { share: 0.56, size: 120, number: "5", caption: "of 9 today" }),
                  List(h, {
                    children: [
                      Item(h, {
                        children: [
                          Dot(h, { hue: hueVar("sage") }),
                          Label(h, { text: "Gym" }),
                          Pips(h, { hue: hueVar("sage"), total: 3, filled: 2 }),
                          Value(h, { text: "2/3" })
                        ]
                      }),
                      Item(h, {
                        children: [
                          Dot(h, { hue: hueVar("sky") }),
                          Label(h, { text: "Meditate" }),
                          Meter(h, { hue: hueVar("sky"), share: 0.8 }),
                          Value(h, { text: "12" })
                        ]
                      }),
                      Item(h, {
                        children: [
                          Dot(h, { hue: hueVar("plum"), hollow: true }),
                          Label(h, { text: "Doomscrolling" }),
                          Value(h, { text: "-12", warn: true })
                        ]
                      })
                    ]
                  })
                ]
              })
            ]
          })
        ]
      })
    )
  }
}
