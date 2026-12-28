import type { HeedNotice } from "@/commerce/notices"

/** So long a warning is folded in the basket, where it stands under its name. A product page always shows it whole. */
const LONG = 160

/** What to know before buying. Every design puts it before its button for the basket, and the basket shows it again, because a card or a list of sizes puts goods there without the page. */
export function Heed({ notices, title, small }: { notices: HeedNotice[]; title: string; /** In the basket, under a line's name. */ small?: boolean }) {
  if (!notices.length) return null
  if (small) return <div className="heed small" role="group" aria-label={title}>{notices.map((n) => n.value.length > LONG ? <details key={n.code}><summary>{n.name}</summary>{n.value}</details> : <p key={n.code}><b>{n.name}:</b> {n.value}</p>)}</div>
  return <section className="heed" aria-label={title}><p><b>{title}</b></p><ul>{notices.map((n) => <li key={n.code}><b>{n.name}:</b> {n.value}</li>)}</ul></section>
}
