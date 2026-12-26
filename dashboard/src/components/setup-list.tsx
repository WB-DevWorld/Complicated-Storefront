import Link from "next/link"
import type { Payload } from "payload"
import { idOf, isOwner } from "../access"
import { nextOf, PARTS, partsOf, setupLink } from "../setup"
import { askedFor, settingUp } from "../setup-steps"
import { ago } from "./when"

type Shop = { id: number; key: string; name: string }
const FIRST = 3
/** On the first page: shops that customers can't open yet, with the step each is at. Those that a brand asked to open come first. */
export async function SetUp({ payload, user, records, shops }: { payload: Payload; user: { id?: unknown } | null; records: Map<unknown, object>; shops: Shop[] }) {
  const owner = isOwner(user), mine = settingUp(user), all = shops.filter((s) => owner || mine.includes(s.id))
  if (!all.length) return null
  const asked = await askedFor(payload, all.map((s) => s.id)), first = [...all].sort((a, b) => Number(asked.has(b.id)) - Number(asked.has(a.id))).slice(0, FIRST)
  const { docs } = await payload.find({ collection: "pages", draft: true, depth: 0, pagination: false, locale: "all", overrideAccess: true, where: { shop: { in: first.map((s) => s.id) } }, sort: "id" })
  return <section className="tasks" aria-label="Shops to set up"><section className="panel tasks__group">
    <h2>{all.length === 1 ? "Set up your shop" : "Shops to set up"}</h2>
    <p className="soft">Customers can’t see {all.length === 1 ? "it" : "these"} yet. You are led step by step, and can stop at any time.</p>
    <ol>{first.map((s) => {
      const record = records.get(s.id), at = record ? nextOf(partsOf(record, s.id, docs.filter((d) => idOf(d.shop) === s.id) as never), owner) : "look", said = asked.get(s.id), wants = owner && said
      const name = record ? partsOf(record, s.id, []).find((p) => p.id === at)!.name : ""
      return <li key={s.id}><Link href={setupLink(s.key, wants ? "publish" : undefined)}>{wants ? `Open ${s.name}` : s.name}</Link><span className="soft">{wants ? `${said.who} asked you to, ${ago(said.at)}` : said ? `Waits for the platform owner since ${ago(said.at)}` : `Step ${PARTS.indexOf(at) + 1} of ${PARTS.length}: ${name}`}</span></li>
    })}</ol>
    {all.length > FIRST && <p><Link className="desk-act" href="/admin/setup">All {all.length} shops to set up</Link></p>}
  </section></section>
}
