import Link from "next/link"
import type { AdminViewServerProps } from "payload"
import { isOwner, isStopped, runs, shopsAs } from "../access"
import { shutShops } from "../brands"
import { ROLE } from "../history"
import { peopleOf } from "../people"
import { Do, Invite } from "./people-actions"
import { Card, PickShop, Table, Work } from "./work"

/** For whoever runs a shop: who works in it, inviting and removing them, closing the shop for now, what happened, and a copy of its data. */
const day = (at: string) => new Date(at).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" })

export async function PeoplePage(props: AdminViewServerProps) {
  const { initPageResult: { req }, searchParams } = props, { payload, user } = req
  const frame = (inside: React.ReactNode) => <Work props={props} title="People and shops">{inside}</Work>
  const mine = shopsAs(user, ["owner"])
  const { docs: shops } = user && (isOwner(user) || mine.length) ? await payload.find({ collection: "shops", draft: true, depth: 0, pagination: false, sort: "name", select: { name: true, key: true }, overrideAccess: false, user, ...(isOwner(user) ? {} : { where: { id: { in: mine } } }) }) : { docs: [] }
  const shop = shops.find((s) => s.key === [searchParams?.shop].flat()[0]) ?? shops[0]
  if (!shop) return frame(<p>This page is for people who run a shop.</p>)
  const [{ staff, invitations }, shut, { docs: lines }] = await Promise.all([peopleOf(payload, user, shop.id), shutShops(payload),
    payload.find({ collection: "history", where: { shop: { equals: shop.id } }, sort: "-createdAt", limit: 30, depth: 0, overrideAccess: false, user })])
  const may = runs(user, shop.id), closed = shut.get(shop.id)
  return frame(<>
    <PickShop shops={shops.map((s) => ({ key: s.key, name: s.name }))} now={shop.key} page="/admin/people" link={(key) => `/admin/people?shop=${key}`} />
    {isStopped(user, shop.id) && <p role="alert" className="desk-bad">The platform has suspended this brand. Customers find the shop closed, and you can look but not change anything. Ask the platform owner.</p>}
    <div className="split"><div className="split__main">
      <Card title="Who works here" icon="customers">
        {staff.length ? <Table columns={[{ name: "Name" }, { name: "May" }, { name: "" }]} rows={staff.map((p) => ({ key: String(p.id), cells: [`${p.name}${p.id === user?.id ? " (you)" : ""}`, p.roles.map((r) => ROLE[r]).join(" and "),
          may && <Do key="d" path="/people/remove" body={{ staff: p.id, shop: shop.id }} label="Remove" ask={`Take away ${p.name}’s access to ${shop.name}? It ends at once.`} />] }))} /> : <p>Nobody yet, apart from the platform owners.</p>}
      </Card>
      {invitations.length > 0 && <Card title="Invitations nobody has used yet"><Table columns={[{ name: "For" }, { name: "As" }, { name: "Works until (UTC)" }, { name: "" }]} rows={invitations.map((i) => ({ key: String(i.id), cells: [i.note ?? "No note", `${ROLE[i.role]}${i.shops > 1 ? `, in ${i.shops} shops` : ""}`, day(i.expiresAt),
        may && <Do key="d" path="/people/withdraw" body={{ id: i.id }} label="Withdraw" ask="Withdraw this invitation? Its link stops working." />] }))} /></Card>}
      <Card title="What happened" icon="history">
        {lines.length ? <ul className="told">{told(lines).map((l) => <li key={l.id}><b>{l.who}</b> {l.words}{l.times > 1 && <small> {l.times} times</small>}<time dateTime={l.createdAt}>{day(l.createdAt)}</time></li>)}</ul> : <p>Nothing yet.</p>}
        <p><Link href="/admin/collections/history">All lines</Link></p></Card>
    </div><div className="split__side">
      <Card title={shop.name} icon="shops">
        {closed === "brand" ? !isStopped(user, shop.id) && <p className="desk-bad">Closed for customers, because its brand is suspended or closed.</p> : <p>{closed ? "Closed for now: customers can’t order." : "Not closed by anybody here."} A change reaches customers within about 15 seconds.</p>}
        {may && closed !== "brand" && (closed ? <Do path={`/shops/${shop.id}/closing`} body={{ closed: false }} label="Open the shop again" ask={`Open ${shop.name} for customers again?`} />
          : <Do path={`/shops/${shop.id}/closing`} body={{ closed: true }} label="Close this shop for now" ask={`Close ${shop.name}? Customers can’t order until you open it again.`} />)}
      </Card>
      {may && <Card title="Invite somebody" icon="people"><Invite shops={shops.filter((s) => runs(user, s.id)).map((s) => ({ id: s.id, name: s.name }))} here={shop.id} key={shop.id} /></Card>}
      <Card title="Take your data along">
        <p>One file with this shop’s settings, pages, articles, reviews, day totals, history and the names of its staff, and the addresses of its pictures. Open those while you can still sign in. Orders and customers are not in it.</p>
        <p><a className="btn btn--style-secondary btn--size-medium" href={`/api/shops/${shop.id}/export`} download>Download the shop’s data</a></p></Card>
    </div></div>
  </>)
}
/** The same thing by the same person, one after another, is one line. The newest time stands for all. The list of all lines keeps every one. */
type Line = { id: number; who: string; words: string; createdAt: string }
const told = (lines: Line[]) => lines.reduce<(Line & { times: number })[]>((all, l) => { const last = all.at(-1); if (last && last.who === l.who && last.words === l.words) last.times++; else all.push({ ...l, times: 1 }); return all }, [])
