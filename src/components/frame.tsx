import type { ReactNode } from "react"
import { frameFacts } from "@/commerce/frame"
import type { place } from "@/lib/page"
import type { Frame } from "@/themes/contract"
import { themeFrameOf } from "@/themes/registry"
import type { Branch } from "./catalogue/tree"
import { partsOf } from "./designs"

/** What stands around every page of a country: each part is the theme's, or else the design's own or the usual one. */
export async function frameOf(w: ReturnType<typeof place>, categories: Branch[]) {
  const theme = await themeFrameOf(w.shop), { Header, Footer, Dock, Closing } = partsOf(w.shop), facts = theme && frameFacts(w, categories)
  const part = (name: Exclude<keyof Frame, "settings">, other: ReactNode) => { const Own = theme?.[name]; return Own && facts ? <Own facts={facts} settings={theme.values} /> : other }
  return {
    header: part("Header", <Header w={w} categories={categories} />), footer: part("Footer", <Footer w={w} categories={categories} />),
    dock: part("Dock", <Dock w={w} />), closing: part("Closing", Closing && <Closing w={w} />),
  }
}
