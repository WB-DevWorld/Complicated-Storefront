import type { ReactNode } from "react"
import { Icon } from "@/components/icons"

/** A part of the product page in a panel from the side, behind a button with its heading. It is still on the page, and opens without scripts. */
export function Opens({ id, title, close, children }: { id: string; title: string; /** The word on the button that closes it. */ close: string; children: ReactNode }) {
  const panel = `${id}-panel`
  return <section className="opens" id={id}><h2><button type="button" popoverTarget={panel}>{title}<Icon name="next" /></button></h2>
    <div id={panel} className="drawer" popover="auto" role="dialog" aria-label={title}>
      <div className="sheethead"><strong>{title}</strong><button type="button" popoverTarget={panel} popoverTargetAction="hide"><Icon name="close" />{close}</button></div>
      <div className="facts">{children}</div>
    </div>
  </section>
}
