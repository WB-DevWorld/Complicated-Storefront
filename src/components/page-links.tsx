import Link from "next/link"
import type { place } from "@/lib/page"
import { pageOf } from "./content"
import { Email } from "./email"

type Where = ReturnType<typeof place>
/** The shop's own pages that customers need at a certain moment, known by their name in the address. */
const NAMES = { delivery: /^delivery$/, returns: /^returns$/, privacy: /^privacy(-policy)?$/, contact: /^contact$/ }
type Kind = keyof typeof NAMES

export const nameOf = (w: Pick<Where, "shop">, kind: Kind) => w.shop.content.pages.find((p) => NAMES[kind].test(p.name))?.name

/** Links to those of them that this shop has, by their own titles. Nothing when it has none. */
export function PageLinks({ w, of }: { w: Where; of: Kind[] }) {
  const links = of.flatMap((kind) => { const name = nameOf(w, kind), page = name && pageOf(w, name); return page ? [{ name, title: page.title, lang: page.foreign }] : [] })
  return links.length ? <ul className="pagelinks">{links.map((l) => <li key={l.name}><Link href={`${w.path}/pages/${l.name}`} lang={l.lang} prefetch={false}>{l.title}</Link></li>)}</ul> : null
}

/** Phone, WhatsApp and email from the shop's record, under its page "contact", so that no page holds a second copy. */
export function ContactList({ w }: { w: Where }) {
  const { phone, whatsapp, email } = w.shop.brand
  return phone || whatsapp || email ? <ul className="reach">
    {phone && <li>{w.t.phone}: <a href={`tel:${phone.replace(/\s/g, "")}`}>{phone}</a></li>}
    {whatsapp && <li>WhatsApp: <a href={`https://wa.me/${whatsapp}`} rel="noopener">+{whatsapp}</a></li>}
    {email && <li>{w.t.email}: <Email to={email} /></li>}
  </ul> : null
}
