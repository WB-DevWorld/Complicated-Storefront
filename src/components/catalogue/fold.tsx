import type { ReactNode } from "react"
import type { Storefront } from "@/lib/config"
import { pageOf } from "../designs/shared"
import { Icon } from "../icons"

/** A part of the product page under its own heading. Some designs fold it, and in some of those an `open` one starts open. */
export function Fold({ shop, id, title, open, children }: { shop: Storefront; id: string; title: string; open?: boolean; children: ReactNode }) {
  const { folded } = pageOf(shop.brand.design)
  if (!folded) return <section className="facts" id={id}><h2>{title}</h2>{children}</section>
  return <details className="facts" id={id} open={open && folded === "some"}><summary><h2>{title}</h2><Icon name="next" /></summary>{children}</details>
}
