import * as stylex from "@stylexjs/stylex"
import { Effect, Stream } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import type { MountAction } from "foldkit/mount"
import { sx } from "../../theme/sx.ts"
import { appearanceThemes } from "../../theme/themes.ts"
import type { Appearance } from "../../theme/themes.ts"
import { colors, shape } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  root: {
    height: "100%",
    backgroundColor: colors.bg,
    color: colors.ink,
    fontFamily: shape.fontBody,
    letterSpacing: shape.tracking,
    WebkitFontSmoothing: "antialiased"
  }
})

const paintPage = (element: Element) =>
  Effect.sync(() => {
    const background = globalThis.getComputedStyle(element).backgroundColor
    document.documentElement.style.setProperty("--app-background", background)
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", background)
  })

const matchPage = <M>(): MountAction<M> => ({
  name: "MatchPageToTheme",
  f: (element) => Stream.fromEffect(paintPage(element)).pipe(Stream.drain)
})

export type ThemedProps = { readonly appearance: Appearance; readonly children: ReadonlyArray<Html> }

const keyOf = (appearance: Appearance) => `${appearance.look}-${appearance.palette}-${appearance.mode}`

export const Themed = <M>(h: HtmlBuilder<M>, props: ThemedProps): Html =>
  h.keyed("div")(
    keyOf(props.appearance),
    [...sx(h, ...appearanceThemes(props.appearance), styles.root), h.OnMount(matchPage<M>())],
    props.children
  )
