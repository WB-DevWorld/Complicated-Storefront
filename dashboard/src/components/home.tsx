import type { ServerProps } from "payload"
import { advice, heard, previewLink } from "../publish"
import { Advice } from "./advice"
import { waiting } from "../reviews"

/** The first page: each of the person's shops, what is public, and whether the shop took it. */
const STATE = { new: "Not published", same: "Published", changed: "Published, with changes that are not public yet" }
export async function Home({ payload, user }: ServerProps) {
  if (!user) return null
  const ask = { collection: "shops", depth: 0, pagination: false, overrideAccess: false, user, sort: "name" } as const
  const [drafts, main] = [await payload.find({ ...ask, draft: true }), await payload.find({ ...ask, draft: false })]
  const weak = await advice(payload)
  const asked = heard.at ? Math.round((Date.now() - heard.at) / 1000) : null
  const look = await waiting(payload, user)
  return <section style={{ marginBottom: 40 }}>
    <h2>Your shops</h2>
    <p>{asked === null ? "The shop's server has not asked for settings yet. Until it does, it uses its own file." : asked > 60 ? `The shop's server last asked for settings ${Math.round(asked / 60)} minutes ago. It keeps its last settings.` : "The shop's server is connected."}</p>
    {look > 0 && <p><a href="/admin/collections/reviews?where[state][equals]=waiting">{look === 1 ? "1 review waits" : `${look} reviews wait`} for a look</a></p>}
    <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: 12 }}>
      {drafts.docs.map((s) => {
        const open = main.docs.find((m) => m.id === s.id)?._status === "published", state = !open ? "new" : s._status === "published" ? "same" : "changed"
        const refused = heard.refused[s.key], link = previewLink(s.key)
        const address = s.address?.publicOrigin ? s.address.publicOrigin + (s.address.publicPath ?? "") : null
        return <li key={s.id} style={{ border: "1px solid var(--theme-elevation-150)", borderRadius: 6, padding: 16 }}>
          <h3 style={{ margin: 0 }}><a href={`/admin/collections/shops/${s.id}`}>{s.name}</a></h3>
          <p style={{ margin: "4px 0" }}>{STATE[state]}{address && <> · <a href={address} target="_blank" rel="noopener">{address}</a></>}{link && <> · <a href={link} target="_blank" rel="noopener">See the latest draft</a></>} · <a href={`/admin/totals?shop=${s.key}`}>From visits to orders</a></p>
          {open && refused && <p role="alert" style={{ color: "var(--theme-error-500)", margin: 0 }}>The shop could not use what you published, and kept the last good settings. {refused}</p>}
          <Advice found={weak.get(s.id) ?? []} />
        </li>
      })}
    </ul>
    {drafts.docs.length === 0 && <p>No shop has been given to you yet. Ask the platform owner.</p>}
  </section>
}
