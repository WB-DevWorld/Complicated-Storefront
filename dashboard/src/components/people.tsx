import { DefaultTemplate } from "@payloadcms/next/templates"
import Link from "next/link"
import type { AdminViewServerProps } from "payload"
import { isOwner, isStopped, runs, shopsAs } from "../access"
import { shutShops } from "../brands"
import { ROLE } from "../history"
import { peopleOf } from "../people"
import { Do, Invite } from "./people-actions"

/** For whoever runs a shop: who works in it, inviting and removing them, closing the shop for now, what happened, and a copy of its data. */
const day = (at: string) => new Date(at).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" })

export async function PeoplePage({ initPageResult: { req, permissions, visibleEntities, locale }, params, searchParams }: AdminViewServerProps) {
  const { payload, user } = req
  const frame = (inside: React.ReactNode) => <DefaultTemplate i18n={req.i18n} locale={locale} params={params} payload={payload} permissions={permissions} req={req} searchParams={searchParams} user={user ?? undefined} visibleEntities={visibleEntities}>
    <div className="gutter--left gutter--right people"><h1>People and shops</h1>{inside}</div></DefaultTemplate>
  const mine = shopsAs(user, ["owner"])
  const { docs: shops } = user && (isOwner(user) || mine.length) ? await payload.find({ collection: "shops", draft: true, depth: 0, pagination: false, sort: "name", select: { name: true, key: true }, overrideAccess: false, user, ...(isOwner(user) ? {} : { where: { id: { in: mine } } }) }) : { docs: [] }
  const shop = shops.find((s) => s.key === [searchParams?.shop].flat()[0]) ?? shops[0]
  if (!shop) return frame(<p>This page is for people who run a shop.</p>)
  const [{ staff, invitations }, shut, { docs: lines }] = await Promise.all([peopleOf(payload, user, shop.id), shutShops(payload),
    payload.find({ collection: "history", where: { shop: { equals: shop.id } }, sort: "-createdAt", limit: 30, depth: 0, overrideAccess: false, user })])
  const may = runs(user, shop.id), closed = shut.get(shop.id)
  return frame(<>
    {shops.length > 1 && <nav aria-label="Shop">{shops.map((s) => <a key={s.id} href={`/admin/people?shop=${s.key}`} aria-current={s === shop ? "page" : undefined}>{s.name}</a>)}</nav>}
    {isStopped(user, shop.id) && <p role="alert" className="desk-bad">The platform has suspended this brand. Customers find the shop closed, and you can look but not change anything. Ask the platform owner.</p>}
    <section><h2>{shop.name}</h2>
      {closed === "brand" ? !isStopped(user, shop.id) && <p className="desk-bad">Closed for customers, because its brand is suspended or closed.</p> : <p>{closed ? "Closed for now: customers can’t order." : "Not closed by anybody here."} A change reaches customers within about 15 seconds.</p>}
      {may && closed !== "brand" && (closed ? <Do path={`/shops/${shop.id}/closing`} body={{ closed: false }} label="Open the shop again" ask={`Open ${shop.name} for customers again?`} />
        : <Do path={`/shops/${shop.id}/closing`} body={{ closed: true }} label="Close this shop for now" ask={`Close ${shop.name}? Customers can’t order until you open it again.`} />)}
    </section>
    <section><h2>Who works here</h2>
      {staff.length ? <table><thead><tr><th scope="col">Name</th><th scope="col">May</th><td /></tr></thead><tbody>{staff.map((p) => <tr key={p.id}><th scope="row">{p.name}{p.id === user?.id && " (you)"}</th><td>{p.roles.map((r) => ROLE[r]).join(" and ")}</td>
        <td>{may && <Do path="/people/remove" body={{ staff: p.id, shop: shop.id }} label="Remove" ask={`Take away ${p.name}’s access to ${shop.name}? It ends at once.`} />}</td></tr>)}</tbody></table> : <p>Nobody yet, apart from the platform owners.</p>}
    </section>
    {invitations.length > 0 && <section><h2>Invitations nobody has used yet</h2>
      <table><thead><tr><th scope="col">For</th><th scope="col">As</th><th scope="col">Works until (UTC)</th><td /></tr></thead><tbody>{invitations.map((i) => <tr key={i.id}><th scope="row">{i.note ?? "No note"}</th><td>{ROLE[i.role]}{i.shops > 1 && `, in ${i.shops} shops`}</td><td>{day(i.expiresAt)}</td>
        <td>{may && <Do path="/people/withdraw" body={{ id: i.id }} label="Withdraw" ask="Withdraw this invitation? Its link stops working." />}</td></tr>)}</tbody></table></section>}
    {may && <section><h2>Invite somebody</h2><Invite shops={shops.filter((s) => runs(user, s.id)).map((s) => ({ id: s.id, name: s.name }))} here={shop.id} key={shop.id} /></section>}
    <section><h2>What happened</h2>
      {lines.length ? <table><thead><tr><th scope="col">When (UTC)</th><th scope="col">Who</th><th scope="col">What</th></tr></thead><tbody>{lines.map((l) => <tr key={l.id}><td>{day(l.createdAt)}</td><td>{l.who}</td><td>{l.words}</td></tr>)}</tbody></table> : <p>Nothing yet.</p>}
      <p><Link href="/admin/collections/history">All lines</Link></p></section>
    <section><h2>Take your data along</h2>
      <p>One file with this shop’s settings, pages, articles, reviews, day totals, history and the names of its staff, and the addresses of its pictures. Open those while you can still sign in. Orders and customers are not in it.</p>
      <p><a className="btn btn--style-secondary btn--size-medium" href={`/api/shops/${shop.id}/export`} download>Download the shop’s data</a></p></section>
  </>)
}
