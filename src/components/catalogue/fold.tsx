import { type ReactNode, useId } from "react"
import type { Storefront } from "@/lib/config"
import { Icon } from "../icons"

/** The bloom design keeps the longer parts of the product page in panels, opened from a list above the buying form. */
export const inPanels = (shop: Storefront) => shop.brand.design === "bloom"

/** A part of the product page under its own heading. In a panel it is still on the page, and opens without scripts. */
export function Fold({ shop, title, close, children }: { shop: Storefront; title: string; close: string; children: ReactNode }) {
  const id = useId()
  if (!inPanels(shop)) return <section className="facts"><h2>{title}</h2>{children}</section>
  return <section className="opens"><h2><button type="button" popoverTarget={id}>{title}<Icon name="next" /></button></h2>
    <div id={id} className="drawer" popover="auto" role="dialog" aria-label={title}>
      <div className="sheethead"><strong>{title}</strong><button type="button" popoverTarget={id} popoverTargetAction="hide"><Icon name="close" />{close}</button></div>
      <div className="facts">{children}</div>
    </div>
  </section>
}
