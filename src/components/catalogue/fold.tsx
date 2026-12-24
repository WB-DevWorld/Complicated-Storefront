import type { ReactNode } from "react"
import type { Storefront } from "@/lib/config"
import { pageOf } from "../designs/shared"
import { Icon } from "../icons"

type Props = { shop: Storefront; id: string; title: string; open?: boolean; /** The word on the button that closes a panel. */ close: string; children: ReactNode }

/**
 * A part of the product page under its own heading. Some designs fold it, and in some of those an `open` one
 * starts open. Others keep it in a panel: it is still on the page, and opens without scripts.
 */
export function Fold({ shop, id, title, open, close, children }: Props) {
  const { folded } = pageOf(shop.brand.design)
  if (!folded) return <section className="facts" id={id}><h2>{title}</h2>{children}</section>
  if (folded !== "panels") return <details className="facts" id={id} open={open && folded === "some"}><summary><h2>{title}</h2><Icon name="next" /></summary>{children}</details>
  const panel = `${id}-panel`
  return <section className="opens" id={id}><h2><button type="button" popoverTarget={panel}>{title}<Icon name="next" /></button></h2>
    <div id={panel} className="drawer" popover="auto" role="dialog" aria-label={title}>
      <div className="sheethead"><strong>{title}</strong><button type="button" popoverTarget={panel} popoverTargetAction="hide"><Icon name="close" />{close}</button></div>
      <div className="facts">{children}</div>
    </div>
  </section>
}
