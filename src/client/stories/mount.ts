import * as stylex from "@stylexjs/stylex"
import type { Schema } from "effect"
import { Runtime } from "foldkit"
import type { Update } from "foldkit"
import type { Html, HtmlBuilder } from "foldkit/html"
import { Themed } from "../components/layout/Themed.ts"
import type { Appearance } from "../theme/themes.ts"

export type Program<Model, Message> = {
  readonly Model: Schema.Codec<Model, unknown>
  readonly model: Model
  readonly update: (model: Model, message: Message) => Update.Return<Model, Message>
  readonly view: (model: Model, h: HtmlBuilder<Message>) => Html
}

const styles = stylex.create({
  phone: {
    width: "390px",
    height: "780px",
    borderRadius: "44px",
    overflow: "hidden",
    boxShadow: "0 0 0 10px #111, 0 24px 60px rgba(0, 0, 0, 0.25)",
    flexShrink: 0,
    position: "relative"
  },
  scroll: { height: "100%", overflowY: "auto", position: "relative" },
  wide: { width: "100%", minHeight: "100vh" },
  panel: { padding: "24px", minHeight: "100vh", boxSizing: "border-box" },
  small: { zoom: 0.62 },
  row: { display: "flex", gap: "48px", padding: "32px", alignItems: "flex-start", flexWrap: "wrap" },
  tightRow: { gap: "28px" },
  label: {
    fontFamily: "system-ui, sans-serif",
    fontSize: "15px",
    fontWeight: 650,
    color: "#444",
    marginBottom: "18px",
    textAlign: "center"
  }
})

export type Frame = "phone" | "small-phone" | "wide" | "panel"

const element = (tag: string, className: string | undefined): HTMLElement => {
  const node = document.createElement(tag)
  if (className !== undefined) node.setAttribute("class", className)

  return node
}

const frameStyles = (frame: Frame) => {
  if (frame === "phone") return [styles.phone]
  if (frame === "small-phone") return [styles.phone, styles.small]
  if (frame === "wide") return [styles.wide]

  return [styles.panel]
}

export const mount = <Model, Message extends { readonly _tag: string }>(
  program: Program<Model, Message>,
  appearance: Appearance,
  frame: Frame,
  id: string
): HTMLElement => {
  const root = element("div", stylex.props(...frameStyles(frame)).className)
  const container = element("div", stylex.props(frame === "wide" ? styles.wide : styles.scroll).className)
  container.setAttribute("id", `${id}-${appearance.look}-${appearance.palette}-${appearance.mode}`)
  root.append(container)

  Runtime.embed(
    Runtime.makeElement({
      Model: program.Model,
      init: () => ({ model: program.model }),
      update: program.update,
      view: (model: Model, h: HtmlBuilder<Message>) => Themed(h, { appearance, children: [program.view(model, h)] }),
      container
    })
  )

  return root
}

export const labelled = (label: string, child: HTMLElement): HTMLElement => {
  const wrapper = element("div", undefined)
  const title = element("div", stylex.props(styles.label).className)
  title.append(label)
  wrapper.append(title, child)

  return wrapper
}

export const row = (children: ReadonlyArray<HTMLElement>, tight = false): HTMLElement => {
  const wrapper = element("div", stylex.props(styles.row, tight && styles.tightRow).className)
  wrapper.append(...children)

  return wrapper
}
