import { Icon } from "@/components"
import { Blocks } from "@/components/content"
import { Email } from "@/components/email"
import { nameOf } from "@/components/page-links"
import { WithBeside } from "@/components/ways"
import { type Contents, contentsOf } from "@/lib/reading"
import type { Block } from "@/settings/content"
import { contentText } from "@/text/content"
import type { WrittenFacts } from "../contract"

/** From so many parts on, a list of them stands beside the text. */
const LONG = 3

/** The text before the first part, and then each part with what is under it. */
function sheetsOf(blocks: Block[], parts: Contents) {
  const starts = parts.map((p) => blocks.indexOf(p.block))
  return { opening: blocks.slice(0, starts[0]), sheets: parts.map((p, i) => ({ ...p, blocks: blocks.slice(starts[i], starts[i + 1]) })) }
}
/**
 * A page staff wrote. Each part of it on a panel, a long one with its parts listed beside it. On the page
 * "contact" phone, WhatsApp and email from the shop's record come first, as cards.
 */
export function VoltWritten({ facts: { w, name, page } }: { facts: WrittenFacts }) {
  const contact = name === nameOf(w, "contact"), { t, shop: { brand: { phone, whatsapp, email } } } = w, parts = contentsOf(page.body), { opening, sheets } = sheetsOf(page.body, parts)
  const reach = contact ? [
    phone && { icon: "help" as const, name: t.phone, link: <a href={`tel:${phone.replace(/\s/g, "")}`}>{phone}</a> },
    whatsapp && { icon: "whatsapp" as const, name: "WhatsApp", link: <a href={`https://wa.me/${whatsapp}`} rel="noopener">+{whatsapp}</a> },
    email && { icon: "mail" as const, name: t.email, link: <Email to={email} /> },
  ].filter((one) => !!one) : []
  const listed = !contact && sheets.length >= LONG
  const rows = sheets.length > 0 && <div className="sheetrows">{sheets.map((s) => <section key={s.id} className="sheet"><Blocks w={w} blocks={s.blocks} parts={parts} /></section>)}</div>
  return <WithBeside w={w}><article className="written sheets" lang={page.foreign}>
    <header><h1>{page.title}</h1><Blocks w={w} blocks={opening} /></header>
    {reach.length > 0 && <ul className="contacts" lang={page.foreign && w.lang}>{reach.map((one) => <li key={one.name}><span className="spot"><Icon name={one.icon} /></span><div><small>{one.name}</small>{one.link}</div></li>)}</ul>}
    {listed ? <div className="beside">
      <nav className="onpage" aria-label={contentText(w.lang).inPage}><ul>{sheets.map((s) => <li key={s.id}><a href={`#${s.id}`}>{s.name}</a></li>)}</ul></nav>{rows}
    </div> : rows}
  </article></WithBeside>
}
