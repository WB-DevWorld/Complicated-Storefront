import type { place } from "@/lib/page"
import type { Block } from "@/settings/content"
import { Icon } from ".."
import { Blocks, type pageOf } from "../content"
import { Email } from "../email"

/** `contact`: the page where people look for a way to reach the shop. */
export type WrittenProps = { w: ReturnType<typeof place>; page: NonNullable<ReturnType<typeof pageOf>>; contact: boolean }
/** From so many parts on, a list of them stands beside the text. */
const LONG = 3

/** The text before the first heading, and then a part for each heading with what is under it. */
function partsOf(blocks: Block[]) {
  const parts: { title?: string; blocks: Block[] }[] = [{ blocks: [] }]
  for (const b of blocks) {
    if (b.kind === "heading" && b.level === 2) parts.push({ title: b.text.map((r) => r.text).join(""), blocks: [b] })
    else parts.at(-1)!.blocks.push(b)
  }
  return { opening: parts[0]!.blocks, sheets: parts.slice(1) }
}
/**
 * A page staff wrote. Each part of it on a panel, a long one with its parts listed beside it. On the page
 * "contact" phone, WhatsApp and email from the shop's record come first, as cards.
 */
export function VoltWritten({ w, page, contact }: WrittenProps) {
  const { t, shop: { brand: { phone, whatsapp, email } } } = w, { opening, sheets } = partsOf(page.body)
  const reach = contact ? [
    phone && { icon: "help" as const, name: t.phone, link: <a href={`tel:${phone.replace(/\s/g, "")}`}>{phone}</a> },
    whatsapp && { icon: "whatsapp" as const, name: "WhatsApp", link: <a href={`https://wa.me/${whatsapp}`} rel="noopener">+{whatsapp}</a> },
    email && { icon: "mail" as const, name: t.email, link: <Email to={email} /> },
  ].filter((one) => !!one) : []
  const listed = !contact && sheets.length >= LONG
  const rows = sheets.length > 0 && <div className="sheetrows">{sheets.map((s, i) => <section key={i} id={`part-${i + 1}`} className="sheet"><Blocks w={w} blocks={s.blocks} /></section>)}</div>
  return <article className="written sheets" lang={page.foreign}>
    <header><h1>{page.title}</h1><Blocks w={w} blocks={opening} /></header>
    {reach.length > 0 && <ul className="contacts" lang={page.foreign && w.lang}>{reach.map((one) => <li key={one.name}><span className="spot"><Icon name={one.icon} /></span><div><small>{one.name}</small>{one.link}</div></li>)}</ul>}
    {listed ? <div className="beside">
      <nav className="onpage" aria-label={t.onThisPage}><ul>{sheets.map((s, i) => <li key={i}><a href={`#part-${i + 1}`}>{s.title}</a></li>)}</ul></nav>{rows}
    </div> : rows}
  </article>
}
