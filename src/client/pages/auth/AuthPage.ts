import type { Html, HtmlBuilder } from "foldkit/html"
import { defineView } from "foldkit/submodel"
import { LoginLink } from "../../components/controls/LoginLink.ts"
import { Centered } from "../../components/layout/Centered.ts"
import { page as passwordPage } from "./PasswordPage.ts"
import type { Props } from "./PasswordPage.ts"
import type { Message } from "./update.ts"

export type { Props } from "./PasswordPage.ts"

export const page = (props: Props, h: HtmlBuilder<Message>): Html =>
  import.meta.env["VITE_POCKET_ID"] === "true"
    ? Centered(h, { title: "habits", children: [LoginLink(h)] })
    : passwordPage(props, h)

export const view = defineView<Props, Message>(page)
