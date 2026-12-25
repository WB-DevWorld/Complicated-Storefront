import Link from "next/link"
import type { AdminViewServerProps } from "payload"
import { covers, isOwner, isStopped, may, sees, shopsWith } from "../access"
import { shutShops } from "../brands"
import { peopleOf } from "../people"
import { ALL, type Permission, PERMISSIONS, READY, type Role } from "../permissions"
import { ChangeRole, Do, Invite, RoleForm } from "./people-actions"
import { Badge, Card, PickShop, Table, Work } from "./work"

/** Any of these brings somebody to the page. Each part of it asks for its own. */
export const ON_PEOPLE = ["staff.manage", "shop.close", "history.see", "data.download"] as const satisfies Permission[]
/** For whoever runs a shop: who works in it, their roles, inviting, switching off and removing them, closing the shop for now, what happened, and a copy of its data. */
const day = (at: string) => new Date(at).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" })

export async function PeoplePage(props: AdminViewServerProps) {
  const { initPageResult: { req }, searchParams } = props, { payload, user } = req
  const frame = (inside: React.ReactNode) => <Work props={props} title="People and shops">{inside}</Work>
  const mine = shopsWith(user, ON_PEOPLE)
  const { docs: shops } = isOwner(user) || mine.length ? await payload.find({ collection: "shops", draft: true, depth: 0, pagination: false, sort: "name", select: { name: true, key: true }, overrideAccess: true, where: isOwner(user) ? {} : { id: { in: mine } } }) : { docs: [] }
  const shop = shops.find((s) => s.key === [searchParams?.shop].flat()[0]) ?? shops[0]
  if (!shop) return frame(<p>This page is for people who run a shop.</p>)
  const look = (p: Permission) => sees(user, shop.id, p), now = (p: Permission) => may(user, shop.id, p)
  const [team, shut, lines] = await Promise.all([look("staff.manage") ? peopleOf(payload, user, shop.id) : null, shutShops(payload),
    look("history.see") ? payload.find({ collection: "history", where: { shop: { equals: shop.id } }, sort: "-createdAt", limit: 30, depth: 0, overrideAccess: false, user }).then((x) => x.docs) : null])
  const closed = shut.get(shop.id), give = team?.roles.filter((r) => r.give) ?? [], choices = give.map(({ role, custom, name }) => ({ role, custom, name })), able = ALL.filter(now)
  return frame(<>
    <PickShop shops={shops.map((s) => ({ key: s.key, name: s.name }))} now={shop.key} page="/admin/people" link={(key) => `/admin/people?shop=${key}`} />
    {isStopped(user, shop.id) && <p role="alert" className="desk-bad">The platform has suspended this brand. Customers find the shop closed, and you can look but not change anything. Ask the platform owner.</p>}
    <div className="split"><div className="split__main">
      {team && <><Card title="Who works here" icon="customers">
        {team.staff.length ? <Table columns={[{ name: "Name" }, { name: "Role" }, { name: "" }]} rows={team.staff.map((p) => { const you = p.id === user?.id; return { key: String(p.id), cells: [<>{p.name}{you && " (you)"}{p.off && <> <Badge tone="off">Switched off</Badge></>}</>, p.roles.map((r) => r.name).join(" and ") || "None",
          now("staff.manage") && (p.mine || you) && <span key="d" className="people-do people-acts">
            {!you && <><ChangeRole staff={p.id} shop={shop.id} name={p.name} has={p.roles} roles={choices} />
              <Do path="/people/switch" body={{ staff: p.id, shop: shop.id, off: !p.off }} label={p.off ? "Switch on" : "Switch off"} ask={p.off ? undefined : `Switch ${p.name} off in ${shop.name}? They can do nothing here until you switch them on again.`} /></>}
            <Do path="/people/remove" body={{ staff: p.id, shop: shop.id }} label="Remove" ask={`Take away ${p.name}’s access to ${shop.name}? It ends at once.`} /></span>] } })} /> : <p>Nobody yet, apart from the platform owners.</p>}
        <p className="soft">This is for {shop.name} alone. What somebody may do here gives them nothing in another shop.</p>
      </Card>
      {team.invitations.length > 0 && <Card title="Invitations nobody has used yet"><Table columns={[{ name: "For" }, { name: "As" }, { name: "Works until (UTC)" }, { name: "" }]} rows={team.invitations.map((i) => ({ key: String(i.id), cells: [i.note ?? "No note", `${i.role}${i.shops > 1 ? `, in ${i.shops} shops` : ""}`, day(i.expiresAt),
        now("staff.manage") && <Do key="d" path="/people/withdraw" body={{ id: i.id }} label="Withdraw" ask="Withdraw this invitation? Its link stops working." />] }))} /></Card>}
      <Card title="Roles in this shop" icon="staff">
        <p>Every shop starts with these. Change one for this shop, or make your own.</p>
        <ul className="roles">{team.roles.map((r) => { const own = r.custom !== null, mine = now("roles.manage") && r.role !== "owner" && covers(user, shop.id, r.may)
          return <li key={r.custom ?? r.role}><details><summary><b>{r.name}</b> {own ? <Badge tone="on">This shop’s own</Badge> : r.changed && <Badge tone="part">Changed here</Badge>}{!own && !r.changed && <span className="soft"> {READY[r.role as Role].say}</span>}</summary>
            <ul>{r.may.map((p) => <li key={p}>{PERMISSIONS[p][1]}</li>)}</ul></details>
            {mine && <span className="people-do"><RoleForm key={`${r.name}${r.may.join()}`} shop={shop.id} able={able} role={{ role: r.role, custom: r.custom, name: r.name, may: r.may }} label="Change" />
              {r.id !== null && <Do path="/roles/delete" body={{ shop: shop.id, id: r.id }} label={own ? "Delete" : "Back to the ready-made one"} ask={own ? `Delete the role ${r.name}?` : `Everybody with this role gets what the ready-made “${READY[r.role as Role].name}” may do. Go on?`} />}</span>}</li> })}</ul>
        {now("roles.manage") && <RoleForm shop={shop.id} able={able} label="Make a new role" />}
      </Card></>}
      {lines && <Card title="What happened" icon="history">
        {lines.length ? <ul className="told">{told(lines).map((l) => <li key={l.id}><b>{l.who}</b> {l.words}{l.times > 1 && <small> {l.times} times</small>}<time dateTime={l.createdAt}>{day(l.createdAt)}</time></li>)}</ul> : <p>Nothing yet.</p>}
        <p><Link href="/admin/collections/history">All lines</Link></p></Card>}
    </div><div className="split__side">
      <Card title={shop.name} icon="shops">
        {closed === "brand" ? !isStopped(user, shop.id) && <p className="desk-bad">Closed for customers, because its brand is suspended or closed.</p> : <p>{closed ? "Closed for now: customers can’t order." : "Not closed by anybody here."} A change reaches customers within about 15 seconds.</p>}
        {now("shop.close") && closed !== "brand" && (closed ? <Do path={`/shops/${shop.id}/closing`} body={{ closed: false }} label="Open the shop again" ask={`Open ${shop.name} for customers again?`} />
          : <Do path={`/shops/${shop.id}/closing`} body={{ closed: true }} label="Close this shop for now" ask={`Close ${shop.name}? Customers can’t order until you open it again.`} />)}
      </Card>
      {now("staff.manage") && choices.length > 0 && <Card title="Invite somebody" icon="people"><Invite shops={shops.filter((s) => may(user, s.id, "staff.manage")).map((s) => ({ id: s.id, name: s.name }))} here={shop.id} roles={choices} key={shop.id} /></Card>}
      {look("data.download") && <Card title="Take your data along">
        <p>One file with this shop’s settings, pages, articles, menus, reviews, day totals, history and the names of its staff, and the addresses of its pictures. Open those while you can still sign in. Orders and customers are not in it.</p>
        <p><a className="btn btn--style-secondary btn--size-medium" href={`/api/shops/${shop.id}/export`} download>Download the shop’s data</a></p></Card>}
    </div></div>
  </>)
}
/** The same thing by the same person, one after another, is one line. The newest time stands for all. The list of all lines keeps every one. */
type Line = { id: number; who: string; words: string; createdAt: string }
const told = (lines: Line[]) => lines.reduce<(Line & { times: number })[]>((all, l) => { const last = all.at(-1); if (last && last.who === l.who && last.words === l.words) last.times++; else all.push({ ...l, times: 1 }); return all }, [])
