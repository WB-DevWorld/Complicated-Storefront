import type { ReactNode } from "react"
import type { Storefront } from "@/lib/config"
import { Icon } from "../icons"

/** A part of the product page under its own heading. The bloom design folds it, and `open` ones start open. */
export function Fold({ shop, title, open, children }: { shop: Storefront; title: string; open?: boolean; children: ReactNode }) {
  if (shop.brand.design !== "bloom") return <section className="facts"><h2>{title}</h2>{children}</section>
  return <details className="facts" open={open}><summary><h2>{title}</h2><Icon name="next" /></summary>{children}</details>
}
