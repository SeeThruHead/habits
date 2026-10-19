import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx, sxv } from "../../theme/sx.ts"
import { colors } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  meter: {
    width: "var(--width)",
    height: "8px",
    borderRadius: "999px",
    backgroundColor: colors.empty,
    overflow: "hidden",
    flexShrink: 0
  },
  fill: {
    height: "100%",
    width: "var(--pct)",
    backgroundColor: "var(--cat)",
    borderRadius: "999px",
    transition: "width 300ms ease"
  },
  pips: { display: "flex", gap: "4px" },
  pip: { width: "14px", height: "14px", borderRadius: "999px", backgroundColor: colors.empty },
  pipOn: { backgroundColor: "var(--cat)" }
})

export type MeterProps = { readonly hue: string; readonly share: number; readonly width?: number }

export const Meter = <M>(h: HtmlBuilder<M>, props: MeterProps): Html =>
  h.div(
    [
      ...sxv(h, { "--width": `${props.width ?? 90}px` }, styles.meter),
      h.Role("meter"),
      h.AriaValuenow(Math.round(props.share * 100)),
      h.AriaValuemin(0),
      h.AriaValuemax(100)
    ],
    [h.div(sxv(h, { "--pct": `${Math.round(Math.min(1, props.share) * 100)}%`, "--cat": props.hue }, styles.fill), [])]
  )

export type PipsProps = { readonly hue: string; readonly total: number; readonly filled: number }

export const Pips = <M>(h: HtmlBuilder<M>, props: PipsProps): Html =>
  h.div(
    [...sxv(h, { "--cat": props.hue }, styles.pips), h.AriaLabel(`${props.filled} of ${props.total}`)],
    Array.from({ length: props.total }, (_, index) =>
      h.span(sx(h, styles.pip, index < props.filled && styles.pipOn), [])
    )
  )
